"""
Модуль аналітики ефективності продажів (BI) та інтеграції даних (CSV, JSON, XML).
Працює зі схемою dwh (таблиця фактів, таблиці вимірів, матеріалізовані представлення, метадані).
"""

import csv
import io
import json
import xml.etree.ElementTree as ET
from datetime import date
from typing import Optional
from fastapi import APIRouter, File, HTTPException, Query, Response, UploadFile
from app.db import get_cursor

router = APIRouter(prefix="/api/analytics", tags=["Analytics & DWH"])


def _date_filter_sql(date_from: Optional[date], date_to: Optional[date]):
    conds, params = [], []
    if date_from:
        conds.append("d.full_date >= %s")
        params.append(date_from)
    if date_to:
        conds.append("d.full_date <= %s")
        params.append(date_to)
    return (f"WHERE {' AND '.join(conds)}" if conds else ""), params


@router.get("/dashboard")
def get_analytics_dashboard(
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
):
    """
    Повний пакет даних для аналітичного дашборду:
    - KPI-картки;
    - Помісячна динаміка продажів і виручки (сезонність, YTD, MoM);
    - ТОП напрямків за прибутковістю (RANK, частка %);
    - Рейтинг ефективності менеджерів (DENSE_RANK, конверсія, комісія);
    - Розподіл за статусами бронювань;
    - Каталог метаданих сховища.
    """
    where_sql, params = _date_filter_sql(date_from, date_to)
    has_filter = bool(params)

    with get_cursor() as cur:
        # 1. KPI-картки
        if not has_filter:
            cur.execute("SELECT * FROM dwh.v_sales_kpi_summary;")
        else:
            cur.execute(
                f"""
                SELECT
                    COUNT(*)::INT AS total_bookings,
                    COUNT(*) FILTER (WHERE f.is_paid)::INT AS paid_bookings,
                    COUNT(*) FILTER (WHERE f.is_cancelled)::INT AS cancelled_bookings,
                    COALESCE(SUM(f.paid_amount), 0)::FLOAT AS total_revenue,
                    ROUND(COALESCE(AVG(f.paid_amount) FILTER (WHERE f.is_paid), 0), 2)::FLOAT AS avg_check,
                    ROUND(100.0 * COUNT(*) FILTER (WHERE f.is_paid) / NULLIF(COUNT(*), 0), 2)::FLOAT AS conversion_rate,
                    ROUND(100.0 * COUNT(*) FILTER (WHERE f.is_cancelled) / NULLIF(COUNT(*), 0), 2)::FLOAT AS cancellation_rate
                FROM dwh.fact_sales f
                JOIN dwh.dim_date d ON f.date_key = d.date_key
                {where_sql};
                """,
                params,
            )
        kpi_raw = cur.fetchone()
        kpi = {k: float(v) if v is not None else 0 for k, v in kpi_raw.items()}

        # 2. Помісячна динаміка (сезонність)
        if not has_filter:
            cur.execute(
                """
                SELECT year, month, period_label, month_name_uk, season,
                       total_bookings::INT, paid_bookings::INT, cancelled_bookings::INT,
                       total_tourists::INT, revenue::FLOAT, avg_check::FLOAT,
                       conversion_rate::FLOAT, cancellation_rate::FLOAT,
                       ytd_revenue::FLOAT, mom_growth_pct::FLOAT
                FROM dwh.mv_monthly_sales_dynamics
                ORDER BY year, month;
                """
            )
        else:
            cur.execute(
                f"""
                WITH monthly AS (
                    SELECT
                        d.year, d.month, d.month_name_uk, d.season,
                        COUNT(f.sale_key)::INT AS total_bookings,
                        COUNT(f.sale_key) FILTER (WHERE f.is_paid)::INT AS paid_bookings,
                        COUNT(f.sale_key) FILTER (WHERE f.is_cancelled)::INT AS cancelled_bookings,
                        COALESCE(SUM(f.tourists_count) FILTER (WHERE f.is_paid), 0)::INT AS total_tourists,
                        COALESCE(SUM(f.paid_amount), 0) AS revenue,
                        ROUND(COALESCE(AVG(f.paid_amount) FILTER (WHERE f.is_paid), 0), 2) AS avg_check
                    FROM dwh.fact_sales f
                    JOIN dwh.dim_date d ON f.date_key = d.date_key
                    {where_sql}
                    GROUP BY d.year, d.month, d.month_name_uk, d.season
                )
                SELECT
                    year, month,
                    LPAD(month::TEXT, 2, '0') || '.' || year::TEXT AS period_label,
                    month_name_uk, season, total_bookings, paid_bookings, cancelled_bookings,
                    total_tourists, revenue::FLOAT, avg_check::FLOAT,
                    ROUND(100.0 * paid_bookings / NULLIF(total_bookings, 0), 2)::FLOAT AS conversion_rate,
                    ROUND(100.0 * cancelled_bookings / NULLIF(total_bookings, 0), 2)::FLOAT AS cancellation_rate,
                    SUM(revenue) OVER (PARTITION BY year ORDER BY month)::FLOAT AS ytd_revenue,
                    ROUND(100.0 * (revenue - LAG(revenue) OVER (ORDER BY year, month))
                          / NULLIF(LAG(revenue) OVER (ORDER BY year, month), 0), 2)::FLOAT AS mom_growth_pct
                FROM monthly
                ORDER BY year, month;
                """,
                params,
            )
        monthly = cur.fetchall()

        # 3. ТОП напрямків за прибутковістю
        if not has_filter:
            cur.execute(
                """
                SELECT revenue_rank::INT, country_id, country_name, region,
                       total_bookings::INT, paid_bookings::INT, total_tourists::INT,
                       total_revenue::FLOAT, avg_check::FLOAT, revenue_share_pct::FLOAT
                FROM dwh.mv_top_destinations_profitability
                ORDER BY revenue_rank;
                """
            )
        else:
            cur.execute(
                f"""
                WITH country_agg AS (
                    SELECT
                        c.country_id, c.country_name, c.region,
                        COUNT(f.sale_key)::INT AS total_bookings,
                        COUNT(f.sale_key) FILTER (WHERE f.is_paid)::INT AS paid_bookings,
                        COALESCE(SUM(f.tourists_count) FILTER (WHERE f.is_paid), 0)::INT AS total_tourists,
                        COALESCE(SUM(f.paid_amount), 0) AS total_revenue,
                        ROUND(COALESCE(AVG(f.paid_amount) FILTER (WHERE f.is_paid), 0), 2) AS avg_check
                    FROM dwh.fact_sales f
                    JOIN dwh.dim_date d ON f.date_key = d.date_key
                    JOIN dwh.dim_country c ON f.country_key = c.country_key
                    {where_sql}
                    GROUP BY c.country_id, c.country_name, c.region
                )
                SELECT
                    RANK() OVER (ORDER BY total_revenue DESC)::INT AS revenue_rank,
                    country_id, country_name, region, total_bookings, paid_bookings,
                    total_tourists, total_revenue::FLOAT, avg_check::FLOAT,
                    ROUND(100.0 * total_revenue / NULLIF(SUM(total_revenue) OVER (), 0), 2)::FLOAT AS revenue_share_pct
                FROM country_agg
                ORDER BY revenue_rank;
                """,
                params,
            )
        top_destinations = cur.fetchall()

        # 4. Рейтинг ефективності менеджерів
        if not has_filter:
            cur.execute(
                """
                SELECT efficiency_rank::INT, manager_id, full_name, department,
                       commission_rate::FLOAT, total_bookings::INT, paid_bookings::INT,
                       cancelled_bookings::INT, conversion_rate::FLOAT,
                       total_revenue::FLOAT, total_commission::FLOAT, avg_check::FLOAT
                FROM dwh.mv_manager_performance
                ORDER BY efficiency_rank;
                """
            )
        else:
            cur.execute(
                f"""
                WITH mgr_agg AS (
                    SELECT
                        m.manager_id, m.full_name, m.department, m.commission_rate,
                        COUNT(f.sale_key)::INT AS total_bookings,
                        COUNT(f.sale_key) FILTER (WHERE f.is_paid)::INT AS paid_bookings,
                        COUNT(f.sale_key) FILTER (WHERE f.is_cancelled)::INT AS cancelled_bookings,
                        COALESCE(SUM(f.paid_amount), 0) AS total_revenue,
                        COALESCE(SUM(f.manager_commission), 0) AS total_commission,
                        ROUND(COALESCE(AVG(f.paid_amount) FILTER (WHERE f.is_paid), 0), 2) AS avg_check
                    FROM dwh.fact_sales f
                    JOIN dwh.dim_date d ON f.date_key = d.date_key
                    JOIN dwh.dim_manager m ON f.manager_key = m.manager_key
                    {where_sql}
                    GROUP BY m.manager_id, m.full_name, m.department, m.commission_rate
                )
                SELECT
                    DENSE_RANK() OVER (ORDER BY total_revenue DESC)::INT AS efficiency_rank,
                    manager_id, full_name, department, commission_rate::FLOAT,
                    total_bookings, paid_bookings, cancelled_bookings,
                    ROUND(100.0 * paid_bookings / NULLIF(total_bookings, 0), 2)::FLOAT AS conversion_rate,
                    total_revenue::FLOAT, total_commission::FLOAT, avg_check::FLOAT
                FROM mgr_agg
                ORDER BY efficiency_rank;
                """,
                params,
            )
        managers = cur.fetchall()

        # 5. Розподіл за статусами
        cur.execute(
            f"""
            SELECT
                f.booking_status,
                COUNT(*)::INT AS bookings_count,
                COALESCE(SUM(f.gross_amount), 0)::FLOAT AS total_gross_amount,
                COALESCE(SUM(f.paid_amount), 0)::FLOAT AS total_paid_amount,
                ROUND(100.0 * COUNT(*) / NULLIF(SUM(COUNT(*)) OVER (), 0), 2)::FLOAT AS share_pct
            FROM dwh.fact_sales f
            JOIN dwh.dim_date d ON f.date_key = d.date_key
            {where_sql}
            GROUP BY f.booking_status
            ORDER BY bookings_count DESC;
            """,
            params,
        )
        statuses = cur.fetchall()

        # 6. Каталог метаданих DWH
        cur.execute("SELECT * FROM dwh.metadata_catalog ORDER BY metadata_id;")
        metadata = cur.fetchall()

    return {
        "source_mode": "dynamic_fact_sales" if has_filter else "materialized_views",
        "kpi": kpi,
        "monthly_dynamics": monthly,
        "top_destinations": top_destinations,
        "manager_performance": managers,
        "status_distribution": statuses,
        "metadata_catalog": metadata,
    }


