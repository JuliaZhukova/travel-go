"""
Скрипт наповнення бази даних TRAVEL GO реалістичними даними:
- 12 країн, 8 менеджерів, 24 тури (включаючи тури з макета Figma)
- 1 200 клієнтів, 5 000 бронювань за 24 місяці з урахуванням сезонності
- Оплати та 250+ відгуків
- Автоматичний запуск ETL-процедури dwh.sp_refresh_dwh()
"""

import os
import random
import uuid
from datetime import date, datetime, timedelta
from decimal import Decimal
import psycopg2
from psycopg2.extras import execute_values

random.seed(42)

DB_CONFIG = {
    "host": os.getenv("PGHOST", "localhost"),
    "port": int(os.getenv("PGPORT", "5432")),
    "dbname": os.getenv("PGDATABASE", "travel_go"),
    "user": os.getenv("PGUSER", "postgres"),
    "password": os.getenv("PGPASSWORD", "postgres"),
}

COUNTRIES = [
    ("Туреччина", "TR", "Близький Схід", False, "TRY"),
    ("Японія", "JP", "Східна Азія", True, "JPY"),
    ("Норвегія", "NO", "Північна Європа", False, "NOK"),
    ("Перу", "PE", "Південна Америка", False, "PEN"),
    ("Єгипет", "EG", "Північна Африка", True, "EGP"),
    ("Домінікана", "DO", "Кариби", False, "DOP"),
    ("Танзанія", "TZ", "Східна Африка", True, "TZS"),
    ("Іспанія", "ES", "Західна Європа", False, "EUR"),
    ("Італія", "IT", "Південна Європа", False, "EUR"),
    ("Греція", "GR", "Південна Європа", False, "EUR"),
    ("Швейцарія", "CH", "Центральна Європа", False, "CHF"),
    ("Ісландія", "IS", "Північна Європа", False, "ISK"),
]

MANAGERS = [
    ("Ірина Коваленко", "i.kovalenko@travelgo.com", "+380671112233", "Преміум напрямки", 7.5, "2023-02-15"),
    ("Андрій Мельник", "a.melnyk@travelgo.com", "+380672223344", "Європа та екскурсії", 6.0, "2023-05-10"),
    ("Олена Савченко", "o.savchenko@travelgo.com", "+380673334455", "Пляжний відпочинок", 5.5, "2023-08-01"),
    ("Максим Бондар", "m.bondar@travelgo.com", "+380674445566", "Екзотика та острови", 7.0, "2024-01-12"),
    ("Наталія Ткаченко", "n.tkachenko@travelgo.com", "+380675556677", "Гарячі тури", 5.0, "2024-03-20"),
    ("Дмитро Шевчук", "d.shevchuk@travelgo.com", "+380676667788", "Активний туризм", 6.5, "2024-06-05"),
    ("Софія Романюк", "s.romaniuk@travelgo.com", "+380677778899", "Сімейні тури", 5.5, "2024-09-14"),
    ("Віктор Поліщук", "v.polishchuk@travelgo.com", "+380678889900", "Корпоративні клієнти", 6.0, "2025-01-10"),
]

