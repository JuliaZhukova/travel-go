"""
Роутер бронювань та оплат:
- Публічне оформлення замовлення з автостворенням клієнта та викликом тригерів квоти/суми;
- CRM-управління заявками (перегляд, зміна статусів, реєстрація оплати через sp_register_payment).
"""

import uuid
from typing import Optional
import psycopg2
from fastapi import APIRouter, HTTPException, Query
from app.db import get_cursor
from app.schemas import BookingStatusUpdate, PaymentCreate, PublicBookingCreate

router = APIRouter(prefix="/api/bookings", tags=["Bookings"])


@router.post("", status_code=201)
def create_public_booking(payload: PublicBookingCreate):
    """
    Оформлення нового бронювання клієнтом.
    SQL-тригери автоматично:
    1) розрахують актуальну ціну і total_amount (trg_booking_calculate_total),
    2) перевірять та зменшать available_seats (trg_booking_quota_control).
    """
    try:
        with get_cursor(commit=True) as cur:
            # 1. Пошук або створення клієнта за email
            cur.execute(
                """
                INSERT INTO oltp.clients (
                    first_name, last_name, email, phone,
                    passport_latin_name, passport_number, birth_date
                ) VALUES (%s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (email) DO UPDATE
                   SET first_name = EXCLUDED.first_name,
                       last_name  = EXCLUDED.last_name,
                       phone      = EXCLUDED.phone,
                       passport_latin_name = COALESCE(EXCLUDED.passport_latin_name, oltp.clients.passport_latin_name),
                       passport_number     = COALESCE(EXCLUDED.passport_number, oltp.clients.passport_number)
                RETURNING client_id;
                """,
                (
                    payload.first_name, payload.last_name, payload.email, payload.phone,
                    payload.passport_latin_name, payload.passport_number, payload.birth_date,
                ),
            )
            client_id = cur.fetchone()["client_id"]

            # 2. Автопризначення найменш завантаженого активного менеджера
            cur.execute(
                """
                SELECT m.manager_id
                FROM oltp.managers m
                LEFT JOIN oltp.bookings b
                  ON m.manager_id = b.manager_id AND b.status IN ('pending', 'confirmed')
                WHERE m.is_active = TRUE
                GROUP BY m.manager_id
                ORDER BY COUNT(b.booking_id) ASC
                LIMIT 1;
                """
            )
            mgr_row = cur.fetchone()
            manager_id = mgr_row["manager_id"] if mgr_row else None

            # 3. Вставка бронювання (суму та квоту обчислюють BEFORE INSERT тригери)
            cur.execute(
                """
                INSERT INTO oltp.bookings (
                    tour_id, client_id, manager_id, tourists_count,
                    unit_price_snapshot, total_amount, payment_method, status, notes
                ) VALUES (%s, %s, %s, %s, NULL, NULL, %s, 'pending', %s)
                RETURNING booking_id, tour_id, tourists_count,
                          unit_price_snapshot::FLOAT AS unit_price,
                          total_amount::FLOAT AS total_amount,
                          status, booking_date;
                """,
                (
                    payload.tour_id, client_id, manager_id,
                    payload.tourists_count, payload.payment_method, payload.notes,
                ),
            )
            booking = cur.fetchone()

            # Якщо обрано онлайн-оплату карткою — одразу реєструємо платіж збереженою процедурою
            if payload.payment_method == "card_online":
                tx_ref = f"TG-WEB-{booking['booking_id']:06d}-{uuid.uuid4().hex[:6].upper()}"
                cur.execute(
                    "CALL oltp.sp_register_payment(%s, %s, %s, %s);",
                    (booking["booking_id"], booking["total_amount"], "card_online", tx_ref),
                )
                booking["status"] = "paid"

            # Оновлюємо аналітичне сховище, щоб нове замовлення миттєво з'явилося на дашборді
            cur.execute("CALL dwh.sp_refresh_dwh();")

            return {
                "message": "Замовлення прийнято! Для підтвердження ми вам зателефонуємо.",
                "booking": booking,
            }

    except psycopg2.Error as exc:
        msg = exc.pgerror.split("\n")[0] if exc.pgerror else str(exc)
        raise HTTPException(status_code=400, detail=msg)


