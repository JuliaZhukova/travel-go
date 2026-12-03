import React, { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Database, Download, RefreshCw, TrendingUp, Upload } from "lucide-react";
import { API_BASE, api, formatUAH } from "../api";
import type { DashboardData } from "../types";

const PIE_COLORS = ["#3B463C", "#BE7D4B", "#6C836F", "#DEC159", "#9E473D"];

const STATUS_LABELS: Record<string, string> = {
  completed: "Завершено",
  paid: "Оплачено",
  confirmed: "Підтверджено",
  pending: "Очікує",
  cancelled: "Скасовано",
};

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [etlMsg, setEtlMsg] = useState("");

  const loadDashboard = (from = dateFrom, to = dateTo) => {
    setLoading(true);
    api
      .getDashboard(from || undefined, to || undefined)
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard("", "");
  }, []);

  const handleRefreshDwh = async () => {
    const res = await api.refreshDwh();
    setEtlMsg(`${res.message} (рядків фактів: ${res.facts_count}).`);
    loadDashboard();
    setTimeout(() => setEtlMsg(""), 5000);
  };

  const handleExport = (fmt: "csv" | "json" | "xml") => {
    const qs = new URLSearchParams({ fmt });
    if (dateFrom) qs.set("date_from", dateFrom);
    if (dateTo) qs.set("date_to", dateTo);
    window.open(`${API_BASE}/analytics/export?${qs.toString()}`, "_blank");
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.importToursFile(file);
      setEtlMsg(res.message);
      loadDashboard();
    } catch (err: any) {
      setEtlMsg(`Помилка імпорту: ${err.message}`);
    } finally {
      e.target.value = "";
    }
  };

  if (loading && !data) {
    return <div className="max-w-7xl mx-auto px-6 py-24 text-center text-mutedtext">Завантаження аналітики DWH...</div>;
  }

  if (!data) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
      {/* Заголовок і керування DWH */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-ink flex items-center gap-2.5">
            <TrendingUp className="w-7 h-7 text-caramel" />
            Аналітика ефективності продажів (DWH)
          </h1>
          <p className="text-xs text-mutedtext mt-1">
            Схема «Зірка» (<code className="bg-ivory px-1 rounded">dwh.fact_sales</code>) · Режим вибірки:{" "}
            <strong className="text-forest">
              {data.source_mode === "materialized_views" ? "Materialized Views (миттєвий кеш)" : "Динамічний SQL-фільтр"}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleRefreshDwh}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-forest hover:bg-forest/90 text-white text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Оновити DWH (ETL)
          </button>
          <button
            onClick={() => handleExport("csv")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-caramel hover:bg-amberbtn text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            CSV (Excel)
          </button>
          <button
            onClick={() => handleExport("json")}
            className="px-3.5 py-2 rounded-full border border-sand bg-ivory hover:bg-sand text-xs font-semibold text-ink"
          >
            JSON
          </button>
          <button
            onClick={() => handleExport("xml")}
            className="px-3.5 py-2 rounded-full border border-sand bg-ivory hover:bg-sand text-xs font-semibold text-ink"
          >
            XML
          </button>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-forest text-forest hover:bg-forest hover:text-white text-xs font-semibold cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5" />
            Імпорт турів
            <input type="file" accept=".csv,.json" onChange={handleImportFile} className="hidden" />
          </label>
        </div>
      </div>

      {etlMsg && <div className="p-3.5 rounded-2xl bg-forest text-white text-xs font-medium">{etlMsg}</div>}

      {/* Фільтр за періодом дат */}
      <div className="bg-ivory border border-sand rounded-2xl p-4 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-[11px] font-semibold text-mutedtext mb-1">Період з</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-mutedtext mb-1">Період по</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs"
          />
        </div>
        <button
          onClick={() => loadDashboard(dateFrom, dateTo)}
          className="px-5 py-2 rounded-full bg-forest text-white text-xs font-semibold"
        >
          Застосувати період
        </button>
        {(dateFrom || dateTo) && (
          <button
            onClick={() => {
              setDateFrom("");
              setDateTo("");
              loadDashboard("", "");
            }}
            className="px-4 py-2 rounded-full bg-discount text-white text-xs font-semibold"
          >
            Скинути (усі 2 роки)
          </button>
        )}
      </div>

      {/* 5 KPI-карток */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: "Загальна виручка", value: formatUAH(data.kpi.total_revenue), accent: "text-forest" },
          { label: "Оплачених турів", value: `${data.kpi.paid_bookings.toLocaleString("uk-UA")} / ${data.kpi.total_bookings.toLocaleString("uk-UA")}`, accent: "text-ink" },
          { label: "Середній чек", value: formatUAH(data.kpi.avg_check), accent: "text-caramel" },
          { label: "Конверсія в оплату", value: `${data.kpi.conversion_rate}%`, accent: "text-emerald-700" },
          { label: "Відсоток скасувань", value: `${data.kpi.cancellation_rate}%`, accent: "text-discount" },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-sand rounded-2xl p-5 shadow-sm">
            <div className="text-[11px] font-medium text-mutedtext uppercase tracking-wide">{card.label}</div>
            <div className={`text-xl font-bold mt-2 ${card.accent}`}>{card.value}</div>
          </div>
        ))}
      </div>

      {/* Графік 1: Динаміка виручки по місяцях (сезонність) */}
      <div className="bg-white border border-sand rounded-3xl p-6 shadow-sm">
        <h2 className="text-lg font-bold text-ink mb-1">Помісячна динаміка виручки та сезонність продажів</h2>
        <p className="text-xs text-mutedtext mb-4">
          Джерело: <code className="bg-ivory px-1 rounded">dwh.mv_monthly_sales_dynamics</code> (з віконними функціями YTD та MoM)
        </p>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.monthly_dynamics}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B463C" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#3B463C" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="period_label" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `${(v / 1_000_000).toFixed(1)}M`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(value: any) => [formatUAH(Number(value)), "Виручка"]} />
              <Area type="monotone" dataKey="revenue" stroke="#3B463C" strokeWidth={2.5} fill="url(#revGrad)" name="Виручка" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Графік 2 + Графік 3: ТОП напрямків та Статуси бронювань */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-sand rounded-3xl p-6 shadow-sm">
          <h2 className="text-lg font-bold text-ink mb-1">ТОП напрямків за прибутковістю</h2>
          <p className="text-xs text-mutedtext mb-4">
            Ранжування <code className="bg-ivory px-1 rounded">RANK() OVER (ORDER BY total_revenue DESC)</code>
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.top_destinations.slice(0, 8)} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis type="number" tickFormatter={(v) => `${(v / 1_000_000).toFixed(0)}M`} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="country_name" width={95} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value: any) => [formatUAH(Number(value)), "Виручка"]} />
                <Bar dataKey="total_revenue" fill="#BE7D4B" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-sand rounded-3xl p-6 shadow-sm">
          <h2 className="text-lg font-bold text-ink mb-1">Розподіл за статусами</h2>
          <p className="text-xs text-mutedtext mb-4">Структура воронки бронювань</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.status_distribution.map((s) => ({
                    ...s,
                    label: STATUS_LABELS[s.booking_status] || s.booking_status,
                  }))}
                  dataKey="bookings_count"
                  nameKey="label"
                  innerRadius={52}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {data.status_distribution.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Таблиця: Рейтинг ефективності менеджерів */}
      <div className="bg-white border border-sand rounded-3xl p-6 shadow-sm">
        <h2 className="text-lg font-bold text-ink mb-1">Рейтинг ефективності менеджерів</h2>
        <p className="text-xs text-mutedtext mb-4">
          Джерело: <code className="bg-ivory px-1 rounded">dwh.mv_manager_performance</code> (<code className="bg-ivory px-1 rounded">DENSE_RANK()</code>)
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-ivory text-mutedtext uppercase text-[11px]">
              <tr>
                <th className="px-4 py-3">Ранг</th>
                <th className="px-4 py-3">Менеджер / Відділ</th>
                <th className="px-4 py-3">Угод (опл./всього)</th>
                <th className="px-4 py-3">Конверсія</th>
                <th className="px-4 py-3">Середній чек</th>
                <th className="px-4 py-3">Комісія</th>
                <th className="px-4 py-3 text-right">Виручка</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand">
              {data.manager_performance.map((m) => (
                <tr key={m.manager_id} className="hover:bg-ivory/60">
                  <td className="px-4 py-3 font-bold text-caramel">#{m.efficiency_rank}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink">{m.full_name}</div>
                    <div className="text-[11px] text-mutedtext">{m.department}</div>
                  </td>
                  <td className="px-4 py-3">
                    {m.paid_bookings} / {m.total_bookings}
                  </td>
                  <td className="px-4 py-3 font-semibold text-emerald-700">{m.conversion_rate}%</td>
                  <td className="px-4 py-3">{formatUAH(m.avg_check)}</td>
                  <td className="px-4 py-3 text-mutedtext">{formatUAH(m.total_commission)}</td>
                  <td className="px-4 py-3 text-right font-bold text-forest">{formatUAH(m.total_revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Каталог метаданих сховища (вимога п. 2.6 методички!) */}
      <div className="bg-white border border-sand rounded-3xl p-6 shadow-sm">
        <h2 className="text-lg font-bold text-ink mb-1 flex items-center gap-2">
          <Database className="w-5 h-5 text-forest" />
          Каталог метаданих сховища даних (dwh.metadata_catalog)
        </h2>
        <p className="text-xs text-mutedtext mb-4">
          Паспорт таблиць фактів, вимірів та матеріалізованих представлень з актуальним обсягом рядків і часом ETL-синхронізації
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-ivory text-mutedtext uppercase text-[11px]">
              <tr>
                <th className="px-4 py-2.5">Об'єкт DWH</th>
                <th className="px-4 py-2.5">Тип</th>
                <th className="px-4 py-2.5">Джерело</th>
                <th className="px-4 py-2.5">Гранулярність</th>
                <th className="px-4 py-2.5 text-right">Рядків</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand">
              {data.metadata_catalog.map((meta) => (
                <tr key={meta.metadata_id}>
                  <td className="px-4 py-2.5 font-mono text-[11px] font-semibold text-forest">
                    {meta.schema_name}.{meta.object_name}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="px-2 py-0.5 rounded-full bg-ivory border border-sand text-[10px] font-semibold">
                      {meta.object_type}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-mutedtext">{meta.source_system}</td>
                  <td className="px-4 py-2.5 text-mutedtext">{meta.granularity}</td>
                  <td className="px-4 py-2.5 text-right font-bold text-ink">{meta.row_count.toLocaleString("uk-UA")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};