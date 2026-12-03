-- ============================================================================
-- Файл: database/03_dwh_star_and_views.sql
-- Опис: Аналітичне сховище даних (DWH, схема «Зірка»), таблиця метаданих,
--       ETL-процедура та матеріалізовані представлення для BI-дашборду
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS dwh;

DROP MATERIALIZED VIEW IF EXISTS dwh.mv_manager_performance CASCADE;
DROP MATERIALIZED VIEW IF EXISTS dwh.mv_top_destinations_profitability CASCADE;
DROP MATERIALIZED VIEW IF EXISTS dwh.mv_monthly_sales_dynamics CASCADE;
DROP VIEW IF EXISTS dwh.v_status_distribution CASCADE;
DROP VIEW IF EXISTS dwh.v_sales_kpi_summary CASCADE;

DROP TABLE IF EXISTS dwh.fact_sales CASCADE;
DROP TABLE IF EXISTS dwh.dim_client CASCADE;
DROP TABLE IF EXISTS dwh.dim_manager CASCADE;
DROP TABLE IF EXISTS dwh.dim_tour CASCADE;
DROP TABLE IF EXISTS dwh.dim_country CASCADE;
DROP TABLE IF EXISTS dwh.dim_date CASCADE;
DROP TABLE IF EXISTS dwh.metadata_catalog CASCADE;

