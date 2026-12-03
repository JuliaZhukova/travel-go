"""
Роутер каталогу турів (публічна фільтрація, картка туру, CRM CRUD).
"""

from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from app.db import get_cursor
from app.schemas import TourCreate, TourUpdate

router = APIRouter(prefix="/api/tours", tags=["Tours"])


@router.get("")
def list_tours(
    country_ids: Optional[str] = Query(None, description="ID країн через кому, напр. 1,2,8"),
    tour_types: Optional[str] = Query(None, description="Типи турів через кому"),
    category: Optional[str] = None,
    all_inclusive: Optional[bool] = None,
    has_spa: Optional[bool] = None,
    has_transfer: Optional[bool] = None,
    has_aquapark: Optional[bool] = None,
    is_hot: Optional[bool] = None,
    min_price: Optional[float] = Query(None, ge=0),
    max_price: Optional[float] = Query(None, ge=0),
    search: Optional[str] = None,
    include_inactive: bool = False,
    sort_by: str = Query("popular", pattern="^(popular|price_asc|price_desc|rating|discount)$"),
):
    """Отримання каталогу турів з фільтрацією та агрегованим рейтингом."""
    conditions = []
    params: list = []

    if not include_inactive:
        conditions.append("t.is_active = TRUE")

    if country_ids:
        ids = [int(x.strip()) for x in country_ids.split(",") if x.strip().isdigit()]
        if ids:
            conditions.append("t.country_id = ANY(%s)")
            params.append(ids)

    if tour_types:
        types_list = [x.strip() for x in tour_types.split(",") if x.strip()]
        if types_list:
            conditions.append("t.tour_type = ANY(%s)")
            params.append(types_list)

    if category:
        conditions.append("t.category = %s")
        params.append(category)

    if all_inclusive:
        conditions.append("t.all_inclusive = TRUE")
    if has_spa:
        conditions.append("t.has_spa = TRUE")
    if has_transfer:
        conditions.append("t.has_transfer = TRUE")
    if has_aquapark:
        conditions.append("t.has_aquapark = TRUE")
    if is_hot is not None:
        conditions.append("t.is_hot = %s")
        params.append(is_hot)

    if min_price is not None:
        conditions.append("ROUND(t.base_price * (1 - t.discount_percent / 100.0), 2) >= %s")
        params.append(min_price)
    if max_price is not None:
        conditions.append("ROUND(t.base_price * (1 - t.discount_percent / 100.0), 2) <= %s")
        params.append(max_price)

    if search:
        conditions.append("(t.title ILIKE %s OR t.city ILIKE %s OR c.name ILIKE %s)")
        like_term = f"%{search.strip()}%"
        params.extend([like_term, like_term, like_term])

    where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""

    order_map = {
        "popular": "bookings_count DESC, avg_rating DESC, t.tour_id ASC",
        "price_asc": "final_price ASC",
        "price_desc": "final_price DESC",
        "rating": "avg_rating DESC, reviews_count DESC",
        "discount": "t.discount_percent DESC, final_price ASC",
    }

    query = f"""
        SELECT
            t.tour_id,
            t.country_id,
            c.name AS country_name,
            c.region,
            t.title,
            t.city,
            t.hotel_name,
            t.tour_type,
            t.category,
            t.meal_plan,
            t.departure_city,
            t.start_date,
            t.end_date,
            t.duration_nights,
            t.base_price::FLOAT AS base_price,
            t.discount_percent,
            ROUND(t.base_price * (1 - t.discount_percent / 100.0), 2)::FLOAT AS final_price,
            t.total_seats,
            t.available_seats,
            t.all_inclusive,
            t.has_spa,
            t.has_transfer,
            t.has_aquapark,
            t.is_hot,
            t.image_url,
            t.description,
            t.is_active,
            COALESCE(r.avg_rating, 4.9)::FLOAT AS avg_rating,
            COALESCE(r.reviews_count, 0)::INT  AS reviews_count,
            COALESCE(b.bookings_count, 0)::INT AS bookings_count
        FROM oltp.tours t
        JOIN oltp.countries c ON t.country_id = c.country_id
        LEFT JOIN (
            SELECT tour_id, ROUND(AVG(rating), 1) AS avg_rating, COUNT(*) AS reviews_count
            FROM oltp.reviews
            WHERE is_published = TRUE
            GROUP BY tour_id
        ) r ON t.tour_id = r.tour_id
        LEFT JOIN (
            SELECT tour_id, COUNT(*) AS bookings_count
            FROM oltp.bookings
            WHERE status <> 'cancelled'
            GROUP BY tour_id
        ) b ON t.tour_id = b.tour_id
        {where_sql}
        ORDER BY {order_map[sort_by]};
    """

    with get_cursor() as cur:
        cur.execute(query, params)
        rows = cur.fetchall()

    return {"total": len(rows), "items": rows}


