import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Calendar, CheckCircle2, MapPin, Plane, ShieldCheck, Star, Users } from "lucide-react";
import { api, formatShortDate, formatUAH } from "../api";
import { useTravelStore } from "../store";
import type { Tour } from "../types";

export const TourDetailPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const setCart = useTravelStore((s) => s.setCart);

  const [tour, setTour] = useState<Tour | null>(null);
  const [tourists, setTourists] = useState(2);

  useEffect(() => {
    if (id) api.getTourById(Number(id)).then(setTour);
  }, [id]);

  if (!tour) {
    return <div className="max-w-7xl mx-auto px-6 py-20 text-center text-mutedtext">Завантаження туру...</div>;
  }

  const handleBook = () => {
    setCart(tour, tourists);
    navigate("/checkout");
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-10">
      <div className="text-xs text-mutedtext flex items-center gap-2">
        <Link to="/" className="hover:text-caramel">Головна</Link> /
        <Link to="/catalog" className="hover:text-caramel">Каталог</Link> /
        <span className="text-ink font-medium">{tour.title}</span>
      </div>

      <div>
        <h1 className="text-3xl font-bold text-ink">{tour.title}</h1>
        <div className="flex flex-wrap items-center gap-4 text-sm text-mutedtext mt-2">
          <span className="inline-flex items-center gap-1 font-semibold text-ink">
            <Star className="w-4 h-4 fill-star text-star" />
            {tour.avg_rating.toFixed(1)} ({tour.reviews_count} відгуків)
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-4 h-4 text-caramel" />
            {tour.country_name}, {tour.city}
          </span>
          <span>Готель: {tour.hotel_name}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-3xl overflow-hidden h-[360px] sm:h-[420px]">
            <img src={tour.image_url} alt={tour.title} className="w-full h-full object-cover" />
          </div>

          <div className="space-y-3">
            <h2 className="text-xl font-bold text-ink">Про готель та програму</h2>
            <p className="text-sm text-mutedtext leading-relaxed">{tour.description}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {[
              { label: tour.meal_plan, ok: true },
              { label: "Трансфер", ok: tour.has_transfer },
              { label: "СПА та релакс", ok: tour.has_spa },
              { label: tour.all_inclusive ? "All Inclusive" : "Медичне страхування", ok: true },
            ].map((item) => (
              <div
                key={item.label}
                className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
                  item.ok ? "bg-ivory border-sand text-ink" : "bg-mutedbg border-transparent text-mutedtext"
                }`}
              >
                <CheckCircle2 className="w-4 h-4 text-forest shrink-0" />
                <span>{item.label}</span>
              </div>
            ))}
          </div>

          {/* Відгуки по туру */}
          {tour.reviews && tour.reviews.length > 0 && (
            <div className="pt-4 space-y-4">
              <h3 className="text-lg font-bold text-ink">Відгуки мандрівників</h3>
              <div className="space-y-3">
                {tour.reviews.map((r) => (
                  <div key={r.review_id} className="p-4 rounded-2xl bg-ivory border border-sand">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-semibold text-sm">{r.client_name}</span>
                      <div className="flex gap-0.5">
                        {Array.from({ length: r.rating }).map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-star text-star" />
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-mutedtext leading-relaxed">{r.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Права картка бронювання як у макеті */}
        <div className="bg-ivory border border-sand rounded-3xl p-6 h-fit sticky top-24 space-y-5 shadow-sm">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-mutedtext">Фінальна ціна за {tourists} ос.</div>
            <div className="text-3xl font-bold text-ink mt-1">{formatUAH(tour.final_price * tourists)}</div>
            <div className="text-xs text-mutedtext mt-0.5">{formatUAH(tour.final_price)} за 1 туриста</div>
          </div>

          <div className="space-y-3 text-xs border-y border-sand py-4">
            <div className="flex items-center gap-2.5">
              <Calendar className="w-4 h-4 text-caramel" />
              <span>
                {formatShortDate(tour.start_date)} — {formatShortDate(tour.end_date)} ({tour.duration_nights} ночей)
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-caramel" />
              <span>Медичне страхування (базове) включено</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Plane className="w-4 h-4 text-caramel" />
              <span>Виліт з м. {tour.departure_city} та трансфер</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Users className="w-4 h-4 text-caramel" />
              <span>
                Вільних місць у квоті: <strong className="text-forest">{tour.available_seats}</strong> із{" "}
                {tour.total_seats}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink mb-1.5">Кількість туристів</label>
            <input
              type="number"
              min={1}
              max={Math.max(1, tour.available_seats)}
              value={tourists}
              onChange={(e) => setTourists(Math.max(1, Number(e.target.value)))}
              className="w-full px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm"
            />
          </div>

          <button
            onClick={handleBook}
            disabled={tour.available_seats <= 0}
            className="w-full py-3 rounded-full bg-caramel hover:bg-amberbtn text-white text-sm font-semibold transition-colors disabled:opacity-40"
          >
            {tour.available_seats > 0 ? "Оформити замовлення" : "Місць немає"}
          </button>
        </div>
      </div>
    </div>
  );
};