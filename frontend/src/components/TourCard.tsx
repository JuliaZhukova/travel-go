import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Calendar, Plane, Star, Utensils } from "lucide-react";
import type { Tour } from "../types";
import { formatShortDate, formatUAH } from "../api";
import { useTravelStore } from "../store";

interface Props {
  tour: Tour;
}

export const TourCard: React.FC<Props> = ({ tour }) => {
  const navigate = useNavigate();
  const setCart = useTravelStore((s) => s.setCart);

  const handleQuickOrder = (e: React.MouseEvent) => {
    e.preventDefault();
    setCart(tour, 2);
    navigate("/checkout");
  };

  return (
    <div className="bg-white rounded-2xl border border-sand shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col">
      <Link to={`/tours/${tour.tour_id}`} className="relative block h-48 overflow-hidden group">
        <img
          src={tour.image_url}
          alt={tour.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        {tour.discount_percent > 0 && (
          <span className="absolute top-3 right-3 bg-discount text-white text-xs font-bold px-2.5 py-1 rounded-full">
            -{tour.discount_percent}%
          </span>
        )}
        <span className="absolute bottom-3 left-3 bg-forest/85 text-white text-[11px] font-medium px-2.5 py-0.5 rounded-full">
          {tour.country_name}
        </span>
      </Link>

      <div className="p-4 flex-1 flex flex-col">
        <Link to={`/tours/${tour.tour_id}`} className="font-semibold text-ink hover:text-caramel transition-colors">
          {tour.title}
        </Link>

        {/* Зірочки рейтингу */}
        <div className="flex items-center gap-1 mt-1 mb-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star
              key={i}
              className={`w-3.5 h-3.5 ${
                i < Math.round(tour.avg_rating) ? "fill-star text-star" : "text-gray-300"
              }`}
            />
          ))}
          <span className="text-xs text-mutedtext ml-1">{tour.avg_rating.toFixed(1)}</span>
        </div>

        <ul className="space-y-1.5 text-xs text-mutedtext mb-4">
          <li className="flex items-center gap-2">
            <Utensils className="w-3.5 h-3.5 text-forest" />
            <span>{tour.meal_plan}</span>
          </li>
          <li className="flex items-center gap-2">
            <Plane className="w-3.5 h-3.5 text-forest" />
            <span>Виліт: {tour.departure_city}</span>
          </li>
          <li className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-forest" />
            <span>
              {formatShortDate(tour.start_date)} на {tour.duration_nights} ночей
            </span>
          </li>
        </ul>

        <div className="mt-auto pt-3 border-t border-sand flex items-center justify-between gap-2">
          <div>
            {tour.discount_percent > 0 && (
              <div className="text-[11px] text-mutedtext line-through">{formatUAH(tour.base_price)}</div>
            )}
            <div className="font-bold text-ink text-sm">{formatUAH(tour.final_price)}</div>
          </div>
          <button
            onClick={handleQuickOrder}
            disabled={tour.available_seats <= 0}
            className="px-4 py-1.5 rounded-full border border-caramel text-caramel hover:bg-caramel hover:text-white text-xs font-semibold transition-colors disabled:opacity-40"
          >
            {tour.available_seats > 0 ? "Замовити" : "Немає місць"}
          </button>
        </div>
      </div>
    </div>
  );
};