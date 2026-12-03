"""
Модуль підключення до СКБД PostgreSQL для туристичної агенції TRAVEL GO.
Використовує пул з'єднань ThreadedConnectionPool та словниковий курсор RealDictCursor.
"""

import os
from contextlib import contextmanager
from dotenv import load_dotenv
from psycopg2 import pool
from psycopg2.extras import RealDictCursor

load_dotenv()

_db_pool: pool.ThreadedConnectionPool | None = None


def init_db_pool() -> None:
    global _db_pool
    if _db_pool is None:
        _db_pool = pool.ThreadedConnectionPool(
            minconn=1,
            maxconn=10,
            host=os.getenv("PGHOST", "localhost"),
            port=int(os.getenv("PGPORT", "5432")),
            dbname=os.getenv("PGDATABASE", "travel_go"),
            user=os.getenv("PGUSER", "postgres"),
            password=os.getenv("PGPASSWORD", "postgres"),
        )


def close_db_pool() -> None:
    global _db_pool
    if _db_pool is not None:
        _db_pool.closeall()
        _db_pool = None


@contextmanager
def get_cursor(commit: bool = False):
    """Контекстний менеджер для безпечної роботи з транзакціями PostgreSQL."""
    if _db_pool is None:
        init_db_pool()
    conn = _db_pool.getconn()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            yield cur
        if commit:
            conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        _db_pool.putconn(conn)