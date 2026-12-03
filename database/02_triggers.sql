-- ============================================================================
-- Файл: database/02_triggers.sql
-- Опис: Тригери автоматизації бізнес-логіки та збережена процедура оплати
-- ============================================================================

-- ----------------------------------------------------------------------------
-- ТРИГЕР 1: Автоматична фіксація актуальної ціни та перерахунок суми замовлення
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION oltp.fn_booking_calculate_total()
RETURNS TRIGGER AS $$
DECLARE
    v_base_price NUMERIC(12,2);
    v_discount   SMALLINT;
BEGIN
    IF NEW.unit_price_snapshot IS NULL THEN
        SELECT base_price, discount_percent
          INTO v_base_price, v_discount
          FROM oltp.tours
         WHERE tour_id = NEW.tour_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Тур із ID=% не знайдено', NEW.tour_id;
        END IF;

        -- Розрахунок ціни за одного туриста з урахуванням активної знижки
        NEW.unit_price_snapshot := ROUND(v_base_price * (1 - v_discount / 100.0), 2);
    END IF;

    NEW.total_amount := ROUND(NEW.unit_price_snapshot * NEW.tourists_count, 2);
    NEW.updated_at   := CURRENT_TIMESTAMP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_booking_calculate_total ON oltp.bookings;
CREATE TRIGGER trg_booking_calculate_total
BEFORE INSERT OR UPDATE OF tour_id, tourists_count, unit_price_snapshot, status
ON oltp.bookings
FOR EACH ROW
EXECUTE FUNCTION oltp.fn_booking_calculate_total();


-- ----------------------------------------------------------------------------
-- ТРИГЕР 2: Контроль квоти вільних місць у турі (захист від овербукінгу)
-- Активні статуси ('pending', 'confirmed', 'paid') резервують місця.
-- При скасуванні або завершенні туру ('cancelled', 'completed') квота повертається.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION oltp.fn_booking_quota_control()
RETURNS TRIGGER AS $$
DECLARE
    v_available  INT;
    v_total      INT;
    v_old_active BOOLEAN;
    v_new_active BOOLEAN;
    v_delta      INT;
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.status IN ('pending', 'confirmed', 'paid') THEN
            SELECT available_seats INTO v_available
              FROM oltp.tours
             WHERE tour_id = NEW.tour_id
             FOR UPDATE;

            IF v_available < NEW.tourists_count THEN
                RAISE EXCEPTION 'Недостатньо вільних місць у турі ID=%. Доступно: %, запитано: %',
                    NEW.tour_id, v_available, NEW.tourists_count;
            END IF;

            UPDATE oltp.tours
               SET available_seats = available_seats - NEW.tourists_count
             WHERE tour_id = NEW.tour_id;
        END IF;
        RETURN NEW;

    ELSIF TG_OP = 'UPDATE' THEN
        v_old_active := OLD.status IN ('pending', 'confirmed', 'paid');
        v_new_active := NEW.status IN ('pending', 'confirmed', 'paid');

        -- Перехід з активного статусу в скасований/завершений -> повертаємо місця
        IF v_old_active AND NOT v_new_active THEN
            UPDATE oltp.tours
               SET available_seats = LEAST(total_seats, available_seats + OLD.tourists_count)
             WHERE tour_id = OLD.tour_id;

        -- Перехід із неактивного статусу в активний -> резервуємо місця
        ELSIF NOT v_old_active AND v_new_active THEN
            SELECT available_seats INTO v_available
              FROM oltp.tours
             WHERE tour_id = NEW.tour_id
             FOR UPDATE;

            IF v_available < NEW.tourists_count THEN
                RAISE EXCEPTION 'Неможливо активувати бронювання: доступно % місць', v_available;
            END IF;

            UPDATE oltp.tours
               SET available_seats = available_seats - NEW.tourists_count
             WHERE tour_id = NEW.tour_id;

        -- Зміна кількості туристів в межах активного бронювання
        ELSIF v_old_active AND v_new_active AND NEW.tourists_count <> OLD.tourists_count THEN
            v_delta := NEW.tourists_count - OLD.tourists_count;
            SELECT available_seats, total_seats INTO v_available, v_total
              FROM oltp.tours
             WHERE tour_id = NEW.tour_id
             FOR UPDATE;

            IF v_delta > 0 AND v_available < v_delta THEN
                RAISE EXCEPTION 'Недостатньо додаткових місць у турі ID=%', NEW.tour_id;
            END IF;

            UPDATE oltp.tours
               SET available_seats = LEAST(v_total, available_seats - v_delta)
             WHERE tour_id = NEW.tour_id;
        END IF;
        RETURN NEW;

    ELSIF TG_OP = 'DELETE' THEN
        IF OLD.status IN ('pending', 'confirmed', 'paid') THEN
            UPDATE oltp.tours
               SET available_seats = LEAST(total_seats, available_seats + OLD.tourists_count)
             WHERE tour_id = OLD.tour_id;
        END IF;
        RETURN OLD;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_booking_quota_control ON oltp.bookings;