@router.post("/refresh-dwh")
def trigger_etl_refresh():
    """Ручний запуск збереженої ETL-процедури оновлення сховища dwh.sp_refresh_dwh()."""
    with get_cursor(commit=True) as cur:
        cur.execute("CALL dwh.sp_refresh_dwh();")
        cur.execute("SELECT COUNT(*)::INT AS facts_count FROM dwh.fact_sales;")
        count = cur.fetchone()["facts_count"]
    return {"message": "Сховище даних (DWH) та матеріалізовані представлення оновлено", "facts_count": count}


@router.get("/export")
def export_sales_report(
    fmt: str = Query("csv", pattern="^(csv|json|xml)$"),
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
):
    """Експорт аналітичного звіту продажів у CSV, JSON або XML (інтеграція даних)."""
    where_sql, params = _date_filter_sql(date_from, date_to)

    with get_cursor() as cur:
        cur.execute(
            f"""
            SELECT
                f.booking_id,
                d.full_date::TEXT AS booking_date,
                d.season,
                c.country_name,
                t.title AS tour_title,
                t.category,
                m.full_name AS manager_name,
                f.tourists_count,
                f.gross_amount::FLOAT AS gross_amount,
                f.paid_amount::FLOAT AS paid_amount,
                f.manager_commission::FLOAT AS manager_commission,
                f.booking_status,
                f.payment_method
            FROM dwh.fact_sales f
            JOIN dwh.dim_date d ON f.date_key = d.date_key
            JOIN dwh.dim_country c ON f.country_key = c.country_key
            JOIN dwh.dim_tour t ON f.tour_key = t.tour_key
            LEFT JOIN dwh.dim_manager m ON f.manager_key = m.manager_key
            {where_sql}
            ORDER BY d.full_date DESC, f.booking_id DESC;
            """,
            params,
        )
        rows = cur.fetchall()

    if fmt == "csv":
        buf = io.StringIO()
        buf.write("\ufeff")  # UTF-8 BOM для коректного відкриття кирилиці в Excel
        fieldnames = list(rows[0].keys()) if rows else ["booking_id"]
        writer = csv.DictWriter(buf, fieldnames=fieldnames, delimiter=";")
        writer.writeheader()
        writer.writerows(rows)
        return Response(
            content=buf.getvalue().encode("utf-8"),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="travel_go_sales_report.csv"'},
        )

    if fmt == "json":
        payload = json.dumps({"generated_at": str(date.today()), "rows_count": len(rows), "data": rows}, ensure_ascii=False, indent=2)
        return Response(
            content=payload.encode("utf-8"),
            media_type="application/json; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="travel_go_sales_report.json"'},
        )

    # XML-формат
    root = ET.Element("TravelGoSalesReport", attrib={"rows": str(len(rows))})
    for row in rows:
        item = ET.SubElement(root, "Sale")
        for key, val in row.items():
            child = ET.SubElement(item, key)
            child.text = "" if val is None else str(val)
    xml_bytes = ET.tostring(root, encoding="utf-8", xml_declaration=True)
    return Response(
        content=xml_bytes,
        media_type="application/xml; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="travel_go_sales_report.xml"'},
    )


