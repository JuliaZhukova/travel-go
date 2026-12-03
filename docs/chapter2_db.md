# Розділ 2. Проєктування бази даних та сховища великих даних

## 2.1 Архітектурна концепція (OLTP + DWH)

Для поєднання високої швидкодії операційної роботи туристичної агенції **TRAVEL GO** з ефективним багатовимірним аналізом продажів застосовано дворівневу архітектуру в межах СКБД **PostgreSQL**:
1. **Операційний шар (`oltp`)** — реляційна база даних, нормалізована до **третьої нормальної форми (3НФ)**, що містить 7 основних сутностей (`countries`, `managers`, `clients`, `tours`, `bookings`, `payments`, `reviews`) та службову таблицю аудиту (`audit_log`).
2. **Аналітичний шар (`dwh`)** — сховище даних, побудоване за багатовимірною схемою **«Зірка»** (центральна таблиця фактів `fact_sales` та 5 таблиць вимірів: `dim_date`, `dim_country`, `dim_tour`, `dim_manager`, `dim_client`), доповнене обов'язковою **таблицею метаданих** (`metadata_catalog`) і **матеріалізованими представленнями** (`MATERIALIZED VIEW`) для миттєвого формування BI-звітів.

## 2.2 ER-діаграма операційної БД (схема `oltp`, Mermaid)

```mermaid
erDiagram
    COUNTRIES ||--o{ TOURS : "містить"
    TOURS ||--o{ BOOKINGS : "бронюється в"
    CLIENTS ||--o{ BOOKINGS : "оформлює"
    MANAGERS ||--o{ BOOKINGS : "супроводжує"
    BOOKINGS ||--o{ PAYMENTS : "оплачується через"
    TOURS ||--o{ REVIEWS : "отримує"
    CLIENTS ||--o{ REVIEWS : "залишає"

    COUNTRIES {
        int country_id PK
        varchar name UK
        char iso_code UK
        varchar region
        boolean visa_required
        char currency_code
    }
    MANAGERS {
        int manager_id PK
        varchar full_name
        varchar email UK
        varchar phone
        varchar department
        numeric commission_rate
        date hire_date
        boolean is_active
    }
    CLIENTS {
        int client_id PK
        varchar first_name
        varchar last_name
        varchar email UK
        varchar phone
        varchar passport_latin_name
        varchar passport_number
        date birth_date
    }
    TOURS {
        int tour_id PK
        int country_id FK
        varchar title
        varchar city
        varchar hotel_name
        varchar tour_type
        varchar category
        date start_date
        date end_date
        numeric base_price
        smallint discount_percent
        int total_seats
        int available_seats
        boolean is_hot
    }
    BOOKINGS {
        int booking_id PK
        int tour_id FK
        int client_id FK
        int manager_id FK
        timestamp booking_date
        smallint tourists_count
        numeric unit_price_snapshot
        numeric total_amount
        varchar payment_method
        varchar status
    }
    PAYMENTS {
        int payment_id PK
        int booking_id FK
        timestamp payment_date
        numeric amount
        varchar payment_method
        varchar transaction_ref UK
        varchar status
    }
    REVIEWS {
        int review_id PK
        int tour_id FK
        int client_id FK
        smallint rating
        text comment
        timestamp created_at
    }