# 24 тури (перші позиції — 1-в-1 із макета TRAVEL GO)
TOURS = [
    ("Туреччина", "Sultan Cave Suites", "Каппадокія", "Sultan Cave Suites 5*", "Екскурсійний", "Екскурсії",
     "Сніданки", "Варшава", "2026-12-10", "2026-12-14", 45500, 20, 40, False, True, True, False, True,
     "https://images.unsplash.com/photo-1641128324972-af3212f0f6bd?auto=format&fit=crop&w=900&q=80",
     "Унікальний бутик-готель, вирізьблений прямо у скелях знаменитої Каппадокії. З його терас відкривається панорамний вид на долину та ранкові польоти повітряних куль."),
    ("Японія", "Traditional Ryokan", "Кіото", "Hoshinoya Kyoto Ryokan", "Екскурсійний", "Йога-тур",
     "Сніданки", "Варшава", "2026-12-18", "2026-12-23", 78500, 0, 30, False, True, True, False, False,
     "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=900&q=80",
     "Автентичний японський рьокан у серці стародавнього Кіото з термальними джерелами онсен, чайною церемонією та прогулянками бамбуковим лісом."),
    ("Норвегія", "Arctic Fjord Camp", "Лофотенські острови", "Arctic Fjord Camp", "Пригодницький", "Гірські",
     "Сніданки та вечері", "Варшава", "2027-01-10", "2027-01-17", 98500, 15, 28, False, False, True, False, True,
     "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=900&q=80",
     "Незабутня подорож норвезькими фіордами з панорамними будиночками, полюванням на північне сяйво та морськими прогулянками."),
    ("Перу", "Inca Trail Adventure", "Куско", "Sacred Valley Lodge", "Пригодницький", "Екопохід",
     "Сніданки", "Варшава", "2027-02-05", "2027-02-13", 108500, 0, 24, False, False, True, False, False,
     "https://images.unsplash.com/photo-1526392060635-9d6019884377?auto=format&fit=crop&w=900&q=80",
     "Авторський екопохід легендарною стежкою інків до Мачу-Пікчу у супроводі досвідчених гідів."),
    ("Єгипет", "Шарм-ель-Шейх, Єгипет", "Шарм-ель-Шейх", "Rixos Premium Seagate", "Пляжний", "Пляжні",
     "Все включено", "Кишинів", "2026-12-03", "2026-12-10", 29500, 34, 60, True, True, True, True, True,
     "https://images.unsplash.com/photo-1539768942893-daf53e448371?auto=format&fit=crop&w=900&q=80",
     "Виліт завтра! 7 ночей у готелі 5* з власним кораловим рифом, аквапарком та концепцією Ultra All Inclusive."),
    ("Домінікана", "Пунта-Кана, Домінікана", "Пунта-Кана", "Secrets Cap Cana Resort", "Пляжний", "Пляжні",
     "Все включено", "Варшава", "2026-12-08", "2026-12-18", 94000, 20, 45, True, True, True, True, True,
     "https://images.unsplash.com/photo-1580541631950-7282082b53ce?auto=format&fit=crop&w=900&q=80",
     "Білосніжні пляжі Карибського моря, 10 ночей у преміальному готелі на першій лінії з повним пансіоном."),
    ("Танзанія", "Занзібар, Танзанія", "Нунгві", "Zuri Zanzibar Resort", "Пляжний", "Пляжні",
     "Сніданки та вечері", "Варшава", "2026-12-12", "2026-12-21", 72500, 20, 36, False, True, True, False, True,
     "https://images.unsplash.com/photo-1586861635167-e5223aadc9fe?auto=format&fit=crop&w=900&q=80",
     "Екзотичний відпочинок на бірюзовому узбережжі Індійського океану, сафарі-екскурсії та спа-ритуали."),
    ("Іспанія", "Тенеріфе, Іспанія", "Коста-Адехе", "Bahia del Duque", "Сімейний", "Пляжні",
     "Сніданки та вечері", "Краків", "2026-12-15", "2026-12-22", 49900, 20, 50, False, True, True, True, True,
     "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
     "Острів вічної весни: вулканічні пейзажі Тейде, теплі води Атлантики та ідеальна інфраструктура для родин."),
    ("Італія", "Амальфітанське узбережжя", "Позітано", "Le Sirenuse Boutique", "Екскурсійний", "Євротур",
     "Сніданки", "Краків", "2027-01-15", "2027-01-21", 56000, 10, 35, False, True, True, False, False,
     "https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=900&q=80",
     "Романтична подорож лимонними терасами Амальфі, дегустації вин та морська прогулянка на острів Капрі."),
    ("Греція", "Санторіні Sunset Retreat", "Ія", "Canaves Oia Suites", "Пляжний", "Пляжні",
     "Сніданки", "Варшава", "2027-02-10", "2027-02-17", 52000, 12, 42, False, True, True, False, False,
     "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=900&q=80",
     "Білосніжні вілли з інфініті-басейнами та найкращими заходами сонця над Егейським морем."),
    ("Швейцарія", "Альпійський експрес", "Церматт", "Matterhorn Alpine Chalet", "Сімейний", "Гірські",
     "Сніданки та вечері", "Варшава", "2027-01-05", "2027-01-11", 84000, 5, 32, False, True, True, False, False,
     "https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=900&q=80",
     "Панорамний потяг Glacier Express, гірськолижні траси біля підніжжя Маттергорна та швейцарське СПА."),
    ("Ісландія", "Кільце льодовиків", "Рейк'явік", "Blue Lagoon Retreat", "Пригодницький", "Екопохід",
     "Сніданки", "Варшава", "2027-02-01", "2027-02-08", 92000, 10, 26, False, True, True, False, False,
     "https://images.unsplash.com/photo-1504829857797-ddff29c27927?auto=format&fit=crop&w=900&q=80",
     "Гейзери, водоспади, чорні вулканічні пляжі та купання в геотермальній Блакитній лагуні."),
    ("Туреччина", "Анталія Family Resort", "Белек", "Regnum Carya Golf & Spa", "Сімейний", "Пляжні",
     "Все включено", "Кишинів", "2026-12-20", "2026-12-27", 41000, 15, 70, True, True, True, True, True,
     "https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?auto=format&fit=crop&w=900&q=80",
     "Сімейний курорт преміум-класу з підігріваними басейнами, аквапарком та дитячим клубом."),
    ("Італія", "Класична Італія: Рим — Флоренція", "Рим", "Hotel Artemide Roma", "Екскурсійний", "Євротур",
     "Сніданки", "Львів", "2026-12-14", "2026-12-20", 34500, 10, 48, False, False, True, False, False,
     "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=900&q=80",
     "Насичений євротур крізь античний Рим, галереї Флоренції та канали Венеції."),
    ("Іспанія", "Барселона та Коста-Брава", "Барселона", "W Barcelona Hotel", "Екскурсійний", "Євротур",
     "Сніданки", "Краків", "2027-01-20", "2027-01-26", 46800, 0, 44, False, True, True, False, False,
     "https://images.unsplash.com/photo-1583422409516-2895a77efded?auto=format&fit=crop&w=900&q=80",
     "Архітектура Гауді, гастрономічні ринки Каталонії та відпочинок на березі Середземного моря."),
    ("Греція", "Середземноморський круїз", "Афіни", "Aegean Pearl Cruise Liner", "Сімейний", "Круїзи",
     "Все включено", "Варшава", "2027-03-01", "2027-03-09", 68000, 10, 55, True, True, True, True, False,
     "https://images.unsplash.com/photo-1548574505-5e239809ee19?auto=format&fit=crop&w=900&q=80",
     "8-денний морський круїз грецькими островами: Міконос, Крит, Родос та Санторіні на сучасному лайнері."),
    ("Норвегія", "Круїз норвезькими фіордами", "Берген", "Nordic Star Cruiser", "Сімейний", "Круїзи",
     "Все включено", "Варшава", "2027-03-10", "2027-03-17", 89000, 8, 40, True, True, True, False, False,
     "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=900&q=80",
     "Комфортний круїз мальовничими затоками Гейрангер та Неройфіорд із зупинками у прибережних містечках."),
    ("Японія", "Токіо + Фудзі: мегаполіс і природа", "Токіо", "Park Hotel Tokyo", "Екскурсійний", "Екскурсії",
     "Сніданки", "Варшава", "2027-02-18", "2027-02-26", 86500, 5, 30, False, False, True, False, False,
     "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=900&q=80",
     "Футуристичний Токіо, швидкісні поїзди сінкансен та краєвиди на священну гору Фудзі."),
    ("Єгипет", "Хургада Aqua Fun", "Хургада", "Titanic Royal Aqua", "Сімейний", "Пляжні",
     "Все включено", "Кишинів", "2026-12-06", "2026-12-13", 26800, 25, 65, True, False, True, True, True,
     "https://images.unsplash.com/photo-1572252009286-268acec5ca0a?auto=format&fit=crop&w=900&q=80",
     "Ідеальний вибір для сімей із дітьми: піщаний захід у море, величезний аквапарк та анімація."),
    ("Швейцарія", "Йога-ретрит у швейцарських горах", "Інтерлакен", "Victoria Jungfrau Spa", "Пригодницький", "Йога-тур",
     "Сніданки та вечері", "Краків", "2027-01-25", "2027-01-31", 74000, 10, 25, False, True, True, False, False,
     "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=900&q=80",
     "Перезавантаження в Альпах: щоденні практики йоги з видом на засніжені вершини, детокс-меню та термальні басейни."),
    ("Танзанія", "Сафарі Серенгеті + Занзібар", "Аруша", "Serengeti Migration Camp", "Пригодницький", "Екопохід",
     "Все включено", "Варшава", "2027-02-14", "2027-02-24", 119000, 5, 22, True, False, True, False, False,
     "https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=900&q=80",
     "Поєднання джип-сафарі національними парками Танзанії з релаксом на білосніжних пляжах Занзібару."),
    ("Італія", "Доломітові Альпи: трекінг і СПА", "Кортіна-д'Ампеццо", "Cristallo Luxury Resort", "Пригодницький", "Гірські",
     "Сніданки та вечері", "Львів", "2027-01-12", "2027-01-18", 62500, 10, 34, False, True, True, False, False,
     "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80",
     "Гірські маршрути Доломітів, італійська кухня та вечірній релакс у панорамних саунах."),
    ("Іспанія", "Йога та серфінг на Майорці", "Пальма-де-Майорка", "Finca Serena Mallorca", "Пригодницький", "Йога-тур",
     "Сніданки", "Краків", "2027-03-05", "2027-03-12", 54500, 15, 30, False, True, True, False, False,
     "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=900&q=80",
     "Ранкова йога серед оливкових гаїв, уроки серфінгу та середземноморська гастрономія."),
    ("Туреччина", "Стамбул: місто на двох континентах", "Стамбул", "Pera Palace Boutique", "Екскурсійний", "Екскурсії",
     "Сніданки", "Кишинів", "2026-12-11", "2026-12-15", 24900, 10, 50, False, False, True, False, False,
     "https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?auto=format&fit=crop&w=900&q=80",
     "Вікенд у Стамбулі: прогулянка Босфором, палац Топкапи, Гранд-базар та автентичні кав'ярні."),
]

