import React, { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, History, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { api, formatShortDate, formatUAH } from "../api";
import type { AuditLogItem, BookingItem, ClientItem, Country, Tour } from "../types";

type Tab = "bookings" | "tours" | "clients" | "audit";

const STATUS_META: Record<string, { label: string; cls: string }> = {
  pending: { label: "Очікує", cls: "bg-amber-100 text-amber-800" },
  confirmed: { label: "Підтверджено", cls: "bg-blue-100 text-blue-800" },
  paid: { label: "Оплачено", cls: "bg-emerald-100 text-emerald-800" },
  completed: { label: "Завершено", cls: "bg-gray-200 text-gray-700" },
  cancelled: { label: "Скасовано", cls: "bg-red-100 text-red-700" },
};

export const CrmPage: React.FC = () => {
  const [tab, setTab] = useState<Tab>("bookings");
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [tours, setTours] = useState<Tour[]>([]);
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  const [statusFilter, setStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [toast, setToast] = useState("");
  const [showAddTour, setShowAddTour] = useState(false);

  const [newTour, setNewTour] = useState({
    country_id: 1,
    title: "",
    city: "",
    hotel_name: "",
    tour_type: "Пляжний",
    category: "Пляжні",
    meal_plan: "Все включено",
    departure_city: "Варшава",
    start_date: "2027-01-15",
    end_date: "2027-01-22",
    base_price: 42000,
    discount_percent: 10,
    total_seats: 30,
    is_hot: false,
    description: "Комфортний тур із прямим перельотом, трансфером та супроводом менеджера.",
  });

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  };

  const loadData = async () => {
    if (tab === "bookings") {
      const res = await api.getBookings({ status: statusFilter || undefined, search: searchQuery || undefined, limit: 60 });
      setBookings(res.items);
    } else if (tab === "tours") {
      const [tRes, cRes] = await Promise.all([api.getTours({ include_inactive: true }), api.getCountries()]);
      setTours(tRes.items);
      setCountries(cRes);
    } else if (tab === "clients") {
      setClients(await api.getClients(searchQuery || undefined));
    } else if (tab === "audit") {
      setAuditLogs(await api.getAuditLog());
    }
  };

  useEffect(() => {
    loadData();
  }, [tab, statusFilter]);

  const handleStatusChange = async (bookingId: number, nextStatus: string) => {
    try {
      await api.updateBookingStatus(bookingId, nextStatus);
      notify(`Статус бронювання #${bookingId} змінено на «${STATUS_META[nextStatus]?.label}». Тригер оновив квоту та аудит!`);
      loadData();
    } catch (err: any) {
      notify(`Помилка: ${err.message}`);
    }
  };

  const handlePay = async (b: BookingItem) => {
    const rest = Math.max(1, b.total_amount - b.paid_amount);
    try {
      await api.registerPayment(b.booking_id, rest, b.payment_method);
      notify(`Оплату ${formatUAH(rest)} для #${b.booking_id} зареєстровано процедурою sp_register_payment!`);
      loadData();
    } catch (err: any) {
      notify(`Помилка: ${err.message}`);
    }
  };

  const handleCreateTour = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createTour(newTour);
      setShowAddTour(false);
      setNewTour({ ...newTour, title: "", city: "", hotel_name: "" });
      notify("Новий тур додано до каталогу!");
      loadData();
    } catch (err: any) {
      notify(`Помилка: ${err.message}`);
    }
  };

  const handleQuickPriceChange = async (tour: Tour, delta: number) => {
    const nextPrice = Math.max(5000, tour.base_price + delta);
    await api.updateTour(tour.tour_id, { base_price: nextPrice });
    notify(`Ціну «${tour.title}» змінено на ${formatUAH(nextPrice)} (тригер записав подію в Аудит-лог).`);
    loadData();
  };

  const handleArchiveTour = async (tourId: number) => {
    await api.archiveTour(tourId);
    notify(`Тур #${tourId} архівовано (is_active = FALSE).`);
    loadData();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink">CRM-панель менеджера</h1>
          <p className="text-xs text-mutedtext mt-1">
            Автоматизація заявок, контроль квоти місць, управління каталогом і журнал SQL-тригерів
          </p>
        </div>
        <button
          onClick={loadData}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-sand bg-ivory hover:bg-sand text-xs font-semibold text-forest"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Оновити дані
        </button>
      </div>

      {toast && (
        <div className="p-3.5 rounded-2xl bg-forest text-white text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-star shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Вкладки CRM */}
      <div className="flex flex-wrap gap-2 border-b border-sand pb-3">
        {[
          { id: "bookings", label: "Бронювання та оплати" },
          { id: "tours", label: "Керування турами (CRUD)" },
          { id: "clients", label: "База клієнтів" },
          { id: "audit", label: "Журнал тригерів (Audit Log)" },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as Tab)}
            className={`px-5 py-2 rounded-full text-xs font-semibold transition-colors ${
              tab === item.id ? "bg-forest text-white" : "bg-ivory text-ink hover:bg-sand"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* 1. ВКЛАДКА БРОНЮВАНЬ */}
      {tab === "bookings" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-mutedtext absolute left-3.5 top-2.5" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && loadData()}
                placeholder="Пошук за клієнтом, email або назвою туру (Enter)..."
                className="w-full pl-9 pr-4 py-2 rounded-full border border-gray-200 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 rounded-full border border-gray-200 text-xs bg-white"
            >
              <option value="">Усі статуси</option>
              <option value="pending">Очікує</option>
              <option value="confirmed">Підтверджено</option>
              <option value="paid">Оплачено</option>
              <option value="completed">Завершено</option>
              <option value="cancelled">Скасовано</option>
            </select>
            <button onClick={loadData} className="px-4 py-2 rounded-full bg-caramel text-white text-xs font-semibold">
              Знайти
            </button>
          </div>

          <div className="overflow-x-auto bg-white border border-sand rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-ivory text-mutedtext uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">ID / Дата</th>
                  <th className="px-4 py-3">Клієнт</th>
                  <th className="px-4 py-3">Тур</th>
                  <th className="px-4 py-3">Менеджер</th>
                  <th className="px-4 py-3">Сума / Оплачено</th>
                  <th className="px-4 py-3">Статус</th>
                  <th className="px-4 py-3 text-right">Дії</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand">
                {bookings.map((b) => (
                  <tr key={b.booking_id} className="hover:bg-ivory/60">
                    <td className="px-4 py-3">
                      <div className="font-bold text-ink">#{b.booking_id}</div>
                      <div className="text-[11px] text-mutedtext">{formatShortDate(b.booking_date)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{b.client_name}</div>
                      <div className="text-[11px] text-mutedtext">{b.client_phone}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-ink">{b.tour_title}</div>
                      <div className="text-[11px] text-mutedtext">
                        {b.country_name} · {b.tourists_count} ос.
                      </div>
                    </td>
                    <td className="px-4 py-3 text-mutedtext">{b.manager_name || "—"}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-ink">{formatUAH(b.total_amount)}</div>
                      <div className="text-[11px] text-forest">Сплачено: {formatUAH(b.paid_amount)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={b.status}
                        onChange={(e) => handleStatusChange(b.booking_id, e.target.value)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border-0 cursor-pointer ${
                          STATUS_META[b.status]?.cls || "bg-gray-100"
                        }`}
                      >
                        <option value="pending">Очікує</option>
                        <option value="confirmed">Підтверджено</option>
                        <option value="paid">Оплачено</option>
                        <option value="completed">Завершено</option>
                        <option value="cancelled">Скасовано</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {b.paid_amount < b.total_amount && b.status !== "cancelled" && (
                        <button
                          onClick={() => handlePay(b)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-forest hover:bg-caramel text-white text-[11px] font-semibold transition-colors"
                        >
                          <CreditCard className="w-3 h-3" />
                          Оплатити
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. ВКЛАДКА УПРАВЛІННЯ ТУРАМИ (CRUD) */}
      {tab === "tours" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setShowAddTour(!showAddTour)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-caramel hover:bg-amberbtn text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              {showAddTour ? "Сховати форму" : "Додати новий тур"}
            </button>
          </div>

          {showAddTour && (
            <form onSubmit={handleCreateTour} className="bg-ivory border border-sand rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <select
                value={newTour.country_id}
                onChange={(e) => setNewTour({ ...newTour, country_id: Number(e.target.value) })}
                className="px-3 py-2 rounded-xl border bg-white text-xs"
              >
                {countries.map((c) => (
                  <option key={c.country_id} value={c.country_id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Назва туру *"
                value={newTour.title}
                onChange={(e) => setNewTour({ ...newTour, title: e.target.value })}
                className="px-3 py-2 rounded-xl border bg-white text-xs"
              />
              <input
                required
                placeholder="Місто *"
                value={newTour.city}
                onChange={(e) => setNewTour({ ...newTour, city: e.target.value })}
                className="px-3 py-2 rounded-xl border bg-white text-xs"
              />
              <input
                required
                placeholder="Назва готелю *"
                value={newTour.hotel_name}
                onChange={(e) => setNewTour({ ...newTour, hotel_name: e.target.value })}
                className="px-3 py-2 rounded-xl border bg-white text-xs"
              />
              <select
                value={newTour.tour_type}
                onChange={(e) => setNewTour({ ...newTour, tour_type: e.target.value })}
                className="px-3 py-2 rounded-xl border bg-white text-xs"
              >
                <option value="Пляжний">Пляжний</option>
                <option value="Екскурсійний">Екскурсійний</option>
                <option value="Сімейний">Сімейний</option>
                <option value="Пригодницький">Пригодницький</option>
              </select>
              <select
                value={newTour.category}
                onChange={(e) => setNewTour({ ...newTour, category: e.target.value })}
                className="px-3 py-2 rounded-xl border bg-white text-xs"
              >
                <option value="Пляжні">Пляжні</option>
                <option value="Гірські">Гірські</option>
                <option value="Екскурсії">Екскурсії</option>
                <option value="Екопохід">Екопохід</option>
                <option value="Круїзи">Круїзи</option>
                <option value="Євротур">Євротур</option>
                <option value="Йога-тур">Йога-тур</option>
              </select>
              <input
                type="date"
                value={newTour.start_date}
                onChange={(e) => setNewTour({ ...newTour, start_date: e.target.value })}
                className="px-3 py-2 rounded-xl border bg-white text-xs"
              />
              <input
                type="date"
                value={newTour.end_date}
                onChange={(e) => setNewTour({ ...newTour, end_date: e.target.value })}
                className="px-3 py-2 rounded-xl border bg-white text-xs"
              />
              <input
                type="number"
                placeholder="Базова ціна (грн)"
                value={newTour.base_price}
                onChange={(e) => setNewTour({ ...newTour, base_price: Number(e.target.value) })}
                className="px-3 py-2 rounded-xl border bg-white text-xs"
              />
              <textarea
                rows={2}
                placeholder="Опис туру *"
                value={newTour.description}
                onChange={(e) => setNewTour({ ...newTour, description: e.target.value })}
                className="sm:col-span-2 px-3 py-2 rounded-xl border bg-white text-xs"
              />
              <button type="submit" className="py-2.5 rounded-full bg-forest text-white text-xs font-semibold self-end">
                Зберегти тур у БД
              </button>
            </form>
          )}

          <div className="overflow-x-auto bg-white border border-sand rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-ivory text-mutedtext uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">Тур / Країна</th>
                  <th className="px-4 py-3">Тип / Категорія</th>
                  <th className="px-4 py-3">Ціна / Знижка</th>
                  <th className="px-4 py-3">Квота місць</th>
                  <th className="px-4 py-3">Статус</th>
                  <th className="px-4 py-3 text-right">Дії (тест тригера)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand">
                {tours.map((t) => (
                  <tr key={t.tour_id} className={!t.is_active ? "opacity-50" : ""}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{t.title}</div>
                      <div className="text-[11px] text-mutedtext">
                        {t.country_name}, {t.city}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-mutedtext">
                      {t.tour_type} / {t.category}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-ink">{formatUAH(t.base_price)}</div>
                      {t.discount_percent > 0 && (
                        <span className="text-[11px] text-discount font-semibold">-{t.discount_percent}%</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-forest">{t.available_seats}</span> / {t.total_seats}
                    </td>
                    <td className="px-4 py-3">
                      {t.is_active ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px]">Активний</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-gray-200 text-gray-600 text-[11px]">Архів</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      <button
                        onClick={() => handleQuickPriceChange(t, 1000)}
                        className="px-2.5 py-1 rounded-full bg-ivory border border-sand hover:bg-sand text-[11px] font-semibold"
                      >
                        +1000 грн
                      </button>
                      {t.is_active && (
                        <button
                          onClick={() => handleArchiveTour(t.tour_id)}
                          className="p-1.5 rounded-full text-discount hover:bg-red-50"
                          title="Архівувати тур"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. БАЗА КЛІЄНТІВ */}
      {tab === "clients" && (
        <div className="overflow-x-auto bg-white border border-sand rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-ivory text-mutedtext uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">ПІБ клієнта</th>
                <th className="px-4 py-3">Контакти</th>
                <th className="px-4 py-3">Кількість бронювань</th>
                <th className="px-4 py-3 text-right">LTV (оплачено загалом)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand">
              {clients.map((cl) => (
                <tr key={cl.client_id} className="hover:bg-ivory/50">
                  <td className="px-4 py-3 text-mutedtext">#{cl.client_id}</td>
                  <td className="px-4 py-3 font-semibold text-ink">
                    {cl.first_name} {cl.last_name}
                  </td>
                  <td className="px-4 py-3 text-mutedtext">
                    {cl.email} · {cl.phone}
                  </td>
                  <td className="px-4 py-3 font-medium">{cl.bookings_count}</td>
                  <td className="px-4 py-3 text-right font-bold text-forest">{formatUAH(cl.lifetime_value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 4. ЖУРНАЛ ТРИГЕРІВ (AUDIT LOG) */}
      {tab === "audit" && (
        <div className="space-y-3">
          <p className="text-xs text-mutedtext flex items-center gap-2">
            <History className="w-4 h-4 text-caramel" />
            Записи створюються автоматично SQL-тригерами <code className="bg-ivory px-1.5 py-0.5 rounded">trg_audit_booking_status</code> та{" "}
            <code className="bg-ivory px-1.5 py-0.5 rounded">trg_audit_tour_price</code> при змінах у CRM.
          </p>
          <div className="overflow-x-auto bg-white border border-sand rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-ivory text-mutedtext uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">Час</th>
                  <th className="px-4 py-3">Таблиця / ID</th>
                  <th className="px-4 py-3">Подія</th>
                  <th className="px-4 py-3">Було</th>
                  <th className="px-4 py-3">Стало</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-mutedtext">
                      Поки записів немає — зміни статус будь-якого бронювання або ціну туру в сусідніх вкладках, і запис з'явиться тут!
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.log_id}>
                      <td className="px-4 py-2.5 text-mutedtext">{new Date(log.changed_at).toLocaleString("uk-UA")}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px]">
                        {log.table_name} #{log.record_id}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-forest">{log.action_type}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-discount">{JSON.stringify(log.old_value)}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-emerald-700">{JSON.stringify(log.new_value)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};