"""
Довідники та CRM-ендпоінти: країни, менеджери, база клієнтів, відгуки та журнал аудиту.
"""

from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from app.db import get_cursor
from app.schemas import ReviewCreate
from pydantic import BaseModel

router = APIRouter(prefix="/api", tags=["CRM & References"])


@router.get("/countries")
def list_countries():
    with get_cursor() as cur:
        cur.execute(
            """
            SELECT c.country_id, c.name, c.iso_code, c.region, c.visa_required,
                   COUNT(t.tour_id) FILTER (WHERE t.is_active)::INT AS active_tours_count
            FROM oltp.countries c
            LEFT JOIN oltp.tours t ON c.country_id = t.country_id
            GROUP BY c.country_id
            ORDER BY c.name ASC;
            """
        )
        return cur.fetchall()


@router.get("/managers")
def list_managers():
    with get_cursor() as cur:
        cur.execute(
            """
            SELECT manager_id, full_name, email, phone, department,
                   commission_rate::FLOAT AS commission_rate, hire_date, is_active
            FROM oltp.managers
            ORDER BY manager_id ASC;
            """
        )
        return cur.fetchall()


@router.get("/clients")
def list_clients(search: Optional[str] = None, limit: int = Query(50, ge=1, le=200)):
    conditions = []
    params: list = []
    if search:
        conditions.append("(cl.first_name || ' ' || cl.last_name ILIKE %s OR cl.email ILIKE %s OR cl.phone ILIKE %s)")
        like_q = f"%{search.strip()}%"
        params.extend([like_q, like_q, like_q])
    where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""

    with get_cursor() as cur:
        cur.execute(
            f"""
            SELECT
                cl.client_id,
                cl.first_name,
                cl.last_name,
                cl.email,
                cl.phone,
                cl.birth_date,
                cl.created_at,
                COUNT(b.booking_id)::INT AS bookings_count,
                COALESCE(SUM(b.total_amount) FILTER (WHERE b.status IN ('paid', 'completed')), 0)::FLOAT AS lifetime_value
            FROM oltp.clients cl
            LEFT JOIN oltp.bookings b ON cl.client_id = b.client_id
            {where_sql}
            GROUP BY cl.client_id
            ORDER BY lifetime_value DESC, cl.client_id ASC
            LIMIT %s;
            """,
            params + [limit],
        )
        return cur.fetchall()


@router.get("/reviews")
def list_latest_reviews(limit: int = Query(6, ge=1, le=50)):
    with get_cursor() as cur:
        cur.execute(
            """
            SELECT
                r.review_id,
                r.rating,
                r.comment,
                r.created_at,
                t.title AS tour_title,
                c.name AS country_name,
                cl.first_name || ' ' || cl.last_name AS client_name
            FROM oltp.reviews r
            JOIN oltp.tours t ON r.tour_id = t.tour_id
            JOIN oltp.countries c ON t.country_id = c.country_id
            JOIN oltp.clients cl ON r.client_id = cl.client_id
            WHERE r.is_published = TRUE
            ORDER BY r.review_id ASC
            LIMIT %s;
            """,
            (limit,),
        )
        return cur.fetchall()


@router.post("/reviews", status_code=201)
def add_review(payload: ReviewCreate):
    with get_cursor(commit=True) as cur:
        cur.execute("SELECT client_id FROM oltp.clients WHERE email = %s;", (payload.client_email,))
        cl = cur.fetchone()
        if not cl:
            raise HTTPException(status_code=404, detail="Клієнта з таким email не знайдено у системі")
        cur.execute(
            """
            INSERT INTO oltp.reviews (tour_id, client_id, rating, comment)
            VALUES (%s, %s, %s, %s)
            RETURNING review_id, rating, comment, created_at;
            """,
            (payload.tour_id, cl["client_id"], payload.rating, payload.comment),
        )
        return cur.fetchone()


@router.get("/audit-log")
def get_audit_log(limit: int = Query(40, ge=1, le=200)):
    """Журнал автоматичних записів SQL-тригерів (зміни статусів бронювань та цін турів)."""
    with get_cursor() as cur:
        cur.execute(
            """
            SELECT log_id, table_name, record_id, action_type,
                   old_value, new_value, changed_by, changed_at
            FROM oltp.audit_log
            ORDER BY changed_at DESC, log_id DESC
            LIMIT %s;
            """,
            (limit,),
        )
        return cur.fetchall()


class ManagerLoginRequest(BaseModel):
    email: str
    password: str


@router.post("/auth/login")
def manager_login(payload: ManagerLoginRequest):
    """Авторизація менеджера агенції за реальним записом з таблиці oltp.managers."""
    with get_cursor() as cur:
        cur.execute(
            """
            SELECT manager_id, full_name, email, department, commission_rate::FLOAT AS commission_rate
            FROM oltp.managers
            WHERE LOWER(email) = LOWER(%s) AND is_active = TRUE;
            """,
            (payload.email.strip(),),
        )
        manager = cur.fetchone()

    if not manager or payload.password != "travel2026":
        raise HTTPException(status_code=401, detail="Невірний email або пароль менеджера")

    return {"manager": manager}