@router.get("")
def list_bookings(
    status: Optional[str] = None,
    manager_id: Optional[int] = None,
    search: Optional[str] = None,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    """CRM: список бронювань із деталями туру, клієнта та менеджера."""
    conditions = []
    params: list = []

    if status:
        conditions.append("b.status = %s")
        params.append(status)
    if manager_id:
        conditions.append("b.manager_id = %s")
        params.append(manager_id)
    if search:
        conditions.append(
            "(t.title ILIKE %s OR cl.first_name || ' ' || cl.last_name ILIKE %s OR cl.email ILIKE %s)"
        )
        like_q = f"%{search.strip()}%"
        params.extend([like_q, like_q, like_q])

    where_sql = f"WHERE {' AND '.join(conditions)}" if conditions else ""

    with get_cursor() as cur:
        cur.execute(
            f"""
            SELECT COUNT(*)::INT AS total
            FROM oltp.bookings b
            JOIN oltp.tours t ON b.tour_id = t.tour_id
            JOIN oltp.clients cl ON b.client_id = cl.client_id
            {where_sql};
            """,
            params,
        )
        total = cur.fetchone()["total"]

        cur.execute(
            f"""
            SELECT
                b.booking_id,
                b.booking_date,
                b.tourists_count,
                b.unit_price_snapshot::FLOAT AS unit_price,
                b.total_amount::FLOAT AS total_amount,
                b.payment_method,
                b.status,
                b.notes,
                t.tour_id,
                t.title AS tour_title,
                c.name AS country_name,
                cl.client_id,
                cl.first_name || ' ' || cl.last_name AS client_name,
                cl.phone AS client_phone,
                cl.email AS client_email,
                m.manager_id,
                m.full_name AS manager_name,
                COALESCE(p.paid_sum, 0)::FLOAT AS paid_amount
            FROM oltp.bookings b
            JOIN oltp.tours t ON b.tour_id = t.tour_id
            JOIN oltp.countries c ON t.country_id = c.country_id
            JOIN oltp.clients cl ON b.client_id = cl.client_id
            LEFT JOIN oltp.managers m ON b.manager_id = m.manager_id
            LEFT JOIN (
                SELECT booking_id, SUM(amount) AS paid_sum
                FROM oltp.payments
                WHERE status = 'completed'
                GROUP BY booking_id
            ) p ON b.booking_id = p.booking_id
            {where_sql}
            ORDER BY b.booking_date DESC, b.booking_id DESC
            LIMIT %s OFFSET %s;
            """,
            params + [limit, offset],
        )
        items = cur.fetchall()

    return {"total": total, "items": items}


@router.patch("/{booking_id}/status")
def update_booking_status(booking_id: int, payload: BookingStatusUpdate):
    """
    CRM: зміна статусу заявки.
    Тригери автоматично повертають/резервують місця та пишуть запис в oltp.audit_log.
    """
    try:
        with get_cursor(commit=True) as cur:
            cur.execute(
                """
                UPDATE oltp.bookings
                   SET status     = %s,
                       manager_id = COALESCE(%s, manager_id),
                       notes      = COALESCE(%s, notes)
                 WHERE booking_id = %s
                RETURNING booking_id, status, total_amount::FLOAT AS total_amount;
                """,
                (payload.status, payload.manager_id, payload.notes, booking_id),
            )
            updated = cur.fetchone()
            if not updated:
                raise HTTPException(status_code=404, detail="Бронювання не знайдено")

            cur.execute("CALL dwh.sp_refresh_dwh();")
            return updated

    except psycopg2.Error as exc:
        msg = exc.pgerror.split("\n")[0] if exc.pgerror else str(exc)
        raise HTTPException(status_code=400, detail=msg)


@router.post("/{booking_id}/pay")
def register_booking_payment(booking_id: int, payload: PaymentCreate):
    """CRM: реєстрація оплати через збережену процедуру oltp.sp_register_payment."""
    tx_ref = f"TG-CRM-{booking_id:06d}-{uuid.uuid4().hex[:6].upper()}"
    try:
        with get_cursor(commit=True) as cur:
            cur.execute(
                "CALL oltp.sp_register_payment(%s, %s, %s, %s);",
                (booking_id, payload.amount, payload.payment_method, tx_ref),
            )
            cur.execute("CALL dwh.sp_refresh_dwh();")
        return {"message": "Оплату зареєстровано, DWH оновлено", "transaction_ref": tx_ref}
    except psycopg2.Error as exc:
        msg = exc.pgerror.split("\n")[0] if exc.pgerror else str(exc)
        raise HTTPException(status_code=400, detail=msg)