@router.post("/import-tours")
async def import_tours_external(file: UploadFile = File(...)):
    """
    Інтеграція зовнішніх даних: пакетний імпорт нових турів із файлу CSV або JSON
    із подальшим оновленням аналітичного сховища DWH.
    """
    raw = (await file.read()).decode("utf-8-sig")
    filename = (file.filename or "").lower()

    try:
        if filename.endswith(".json"):
            records = json.loads(raw)
        elif filename.endswith(".csv"):
            delimiter = ";" if ";" in raw.splitlines()[0] else ","
            records = list(csv.DictReader(io.StringIO(raw), delimiter=delimiter))
        else:
            raise HTTPException(status_code=400, detail="Підтримуються лише файли .csv та .json")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Помилка парсингу файлу: {exc}")

    inserted = 0
    with get_cursor(commit=True) as cur:
        cur.execute("SELECT name, country_id FROM oltp.countries;")
        country_map = {r["name"].lower(): r["country_id"] for r in cur.fetchall()}

        for rec in records:
            c_id = country_map.get(str(rec.get("country", "")).strip().lower())
            if not c_id:
                continue
            cur.execute(
                """
                INSERT INTO oltp.tours (
                    country_id, title, city, hotel_name, tour_type, category,
                    meal_plan, departure_city, start_date, end_date,
                    base_price, discount_percent, total_seats, available_seats,
                    is_hot, image_url, description
                ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s);
                """,
                (
                    c_id,
                    rec["title"],
                    rec.get("city", "Центр"),
                    rec.get("hotel_name", rec["title"]),
                    rec.get("tour_type", "Екскурсійний"),
                    rec.get("category", "Екскурсії"),
                    rec.get("meal_plan", "Сніданки"),
                    rec.get("departure_city", "Варшава"),
                    rec["start_date"],
                    rec["end_date"],
                    float(rec["base_price"]),
                    int(rec.get("discount_percent", 0)),
                    int(rec.get("total_seats", 30)),
                    int(rec.get("total_seats", 30)),
                    str(rec.get("is_hot", "false")).lower() == "true",
                    rec.get("image_url", "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80"),
                    rec.get("description", "Імпортований тур із зовнішнього джерела даних."),
                ),
            )
            inserted += 1

        if inserted > 0:
            cur.execute("CALL dwh.sp_refresh_dwh();")

    return {"message": f"Успішно інтегровано {inserted} тур(ів) та оновлено DWH", "inserted": inserted}