@router.get("/{tour_id}")
def get_tour_detail(tour_id: int):
    """Детальна інформація про тур + опубліковані відгуки клієнтів."""
    with get_cursor() as cur:
        cur.execute(
            """
            SELECT
                t.*,
                t.base_price::FLOAT AS base_price,
                ROUND(t.base_price * (1 - t.discount_percent / 100.0), 2)::FLOAT AS final_price,
                c.name AS country_name,
                c.region,
                c.visa_required,
                COALESCE((SELECT ROUND(AVG(rating), 1)::FLOAT FROM oltp.reviews WHERE tour_id = t.tour_id), 4.9) AS avg_rating,
                (SELECT COUNT(*)::INT FROM oltp.reviews WHERE tour_id = t.tour_id) AS reviews_count
            FROM oltp.tours t
            JOIN oltp.countries c ON t.country_id = c.country_id
            WHERE t.tour_id = %s;
            """,
            (tour_id,),
        )
        tour = cur.fetchone()
        if not tour:
            raise HTTPException(status_code=404, detail="Тур не знайдено")

        cur.execute(
            """
            SELECT
                r.review_id,
                r.rating,
                r.comment,
                r.created_at,
                cl.first_name || ' ' || cl.last_name AS client_name
            FROM oltp.reviews r
            JOIN oltp.clients cl ON r.client_id = cl.client_id
            WHERE r.tour_id = %s AND r.is_published = TRUE
            ORDER BY r.created_at DESC
            LIMIT 10;
            """,
            (tour_id,),
        )
        tour["reviews"] = cur.fetchall()

    return tour


@router.post("", status_code=201)
def create_tour(payload: TourCreate):
    """CRM: створення нового туру в каталозі."""
    with get_cursor(commit=True) as cur:
        cur.execute(
            """
            INSERT INTO oltp.tours (
                country_id, title, city, hotel_name, tour_type, category,
                meal_plan, departure_city, start_date, end_date,
                base_price, discount_percent, total_seats, available_seats,
                all_inclusive, has_spa, has_transfer, has_aquapark,
                is_hot, image_url, description
            ) VALUES (
                %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s
            )
            RETURNING tour_id, title, base_price::FLOAT AS base_price;
            """,
            (
                payload.country_id, payload.title, payload.city, payload.hotel_name,
                payload.tour_type, payload.category, payload.meal_plan, payload.departure_city,
                payload.start_date, payload.end_date, payload.base_price, payload.discount_percent,
                payload.total_seats, payload.total_seats, payload.all_inclusive, payload.has_spa,
                payload.has_transfer, payload.has_aquapark, payload.is_hot,
                payload.image_url, payload.description,
            ),
        )
        return cur.fetchone()


@router.patch("/{tour_id}")
def update_tour(tour_id: int, payload: TourUpdate):
    """CRM: оновлення параметрів туру (при зміні ціни спрацьовує тригер аудиту!)."""
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(status_code=400, detail="Немає полів для оновлення")

    set_clause = ", ".join(f"{col} = %s" for col in data.keys())
    values = list(data.values()) + [tour_id]

    with get_cursor(commit=True) as cur:
        cur.execute(
            f"UPDATE oltp.tours SET {set_clause} WHERE tour_id = %s RETURNING tour_id, title, base_price::FLOAT, discount_percent, available_seats, is_hot, is_active;",
            values,
        )
        updated = cur.fetchone()
        if not updated:
            raise HTTPException(status_code=404, detail="Тур не знайдено")
        return updated


@router.delete("/{tour_id}")
def archive_tour(tour_id: int):
    """CRM: безпечне архівування туру (soft-delete) для збереження історичної цілісності DWH."""
    with get_cursor(commit=True) as cur:
        cur.execute(
            "UPDATE oltp.tours SET is_active = FALSE WHERE tour_id = %s RETURNING tour_id, title;",
            (tour_id,),
        )
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Тур не знайдено")
        return {"message": "Тур деактивовано", "tour": row}