CREATE TRIGGER trg_booking_quota_control
BEFORE INSERT OR UPDATE OF status, tourists_count OR DELETE
ON oltp.bookings
FOR EACH ROW
EXECUTE FUNCTION oltp.fn_booking_quota_control();


-- ----------------------------------------------------------------------------
-- ТРИГЕР 3: Аудит змін статусів бронювань та цінової політики турів
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION oltp.fn_audit_booking_status()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IS DISTINCT FROM NEW.status OR OLD.total_amount IS DISTINCT FROM NEW.total_amount THEN
        INSERT INTO oltp.audit_log (table_name, record_id, action_type, old_value, new_value)
        VALUES (
            'oltp.bookings',
            NEW.booking_id,
            'STATUS_OR_AMOUNT_CHANGE',
            jsonb_build_object('status', OLD.status, 'total_amount', OLD.total_amount),
            jsonb_build_object('status', NEW.status, 'total_amount', NEW.total_amount)
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_booking_status ON oltp.bookings;
CREATE TRIGGER trg_audit_booking_status
AFTER UPDATE ON oltp.bookings
FOR EACH ROW
EXECUTE FUNCTION oltp.fn_audit_booking_status();

CREATE OR REPLACE FUNCTION oltp.fn_audit_tour_price()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.base_price IS DISTINCT FROM NEW.base_price
       OR OLD.discount_percent IS DISTINCT FROM NEW.discount_percent THEN
        INSERT INTO oltp.audit_log (table_name, record_id, action_type, old_value, new_value)
        VALUES (
            'oltp.tours',
            NEW.tour_id,
            'PRICE_CHANGE',
            jsonb_build_object('base_price', OLD.base_price, 'discount_percent', OLD.discount_percent),
            jsonb_build_object('base_price', NEW.base_price, 'discount_percent', NEW.discount_percent)
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_tour_price ON oltp.tours;
CREATE TRIGGER trg_audit_tour_price
AFTER UPDATE ON oltp.tours
FOR EACH ROW
EXECUTE FUNCTION oltp.fn_audit_tour_price();


-- ----------------------------------------------------------------------------
-- ЗБЕРЕЖЕНА ПРОЦЕДУРА: Реєстрація оплати та автоматичне підтвердження бронювання
-- ----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE oltp.sp_register_payment(
    p_booking_id     INT,
    p_amount         NUMERIC(12,2),
    p_payment_method VARCHAR(40),
    p_tx_ref         VARCHAR(64)
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_total_due  NUMERIC(12,2);
    v_total_paid NUMERIC(12,2);
BEGIN
    SELECT total_amount INTO v_total_due
      FROM oltp.bookings
     WHERE booking_id = p_booking_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Бронювання ID=% не знайдено', p_booking_id;
    END IF;

    INSERT INTO oltp.payments (booking_id, amount, payment_method, transaction_ref, status)
    VALUES (p_booking_id, p_amount, p_payment_method, p_tx_ref, 'completed');

    SELECT COALESCE(SUM(amount), 0) INTO v_total_paid
      FROM oltp.payments
     WHERE booking_id = p_booking_id AND status = 'completed';

    IF v_total_paid >= v_total_due THEN
        UPDATE oltp.bookings
           SET status = 'paid'
         WHERE booking_id = p_booking_id AND status IN ('pending', 'confirmed');
    END IF;
END;
$$;