-- ============================================================================
-- Файл: database/01_oltp_schema.sql
-- Опис: Операційна схема даних туристичної агенції TRAVEL GO (OLTP, 3НФ)
-- СКБД: PostgreSQL 15+
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS oltp;

-- Очищення при повторному розгортанні
DROP TABLE IF EXISTS oltp.audit_log CASCADE;
DROP TABLE IF EXISTS oltp.reviews CASCADE;
DROP TABLE IF EXISTS oltp.payments CASCADE;
DROP TABLE IF EXISTS oltp.bookings CASCADE;
DROP TABLE IF EXISTS oltp.tours CASCADE;
DROP TABLE IF EXISTS oltp.clients CASCADE;
DROP TABLE IF EXISTS oltp.managers CASCADE;
DROP TABLE IF EXISTS oltp.countries CASCADE;

-- 1. Довідник країн та напрямків
CREATE TABLE oltp.countries (
    country_id    SERIAL PRIMARY KEY,
    name          VARCHAR(100) NOT NULL UNIQUE,
    iso_code      CHAR(2)      NOT NULL UNIQUE,
    region        VARCHAR(60)  NOT NULL,
    visa_required BOOLEAN      NOT NULL DEFAULT FALSE,
    currency_code CHAR(3)      NOT NULL DEFAULT 'EUR',
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Менеджери туристичної агенції
CREATE TABLE oltp.managers (
    manager_id      SERIAL PRIMARY KEY,
    full_name       VARCHAR(120)  NOT NULL,
    email           VARCHAR(120)  NOT NULL UNIQUE,
    phone           VARCHAR(25)   NOT NULL,
    department      VARCHAR(80)   NOT NULL,
    commission_rate NUMERIC(4, 2) NOT NULL DEFAULT 5.00
                    CHECK (commission_rate >= 0 AND commission_rate <= 30),
    hire_date       DATE          NOT NULL DEFAULT CURRENT_DATE,
    is_active       BOOLEAN       NOT NULL DEFAULT TRUE
);

-- 3. Клієнти агенції
CREATE TABLE oltp.clients (
    client_id           SERIAL PRIMARY KEY,
    first_name          VARCHAR(60)  NOT NULL,
    last_name           VARCHAR(60)  NOT NULL,
    email               VARCHAR(120) NOT NULL UNIQUE,
    phone               VARCHAR(25)  NOT NULL,
    passport_latin_name VARCHAR(120),
    passport_number     VARCHAR(20),
    birth_date          DATE CHECK (birth_date IS NULL OR birth_date < CURRENT_DATE),
    created_at          TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Тури (каталог пропозицій відповідно до фільтрів макета TRAVEL GO)
CREATE TABLE oltp.tours (
    tour_id          SERIAL PRIMARY KEY,
    country_id       INT           NOT NULL REFERENCES oltp.countries(country_id) ON DELETE RESTRICT,
    title            VARCHAR(150)  NOT NULL,
    city             VARCHAR(100)  NOT NULL,
    hotel_name       VARCHAR(150)  NOT NULL,
    tour_type        VARCHAR(40)   NOT NULL
                     CHECK (tour_type IN ('Екскурсійний', 'Пляжний', 'Сімейний', 'Пригодницький')),
    category         VARCHAR(40)   NOT NULL
                     CHECK (category IN ('Пляжні', 'Гірські', 'Екскурсії', 'Екопохід', 'Круїзи', 'Євротур', 'Йога-тур')),
    meal_plan        VARCHAR(60)   NOT NULL,
    departure_city   VARCHAR(80)   NOT NULL DEFAULT 'Варшава',
    start_date       DATE          NOT NULL,
    end_date         DATE          NOT NULL,
    duration_nights  INT           GENERATED ALWAYS AS (end_date - start_date) STORED,
    base_price       NUMERIC(12,2) NOT NULL CHECK (base_price > 0),
    discount_percent SMALLINT      NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 70),
    total_seats      INT           NOT NULL CHECK (total_seats > 0),
    available_seats  INT           NOT NULL CHECK (available_seats >= 0),
    all_inclusive    BOOLEAN       NOT NULL DEFAULT FALSE,
    has_spa          BOOLEAN       NOT NULL DEFAULT FALSE,
    has_transfer     BOOLEAN       NOT NULL DEFAULT TRUE,
    has_aquapark     BOOLEAN       NOT NULL DEFAULT FALSE,
    is_hot           BOOLEAN       NOT NULL DEFAULT FALSE,
    image_url        TEXT          NOT NULL,
    description      TEXT          NOT NULL,
    is_active        BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_tours_dates CHECK (end_date > start_date),
    CONSTRAINT chk_tours_seats CHECK (available_seats <= total_seats)
);

-- 5. Бронювання турів
CREATE TABLE oltp.bookings (
    booking_id          SERIAL PRIMARY KEY,
    tour_id             INT           NOT NULL REFERENCES oltp.tours(tour_id) ON DELETE RESTRICT,
    client_id           INT           NOT NULL REFERENCES oltp.clients(client_id) ON DELETE RESTRICT,
    manager_id          INT           REFERENCES oltp.managers(manager_id) ON DELETE SET NULL,
    booking_date        TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    tourists_count      SMALLINT      NOT NULL DEFAULT 2 CHECK (tourists_count BETWEEN 1 AND 20),
    unit_price_snapshot NUMERIC(12,2) NOT NULL CHECK (unit_price_snapshot > 0),
    total_amount        NUMERIC(12,2) NOT NULL CHECK (total_amount > 0),
    payment_method      VARCHAR(40)   NOT NULL DEFAULT 'card_online'
                        CHECK (payment_method IN ('card_online', 'office_cash', 'bank_transfer')),
    status              VARCHAR(20)   NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending', 'confirmed', 'paid', 'cancelled', 'completed')),
    notes               TEXT,
    updated_at          TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 6. Оплати за бронюваннями
CREATE TABLE oltp.payments (
    payment_id      SERIAL PRIMARY KEY,
    booking_id      INT           NOT NULL REFERENCES oltp.bookings(booking_id) ON DELETE CASCADE,
    payment_date    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    amount          NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    payment_method  VARCHAR(40)   NOT NULL
                    CHECK (payment_method IN ('card_online', 'office_cash', 'bank_transfer')),
    transaction_ref VARCHAR(64)   NOT NULL UNIQUE,
    status          VARCHAR(20)   NOT NULL DEFAULT 'completed'
                    CHECK (status IN ('pending', 'completed', 'failed', 'refunded'))
);

-- 7. Відгуки клієнтів про тури
CREATE TABLE oltp.reviews (
    review_id    SERIAL PRIMARY KEY,
    tour_id      INT       NOT NULL REFERENCES oltp.tours(tour_id) ON DELETE CASCADE,
    client_id    INT       NOT NULL REFERENCES oltp.clients(client_id) ON DELETE CASCADE,
    rating       SMALLINT  NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment      TEXT      NOT NULL,
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    is_published BOOLEAN   NOT NULL DEFAULT TRUE
);

-- 8. Службова таблиця аудиту (логування змін статусів і цін тригерами)
CREATE TABLE oltp.audit_log (
    log_id      BIGSERIAL PRIMARY KEY,
    table_name  VARCHAR(60) NOT NULL,
    record_id   INT         NOT NULL,
    action_type VARCHAR(30) NOT NULL,
    old_value   JSONB,
    new_value   JSONB,
    changed_by  VARCHAR(80) NOT NULL DEFAULT CURRENT_USER,
    changed_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Індекси для прискорення пошуку, фільтрації каталогу та ETL-вибірок
CREATE INDEX idx_tours_country        ON oltp.tours(country_id);
CREATE INDEX idx_tours_category_type  ON oltp.tours(category, tour_type);
CREATE INDEX idx_tours_hot_active     ON oltp.tours(is_hot, is_active);
CREATE INDEX idx_tours_price          ON oltp.tours(base_price);

CREATE INDEX idx_bookings_tour        ON oltp.bookings(tour_id);
CREATE INDEX idx_bookings_client      ON oltp.bookings(client_id);
CREATE INDEX idx_bookings_manager     ON oltp.bookings(manager_id);
CREATE INDEX idx_bookings_date_status ON oltp.bookings(booking_date, status);

CREATE INDEX idx_payments_booking     ON oltp.payments(booking_id);
CREATE INDEX idx_payments_status_date ON oltp.payments(status, payment_date);

CREATE INDEX idx_reviews_tour         ON oltp.reviews(tour_id);
CREATE INDEX idx_audit_table_record   ON oltp.audit_log(table_name, record_id);