FIRST_NAMES = [
    "Олександр", "Марія", "Тетяна", "Андрій", "Олена", "Максим", "Анна", "Дмитро",
    "Юлія", "Сергій", "Ірина", "Володимир", "Наталія", "Іван", "Катерина", "Роман",
    "Софія", "Артем", "Вікторія", "Богдан", "Дарина", "Тарас", "Христина", "Олег",
]
LAST_NAMES = [
    "Коваль", "Іваненко", "Мельник", "Шевченко", "Бондаренко", "Ткаченко", "Кравченко",
    "Олійник", "Поліщук", "Савченко", "Романюк", "Мороз", "Лисенко", "Павленко",
    "Гончаренко", "Сидоренко", "Левченко", "Марченко", "Климчук", "Захарченко",
]

# Ваги сезонності по місяцях (літній пік + зимові свята)
MONTH_WEIGHTS = {
    1: 1.15, 2: 0.78, 3: 0.85, 4: 0.95, 5: 1.18, 6: 1.48,
    7: 1.72, 8: 1.65, 9: 1.25, 10: 0.96, 11: 0.82, 12: 1.32,
}

# Ваги ефективності менеджерів (для реалістичного рейтингу)
MANAGER_WEIGHTS = [1.45, 1.25, 1.30, 1.10, 1.05, 0.85, 0.95, 0.80]