-- ============================================================================
-- 1. ТАБЛИЦЯ МЕТАДАНИХ СХОВИЩА ДАНИХ (обов'язкова вимога п. 2.6 методички)
-- ============================================================================
CREATE TABLE dwh.metadata_catalog (
    metadata_id       SERIAL PRIMARY KEY,
    schema_name       VARCHAR(30)  NOT NULL,
    object_name       VARCHAR(80)  NOT NULL,
    object_type       VARCHAR(30)  NOT NULL CHECK (object_type IN ('OLTP_TABLE', 'DIM_TABLE', 'FACT_TABLE', 'MATERIALIZED_VIEW', 'VIEW')),
    source_system     VARCHAR(100) NOT NULL,
    granularity       VARCHAR(150) NOT NULL,
    business_desc     TEXT         NOT NULL,
    refresh_strategy  VARCHAR(60)  NOT NULL,
    last_refreshed_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    row_count         BIGINT       NOT NULL DEFAULT 0,
    UNIQUE (schema_name, object_name)
);

-- ============================================================================
-- 2. ТАБЛИЦІ ВИМІРІВ (DIMENSIONS)
-- ============================================================================

-- Вимір часу (календарна розмірність)
CREATE TABLE dwh.dim_date (
    date_key      INT         PRIMARY KEY, -- YYYYMMDD
    full_date     DATE        NOT NULL UNIQUE,
    year          SMALLINT    NOT NULL,
    quarter       SMALLINT    NOT NULL,
    month         SMALLINT    NOT NULL,
    month_name_uk VARCHAR(20) NOT NULL,
    day           SMALLINT    NOT NULL,
    day_of_week   SMALLINT    NOT NULL,
    season        VARCHAR(15) NOT NULL,
    is_weekend    BOOLEAN     NOT NULL
);

-- Заповнення виміру часу на 2024–2027 роки
INSERT INTO dwh.dim_date (
    date_key, full_date, year, quarter, month, month_name_uk, day, day_of_week, season, is_weekend
)
SELECT
    TO_CHAR(d, 'YYYYMMDD')::INT,
    d::DATE,
    EXTRACT(YEAR FROM d)::SMALLINT,
    EXTRACT(QUARTER FROM d)::SMALLINT,
    EXTRACT(MONTH FROM d)::SMALLINT,
    (ARRAY['Січень','Лютий','Березень','Квітень','Травень','Червень',
           'Липень','Серпень','Вересень','Жовтень','Листопад','Грудень'])[EXTRACT(MONTH FROM d)::INT],
    EXTRACT(DAY FROM d)::SMALLINT,
    EXTRACT(ISODOW FROM d)::SMALLINT,
    CASE
        WHEN EXTRACT(MONTH FROM d) IN (12, 1, 2) THEN 'Зима'
        WHEN EXTRACT(MONTH FROM d) IN (3, 4, 5)  THEN 'Весна'
        WHEN EXTRACT(MONTH FROM d) IN (6, 7, 8)  THEN 'Літо'
        ELSE 'Осінь'
    END,
    EXTRACT(ISODOW FROM d) IN (6, 7)
FROM generate_series('2024-01-01'::DATE, '2027-12-31'::DATE, '1 day'::INTERVAL) AS gs(d);

-- Вимір країн
CREATE TABLE dwh.dim_country (
    country_key   SERIAL PRIMARY KEY,
    country_id    INT          NOT NULL UNIQUE,
    country_name  VARCHAR(100) NOT NULL,
    iso_code      CHAR(2)      NOT NULL,
    region        VARCHAR(60)  NOT NULL,
    visa_required BOOLEAN      NOT NULL
);

-- Вимір турів
CREATE TABLE dwh.dim_tour (
    tour_key         SERIAL PRIMARY KEY,
    tour_id          INT           NOT NULL UNIQUE,
    title            VARCHAR(150)  NOT NULL,
    city             VARCHAR(100)  NOT NULL,
    tour_type        VARCHAR(40)   NOT NULL,
    category         VARCHAR(40)   NOT NULL,
    meal_plan        VARCHAR(60)   NOT NULL,
    duration_nights  INT           NOT NULL,
    base_price       NUMERIC(12,2) NOT NULL,
    discount_percent SMALLINT      NOT NULL,
    is_hot           BOOLEAN       NOT NULL
);

-- Вимір менеджерів
CREATE TABLE dwh.dim_manager (
    manager_key     SERIAL PRIMARY KEY,
    manager_id      INT           NOT NULL UNIQUE,
    full_name       VARCHAR(120)  NOT NULL,
    department      VARCHAR(80)   NOT NULL,
    commission_rate NUMERIC(4, 2) NOT NULL
);

-- Вимір клієнтів
CREATE TABLE dwh.dim_client (
    client_key SERIAL PRIMARY KEY,
    client_id  INT          NOT NULL UNIQUE,
    full_name  VARCHAR(130) NOT NULL,
    email      VARCHAR(120) NOT NULL,
    age_group  VARCHAR(20)  NOT NULL
);

-- ============================================================================
-- 3. ТАБЛИЦЯ ФАКТІВ ПРОДАЖІВ (FACT TABLE — центр «Зірки»)
-- ============================================================================
CREATE TABLE dwh.fact_sales (
    sale_key           BIGSERIAL PRIMARY KEY,
    booking_id         INT           NOT NULL UNIQUE,
    date_key           INT           NOT NULL REFERENCES dwh.dim_date(date_key),
    country_key        INT           NOT NULL REFERENCES dwh.dim_country(country_key),
    tour_key           INT           NOT NULL REFERENCES dwh.dim_tour(tour_key),
    manager_key        INT           REFERENCES dwh.dim_manager(manager_key),
    client_key         INT           NOT NULL REFERENCES dwh.dim_client(client_key),
    tourists_count     SMALLINT      NOT NULL,
    gross_amount       NUMERIC(12,2) NOT NULL,
    paid_amount        NUMERIC(12,2) NOT NULL DEFAULT 0,
    manager_commission NUMERIC(12,2) NOT NULL DEFAULT 0,
    booking_status     VARCHAR(20)   NOT NULL,
    payment_method     VARCHAR(40)   NOT NULL,
    is_paid            BOOLEAN       NOT NULL,
    is_cancelled       BOOLEAN       NOT NULL
);

CREATE INDEX idx_fact_sales_date    ON dwh.fact_sales(date_key);
CREATE INDEX idx_fact_sales_country ON dwh.fact_sales(country_key);
CREATE INDEX idx_fact_sales_tour    ON dwh.fact_sales(tour_key);
CREATE INDEX idx_fact_sales_manager ON dwh.fact_sales(manager_key);
CREATE INDEX idx_fact_sales_status  ON dwh.fact_sales(booking_status);

-- ============================================================================
-- 4. АНАЛІТИЧНІ ПРЕДСТАВЛЕННЯ (MATERIALIZED VIEWS & VIEWS)
-- ============================================================================

-- MV 1: Помісячна динаміка продажів, накопичувальний підсумок (YTD) та MoM-ріст
CREATE MATERIALIZED VIEW dwh.mv_monthly_sales_dynamics AS
WITH monthly AS (
    SELECT
        d.year,
        d.month,
        d.month_name_uk,
        d.season,
        COUNT(f.sale_key)                                            AS total_bookings,
        COUNT(f.sale_key) FILTER (WHERE f.is_paid)                   AS paid_bookings,
        COUNT(f.sale_key) FILTER (WHERE f.is_cancelled)              AS cancelled_bookings,
        COALESCE(SUM(f.tourists_count) FILTER (WHERE f.is_paid), 0)  AS total_tourists,
        COALESCE(SUM(f.paid_amount), 0)                              AS revenue,
        ROUND(COALESCE(AVG(f.paid_amount) FILTER (WHERE f.is_paid), 0), 2) AS avg_check
    FROM dwh.fact_sales f
    JOIN dwh.dim_date d ON f.date_key = d.date_key
    GROUP BY d.year, d.month, d.month_name_uk, d.season
)
SELECT
    year,
    month,
    LPAD(month::TEXT, 2, '0') || '.' || year::TEXT AS period_label,
    month_name_uk,
    season,
    total_bookings,
    paid_bookings,
    cancelled_bookings,
    total_tourists,
    revenue,
    avg_check,
    ROUND(100.0 * paid_bookings / NULLIF(total_bookings, 0), 2)      AS conversion_rate,
    ROUND(100.0 * cancelled_bookings / NULLIF(total_bookings, 0), 2) AS cancellation_rate,
    SUM(revenue) OVER (PARTITION BY year ORDER BY month)             AS ytd_revenue,
    ROUND(
        100.0 * (revenue - LAG(revenue) OVER (ORDER BY year, month))
        / NULLIF(LAG(revenue) OVER (ORDER BY year, month), 0),
        2
    ) AS mom_growth_pct
FROM monthly
ORDER BY year, month;

-- MV 2: ТОП напрямків за прибутковістю та часткою виручки
CREATE MATERIALIZED VIEW dwh.mv_top_destinations_profitability AS
WITH country_agg AS (
    SELECT
        c.country_id,
        c.country_name,
        c.region,
        COUNT(f.sale_key)                                           AS total_bookings,
        COUNT(f.sale_key) FILTER (WHERE f.is_paid)                  AS paid_bookings,
        COALESCE(SUM(f.tourists_count) FILTER (WHERE f.is_paid), 0) AS total_tourists,
        COALESCE(SUM(f.paid_amount), 0)                             AS total_revenue,
        ROUND(COALESCE(AVG(f.paid_amount) FILTER (WHERE f.is_paid), 0), 2) AS avg_check
    FROM dwh.fact_sales f
    JOIN dwh.dim_country c ON f.country_key = c.country_key
    GROUP BY c.country_id, c.country_name, c.region
    HAVING COUNT(f.sale_key) >= 1
)
SELECT
    RANK() OVER (ORDER BY total_revenue DESC) AS revenue_rank,
    country_id,
    country_name,
    region,
    total_bookings,
    paid_bookings,
    total_tourists,
    total_revenue,
    avg_check,
    ROUND(100.0 * total_revenue / NULLIF(SUM(total_revenue) OVER (), 0), 2) AS revenue_share_pct
FROM country_agg
ORDER BY revenue_rank;

-- MV 3: Рейтинг ефективності менеджерів агенції
CREATE MATERIALIZED VIEW dwh.mv_manager_performance AS
WITH mgr_agg AS (
    SELECT
        m.manager_id,
        m.full_name,
        m.department,
        m.commission_rate,
        COUNT(f.sale_key)                                           AS total_bookings,
        COUNT(f.sale_key) FILTER (WHERE f.is_paid)                  AS paid_bookings,
        COUNT(f.sale_key) FILTER (WHERE f.is_cancelled)             AS cancelled_bookings,
        COALESCE(SUM(f.paid_amount), 0)                             AS total_revenue,
        COALESCE(SUM(f.manager_commission), 0)                      AS total_commission,
        ROUND(COALESCE(AVG(f.paid_amount) FILTER (WHERE f.is_paid), 0), 2) AS avg_check
    FROM dwh.fact_sales f
    JOIN dwh.dim_manager m ON f.manager_key = m.manager_key
    GROUP BY m.manager_id, m.full_name, m.department, m.commission_rate
    HAVING COUNT(f.sale_key) >= 1
)
SELECT
    DENSE_RANK() OVER (ORDER BY total_revenue DESC) AS efficiency_rank,
    manager_id,
    full_name,
    department,
    commission_rate,
    total_bookings,
    paid_bookings,
    cancelled_bookings,
    ROUND(100.0 * paid_bookings / NULLIF(total_bookings, 0), 2) AS conversion_rate,
    total_revenue,
    total_commission,
    avg_check
FROM mgr_agg
ORDER BY efficiency_rank;

-- VIEW 4: Зведені KPI продажів
CREATE OR REPLACE VIEW dwh.v_sales_kpi_summary AS
SELECT
    COUNT(*)                                                               AS total_bookings,
    COUNT(*) FILTER (WHERE is_paid)                                        AS paid_bookings,
    COUNT(*) FILTER (WHERE is_cancelled)                                   AS cancelled_bookings,
    COALESCE(SUM(paid_amount), 0)                                          AS total_revenue,
    ROUND(COALESCE(AVG(paid_amount) FILTER (WHERE is_paid), 0), 2)         AS avg_check,
    ROUND(100.0 * COUNT(*) FILTER (WHERE is_paid) / NULLIF(COUNT(*), 0), 2)      AS conversion_rate,
    ROUND(100.0 * COUNT(*) FILTER (WHERE is_cancelled) / NULLIF(COUNT(*), 0), 2) AS cancellation_rate
FROM dwh.fact_sales;

-- VIEW 5: Розподіл бронювань за статусами
CREATE OR REPLACE VIEW dwh.v_status_distribution AS
SELECT
    booking_status,
    COUNT(*) AS bookings_count,
    COALESCE(SUM(gross_amount), 0) AS total_gross_amount,
    COALESCE(SUM(paid_amount), 0)  AS total_paid_amount,
    ROUND(100.0 * COUNT(*) / NULLIF(SUM(COUNT(*)) OVER (), 0), 2) AS share_pct
FROM dwh.fact_sales
GROUP BY booking_status
ORDER BY bookings_count DESC;

-- ============================================================================
-- 5. ЗБЕРЕЖЕНА ETL-ПРОЦЕДУРА ОНОВЛЕННЯ СХОВИЩА ТА МЕТАДАНИХ
-- ============================================================================
CREATE OR REPLACE PROCEDURE dwh.sp_refresh_dwh()
LANGUAGE plpgsql
AS $$
BEGIN
    -- 1. Синхронізація таблиць вимірів (UPSERT)
    INSERT INTO dwh.dim_country (country_id, country_name, iso_code, region, visa_required)
    SELECT country_id, name, iso_code, region, visa_required
      FROM oltp.countries
    ON CONFLICT (country_id) DO UPDATE
       SET country_name  = EXCLUDED.country_name,
           iso_code      = EXCLUDED.iso_code,
           region        = EXCLUDED.region,
           visa_required = EXCLUDED.visa_required;

    INSERT INTO dwh.dim_tour (
        tour_id, title, city, tour_type, category, meal_plan,
        duration_nights, base_price, discount_percent, is_hot
    )
    SELECT
        tour_id, title, city, tour_type, category, meal_plan,
        duration_nights, base_price, discount_percent, is_hot
      FROM oltp.tours
    ON CONFLICT (tour_id) DO UPDATE
       SET title            = EXCLUDED.title,
           city             = EXCLUDED.city,
           tour_type        = EXCLUDED.tour_type,
           category         = EXCLUDED.category,
           meal_plan        = EXCLUDED.meal_plan,
           duration_nights  = EXCLUDED.duration_nights,
           base_price       = EXCLUDED.base_price,
           discount_percent = EXCLUDED.discount_percent,
           is_hot           = EXCLUDED.is_hot;

    INSERT INTO dwh.dim_manager (manager_id, full_name, department, commission_rate)
    SELECT manager_id, full_name, department, commission_rate
      FROM oltp.managers
    ON CONFLICT (manager_id) DO UPDATE
       SET full_name       = EXCLUDED.full_name,
           department      = EXCLUDED.department,
           commission_rate = EXCLUDED.commission_rate;

    INSERT INTO dwh.dim_client (client_id, full_name, email, age_group)
    SELECT
        client_id,
        first_name || ' ' || last_name,
        email,
        CASE
            WHEN birth_date IS NULL THEN 'Невідомо'
            WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, birth_date)) < 25 THEN '18-24'
            WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, birth_date)) < 35 THEN '25-34'
            WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, birth_date)) < 45 THEN '35-44'
            WHEN EXTRACT(YEAR FROM AGE(CURRENT_DATE, birth_date)) < 55 THEN '45-54'
            ELSE '55+'
        END
      FROM oltp.clients
    ON CONFLICT (client_id) DO UPDATE
       SET full_name = EXCLUDED.full_name,
           email     = EXCLUDED.email,
           age_group = EXCLUDED.age_group;

    -- 2. Перезавантаження таблиці фактів продажів
    TRUNCATE TABLE dwh.fact_sales RESTART IDENTITY;

    WITH paid_by_booking AS (
        SELECT booking_id, COALESCE(SUM(amount), 0) AS paid_sum
          FROM oltp.payments
         WHERE status = 'completed'
         GROUP BY booking_id
    )
    INSERT INTO dwh.fact_sales (
        booking_id, date_key, country_key, tour_key, manager_key, client_key,
        tourists_count, gross_amount, paid_amount, manager_commission,
        booking_status, payment_method, is_paid, is_cancelled
    )
    SELECT
        b.booking_id,
        TO_CHAR(b.booking_date, 'YYYYMMDD')::INT,
        dc.country_key,
        dt.tour_key,
        dm.manager_key,
        dcl.client_key,
        b.tourists_count,
        b.total_amount,
        COALESCE(p.paid_sum, 0),
        ROUND(COALESCE(p.paid_sum, 0) * COALESCE(dm.commission_rate, 0) / 100.0, 2),
        b.status,
        b.payment_method,
        (b.status IN ('paid', 'completed') AND COALESCE(p.paid_sum, 0) > 0),
        (b.status = 'cancelled')
    FROM oltp.bookings b
    JOIN oltp.tours t        ON b.tour_id = t.tour_id
    JOIN dwh.dim_country dc  ON t.country_id = dc.country_id
    JOIN dwh.dim_tour dt     ON b.tour_id = dt.tour_id
    JOIN dwh.dim_client dcl  ON b.client_id = dcl.client_id
    LEFT JOIN dwh.dim_manager dm   ON b.manager_id = dm.manager_id
    LEFT JOIN paid_by_booking p    ON b.booking_id = p.booking_id;

    -- 3. Оновлення матеріалізованих представлень
    REFRESH MATERIALIZED VIEW dwh.mv_monthly_sales_dynamics;
    REFRESH MATERIALIZED VIEW dwh.mv_top_destinations_profitability;
    REFRESH MATERIALIZED VIEW dwh.mv_manager_performance;

    -- 4. Актуалізація таблиці метаданих
    INSERT INTO dwh.metadata_catalog (
        schema_name, object_name, object_type, source_system, granularity,
        business_desc, refresh_strategy, last_refreshed_at, row_count
    ) VALUES
        ('dwh', 'fact_sales', 'FACT_TABLE', 'oltp.bookings + oltp.payments', '1 рядок = 1 бронювання туру',
         'Центральна таблиця фактів продажів туристичної агенції', 'Full Refresh via ETL', CURRENT_TIMESTAMP,
         (SELECT COUNT(*) FROM dwh.fact_sales)),
        ('dwh', 'dim_date', 'DIM_TABLE', 'Calendar Generator', '1 рядок = 1 календарний день',
         'Календарний вимір для аналізу сезонності', 'Static 2024-2027', CURRENT_TIMESTAMP,
         (SELECT COUNT(*) FROM dwh.dim_date)),
        ('dwh', 'dim_country', 'DIM_TABLE', 'oltp.countries', '1 рядок = 1 країна',
         'Географічний вимір туристичних напрямків', 'Upsert via ETL', CURRENT_TIMESTAMP,
         (SELECT COUNT(*) FROM dwh.dim_country)),
        ('dwh', 'dim_tour', 'DIM_TABLE', 'oltp.tours', '1 рядок = 1 тур',
         'Вимір туристичних пакетів та категорій відпочинку', 'Upsert via ETL', CURRENT_TIMESTAMP,
         (SELECT COUNT(*) FROM dwh.dim_tour)),
        ('dwh', 'dim_manager', 'DIM_TABLE', 'oltp.managers', '1 рядок = 1 менеджер',
         'Вимір персоналу відділу продажів', 'Upsert via ETL', CURRENT_TIMESTAMP,
         (SELECT COUNT(*) FROM dwh.dim_manager)),
        ('dwh', 'dim_client', 'DIM_TABLE', 'oltp.clients', '1 рядок = 1 клієнт',
         'Вимір клієнтської бази з віковою сегментацією', 'Upsert via ETL', CURRENT_TIMESTAMP,
         (SELECT COUNT(*) FROM dwh.dim_client)),
        ('dwh', 'mv_monthly_sales_dynamics', 'MATERIALIZED_VIEW', 'dwh.fact_sales + dwh.dim_date', '1 рядок = 1 місяць',
         'Помісячна динаміка продажів, YTD та MoM-ріст', 'REFRESH MATERIALIZED VIEW', CURRENT_TIMESTAMP,
         (SELECT COUNT(*) FROM dwh.mv_monthly_sales_dynamics)),
        ('dwh', 'mv_top_destinations_profitability', 'MATERIALIZED_VIEW', 'dwh.fact_sales + dwh.dim_country', '1 рядок = 1 країна',
         'Рейтинг напрямків за виручкою та часткою ринку', 'REFRESH MATERIALIZED VIEW', CURRENT_TIMESTAMP,
         (SELECT COUNT(*) FROM dwh.mv_top_destinations_profitability)),
        ('dwh', 'mv_manager_performance', 'MATERIALIZED_VIEW', 'dwh.fact_sales + dwh.dim_manager', '1 рядок = 1 менеджер',
         'Рейтинг ефективності менеджерів та конверсії', 'REFRESH MATERIALIZED VIEW', CURRENT_TIMESTAMP,
         (SELECT COUNT(*) FROM dwh.mv_manager_performance))
    ON CONFLICT (schema_name, object_name) DO UPDATE
       SET last_refreshed_at = EXCLUDED.last_refreshed_at,
           row_count         = EXCLUDED.row_count;
END;
$$;