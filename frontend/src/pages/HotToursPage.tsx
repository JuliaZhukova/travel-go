import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, formatUAH } from "../api";
import type { Tour } from "../types";

export const HotToursPage: React.FC = () => {
  const [tours, setTours] = useState<Tour[]>([]);

  useEffect(() => {
    api.getTours({ is_hot: true, sort_by: "discount" }).then((r) => setTours(r.items));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-12">
      <section className="relative rounded-3xl overflow-hidden h-72 flex items-center px-8 sm:px-14">
        <img
          src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1500&q=80"
          alt="Гарячі тури"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-forest/60" />
        <div className="relative z-10 text-white max-w-xl">
          <h1 className="font-serif text-3xl sm:text-4xl font-bold mb-2">Встигни забронювати!</h1>
          <p className="text-sm sm:text-base text-white/90">
            Найкращі пропозиції зі знижками до -50%. Кількість місць суворо обмежена.
          </p>
          <span className="inline-block mt-4 text-xs bg-white/15 px-3 py-1 rounded-full">
            Актуально на сьогодні · Реальна квота з БД
          </span>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {tours.map((tour) => (
          <div key={tour.tour_id} className="grid grid-cols-5 rounded-2xl overflow-hidden bg-forest text-white shadow">
            <div className="col-span-2 relative min-h-[210px]">
              <img src={tour.image_url} alt={tour.title} className="w-full h-full object-cover" />
              <span className="absolute top-3 left-3 bg-discount text-white text-xs font-bold px-2.5 py-0.5 rounded-full">
                -{tour.discount_percent}%
              </span>
            </div>
            <div className="col-span-3 p-4 flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-sm">{tour.title}</h3>
                <p className="text-xs text-white/75 mt-2">
                  {tour.duration_nights} ночей · {tour.meal_plan}. Вільних місць: {tour.available_seats}
                </p>
              </div>
              <div className="mt-4">
                <div className="text-xs line-through text-white/50">{formatUAH(tour.base_price)}</div>
                <div className="text-lg font-bold text-star mb-2.5">{formatUAH(tour.final_price)}</div>
                <Link
                  to={`/tours/${tour.tour_id}`}
                  className="block w-full text-center py-2 rounded-full bg-white text-forest hover:bg-caramel hover:text-white text-xs font-bold transition-colors"
                >
                  БРОНЮВАТИ
                </Link>
              </div>
            </div>
          </div>
        ))}
      </section>

      <section className="bg-ivory border border-sand rounded-2xl p-8">
        <h2 className="text-2xl font-bold text-ink mb-3">Чому варто обирати гарячі тури?</h2>
        <p className="text-sm text-mutedtext leading-relaxed mb-3">
          Гарячі тури — це унікальна можливість отримати преміальний відпочинок зі значною знижкою. Наші менеджери
          щодня відстежують відмови від бронювань та спеціальні пропозиції від готелів і авіакомпаній, щоб
          запропонувати вам найкращі ціни.
        </p>
        <p className="text-sm text-mutedtext leading-relaxed">
          Бронюючи гарячий тур, ви зберігаєте всі переваги стандартного пакету: страхування, трансфер, проживання у
          вибраному готелі та цілодобову підтримку нашого агентства.
        </p>
      </section>
    </div>
  );
};