FIGMA_REVIEWS = [
    ("Олександр", "Коваль", 5,
     "Дуже вдячний за ідеальну організацію нашого сімейного відпочинку в Іспанії. Готель був підібраний просто чудово, а переліт пройшов без жодних затримок. Обов'язково звернемось ще!"),
    ("Марія", "Іваненко", 5,
     "Це мій третій тур з Travel Go, і як завжди все на найвищому рівні. Менеджер врахувала всі мої побажання щодо екскурсій у Римі. Ціни дуже приємні в порівнянні з іншими агентствами."),
    ("Тетяна", "Мельник", 5,
     "Шукала гарячий тур на Шарм-ель-Шейх в останній момент. Ми впорались за кілька годин, отримали кращий резорт зі знижкою. Дякую за оперативність та професіоналізм!"),
]

EXTRA_COMMENTS = [
    "Чудова організація подорожі, трансфер прибув вчасно, готель перевершив очікування!",
    "Все пройшло ідеально: від підбору туру до повернення додому. Рекомендую Travel Go!",
    "Дуже зручний сервіс бронювання, менеджер завжди був на зв'язку у месенджері.",
    "Гарне співвідношення ціни та якості, сніданки в готелі були неймовірними.",
    "Сподобалася програма екскурсій, хотілося б трохи більше вільного часу в останній день.",
    "Неймовірні краєвиди та продумана логістика. Обов'язково поїдемо з вами ще раз!",
]


def main():
    conn = psycopg2.connect(**DB_CONFIG)
    conn.autocommit = False
    cur = conn.cursor()

    try:
        print("1/6 Очищення попередніх даних...")
        cur.execute("""
            TRUNCATE TABLE oltp.audit_log, oltp.reviews, oltp.payments,
                           oltp.bookings, oltp.tours, oltp.clients,
                           oltp.managers, oltp.countries
            RESTART IDENTITY CASCADE;
        """)

        print("2/6 Завантаження країн і менеджерів...")
        execute_values(
            cur,
            "INSERT INTO oltp.countries (name, iso_code, region, visa_required, currency_code) VALUES %s RETURNING country_id, name",
            COUNTRIES,
        )
        country_map = {name: cid for cid, name in cur.fetchall()}

        execute_values(
            cur,
            "INSERT INTO oltp.managers (full_name, email, phone, department, commission_rate, hire_date) VALUES %s RETURNING manager_id",
            MANAGERS,
        )
        manager_ids = [row[0] for row in cur.fetchall()]

        print("3/6 Завантаження 24 турів каталогу...")
        tour_rows = []
        for t in TOURS:
            c_name = t[0]
            total_seats = t[12]
            tour_rows.append((
                country_map[c_name], t[1], t[2], t[3], t[4], t[5], t[6], t[7],
                t[8], t[9], t[10], t[11], total_seats, total_seats,
                t[13], t[14], t[15], t[16], t[17], t[18], t[19]
            ))

        execute_values(
            cur,
            """
            INSERT INTO oltp.tours (
                country_id, title, city, hotel_name, tour_type, category,
                meal_plan, departure_city, start_date, end_date, base_price,
                discount_percent, total_seats, available_seats,
                all_inclusive, has_spa, has_transfer, has_aquapark, is_hot,
                image_url, description
            ) VALUES %s
            RETURNING tour_id, base_price, discount_percent, total_seats, title
            """,
            tour_rows,
        )
        tours_meta = cur.fetchall()
        # Популярність турів (вища у пляжних, Туреччини, Єгипту, Іспанії, Італії)
        tour_weights = [
            1.6, 1.0, 0.9, 0.7, 2.2, 1.3, 1.2, 1.7, 1.4, 1.3, 0.9, 0.8,
            1.9, 1.5, 1.4, 1.0, 0.8, 1.1, 1.8, 0.8, 0.7, 1.0, 0.9, 1.5
        ]

        print("4/6 Генерація 1 200 клієнтів...")
        clients_data = [
            ("Олександр", "Коваль", "o.koval@example.ua", "+380671000001", "OLEKSANDR KOVAL", "FE102938", date(1989, 4, 12)),
            ("Марія", "Іваненко", "m.ivanenko@example.ua", "+380671000002", "MARIIA IVANENKO", "FE203948", date(1994, 7, 25)),
            ("Тетяна", "Мельник", "t.melnyk@example.ua", "+380671000003", "TETIANA MELNYK", "FE304958", date(1991, 11, 3)),
        ]
        for idx in range(4, 1201):
            fn = random.choice(FIRST_NAMES)
            ln = random.choice(LAST_NAMES)
            email = f"client{idx}@travelgo-demo.ua"
            phone = f"+380{random.choice(['67','68','97','50','66','95','63','93'])}{random.randint(1000000, 9999999)}"
            bday = date(random.randint(1965, 2004), random.randint(1, 12), random.randint(1, 28))
            passport = f"F{random.choice('ABCDEFHKM')}{random.randint(100000, 999999)}"
            clients_data.append((fn, ln, email, phone, f"CLIENT {idx}", passport, bday))

        execute_values(
            cur,
            """
            INSERT INTO oltp.clients (
                first_name, last_name, email, phone, passport_latin_name, passport_number, birth_date
            ) VALUES %s RETURNING client_id
            """,
            clients_data,
        )
        client_ids = [row[0] for row in cur.fetchall()]

        print("5/6 Генерація 5 000 бронювань за 2 роки з сезонністю та оплатами...")
        # Період: 24 місяці (грудень 2024 – листопад 2026)
        end_dt = datetime(2026, 11, 21, 18, 0, 0)
        start_dt = datetime(2024, 12, 1, 9, 0, 0)
        total_days = (end_dt - start_dt).days

        # Складання пулу днів із сезонними вагами
        all_days = [start_dt + timedelta(days=d) for d in range(total_days + 1)]
        day_weights = [MONTH_WEIGHTS[d.month] for d in all_days]

        payment_methods = ["card_online", "bank_transfer", "office_cash"]
        payment_weights = [0.64, 0.24, 0.12]

        # Зарезервуємо по 85% бронювань як історичні (>30 днів тому, completed/cancelled),
        # та 15% як свіжі/активні (щоб реально навантажити тригер квоти місць без переповнення)
        active_reserved_per_tour = {t[0]: 0 for t in tours_meta}

        bookings_batch = []
        payments_meta = []  # (booking_idx, amount, method, b_date)

        TOTAL_BOOKINGS = 5000
        for i in range(TOTAL_BOOKINGS):
            b_day = random.choices(all_days, weights=day_weights, k=1)[0]
            b_date = b_day + timedelta(hours=random.randint(8, 21), minutes=random.randint(0, 59))

            tour = random.choices(tours_meta, weights=tour_weights, k=1)[0]
            tour_id, base_price, discount_pct, total_seats, _ = tour
            client_id = random.choice(client_ids)
            manager_id = random.choices(manager_ids, weights=MANAGER_WEIGHTS, k=1)[0]
            tourists = random.choices([1, 2, 3, 4], weights=[0.18, 0.56, 0.16, 0.10], k=1)[0]
            pm = random.choices(payment_methods, weights=payment_weights, k=1)[0]

            # Сезонний коефіцієнт ціни
            season_mult = Decimal("1.12") if b_date.month in (6, 7, 8, 12) else Decimal("0.96")
            discounted = base_price * (Decimal("1") - Decimal(discount_pct) / Decimal("100"))
            unit_price = (discounted * season_mult).quantize(Decimal("0.01"))
            total_amount = (unit_price * tourists).quantize(Decimal("0.01"))

            is_recent = (end_dt - b_date).days <= 25
            if is_recent and (active_reserved_per_tour[tour_id] + tourists <= total_seats - 2):
                status = random.choices(
                    ["paid", "confirmed", "pending", "cancelled"],
                    weights=[0.52, 0.22, 0.16, 0.10],
                    k=1,
                )[0]
                if status in ("paid", "confirmed", "pending"):
                    active_reserved_per_tour[tour_id] += tourists
            else:
                status = random.choices(["completed", "cancelled"], weights=[0.88, 0.12], k=1)[0]

            bookings_batch.append((
                tour_id, client_id, manager_id, b_date, tourists,
                unit_price, total_amount, pm, status,
            ))

        # Масова вставка бронювань (тригери відпрацьовують для кожного рядка!)
        inserted_bookings = execute_values(
            cur,
            """
            INSERT INTO oltp.bookings (
                tour_id, client_id, manager_id, booking_date, tourists_count,
                unit_price_snapshot, total_amount, payment_method, status
            ) VALUES %s
            RETURNING booking_id, total_amount, payment_method, booking_date, status
            """,
            bookings_batch,
            page_size=500,
            fetch=True,
        )

        payments_batch = []
        for b_id, tot, pm, b_dt, st in inserted_bookings:
            if st in ("paid", "completed"):
                pay_dt = b_dt + timedelta(hours=random.randint(1, 36))
                tx_ref = f"TG-{b_dt.strftime('%Y%m')}-{b_id:06d}-{uuid.uuid4().hex[:6].upper()}"
                payments_batch.append((b_id, pay_dt, tot, pm, tx_ref, "completed"))
            elif st == "cancelled" and random.random() < 0.25:
                pay_dt = b_dt + timedelta(hours=random.randint(1, 12))
                tx_ref = f"TG-RF-{b_id:06d}-{uuid.uuid4().hex[:6].upper()}"
                payments_batch.append((b_id, pay_dt, tot, pm, tx_ref, "refunded"))

        execute_values(
            cur,
            """
            INSERT INTO oltp.payments (
                booking_id, payment_date, amount, payment_method, transaction_ref, status
            ) VALUES %s
            """,
            payments_batch,
            page_size=500,
        )

        # Відгуки (спочатку 3 точні відгуки з макета Figma + 240 додаткових)
        reviews_batch = [
            (8, 1, FIGMA_REVIEWS[0][2], FIGMA_REVIEWS[0][3], datetime(2026, 10, 12, 14, 20)),
            (14, 2, FIGMA_REVIEWS[1][2], FIGMA_REVIEWS[1][3], datetime(2026, 10, 28, 11, 15)),
            (5, 3, FIGMA_REVIEWS[2][2], FIGMA_REVIEWS[2][3], datetime(2026, 11, 5, 16, 40)),
        ]
        for _ in range(240):
            t_id = random.choice(tours_meta)[0]
            c_id = random.choice(client_ids)
            rating = random.choices([5, 4, 3], weights=[0.74, 0.21, 0.05], k=1)[0]
            comment = random.choice(EXTRA_COMMENTS)
            r_date = start_dt + timedelta(days=random.randint(30, total_days))
            reviews_batch.append((t_id, c_id, rating, comment, r_date))

        execute_values(
            cur,
            "INSERT INTO oltp.reviews (tour_id, client_id, rating, comment, created_at) VALUES %s",
            reviews_batch,
        )

        print("6/6 Запуск ETL-процедури dwh.sp_refresh_dwh()...")
        cur.execute("CALL dwh.sp_refresh_dwh();")
        conn.commit()

        cur.execute("SELECT total_bookings, paid_bookings, total_revenue, avg_check, conversion_rate FROM dwh.v_sales_kpi_summary;")
        kpi = cur.fetchone()
        print("\nУспішно! Зведені KPI у DWH:")
        print(f"  Всього бронювань: {kpi[0]}")
        print(f"  Оплачених турів:  {kpi[1]}")
        print(f"  Загальна виручка: {kpi[2]:,.2f} грн")
        print(f"  Середній чек:     {kpi[3]:,.2f} грн")
        print(f"  Конверсія:        {kpi[4]}%")

    except Exception as exc:
        conn.rollback()
        print(f"Помилка при наповненні БД: {exc}")
        raise
    finally:
        cur.close()
        conn.close()


if __name__ == "__main__":
    main()