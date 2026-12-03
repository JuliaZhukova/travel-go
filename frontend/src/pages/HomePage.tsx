import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Star } from "lucide-react";
import { api, formatUAH } from "../api";
import { TourCard } from "../components/TourCard";
import { BLOG_POSTS, CATEGORIES_DATA } from "../staticContent";
import { useTravelStore } from "../store";
import type { ReviewItem, Tour } from "../types";

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const setFilters = useTravelStore((s) => s.setFilters);
  const resetFilters = useTravelStore((s) => s.resetFilters);

  const [popularTours, setPopularTours] = useState<Tour[]>([]);
  const [hotTours, setHotTours] = useState<Tour[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);

  useEffect(() => {
    api.getTours({ sort_by: "popular" }).then((r) => setPopularTours(r.items.slice(0, 4)));
    api.getTours({ is_hot: true, sort_by: "discount" }).then((r) => setHotTours(r.items.slice(0, 3)));
    api.getReviews(3).then(setReviews);
  }, []);

  const handleCategoryClick = (category: string) => {
    resetFilters();
    setFilters({ category });
    navigate("/catalog");
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-16 pt-6">
      {/* 1. Hero-секція */}
      <section className="relative rounded-3xl overflow-hidden h-[380px] sm:h-[440px] flex items-center justify-center text-center">
        <img
          src="https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1600&q=80"
          alt="Travel Go Hero"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-forest/50" />
        <div className="relative z-10 max-w-2xl px-6 text-white">
          <h1 className="font-serif text-4xl sm:text-5xl font-bold leading-tight mb-3">
            Твоя ідеальна подорож
          </h1>
          <p className="text-sm sm:text-base text-white/90 mb-7">
            Знайди найкращі тури по всьому світу з прозорими цінами та миттєвим бронюванням
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/catalog"
              className="px-7 py-3 rounded-full bg-caramel hover:bg-amberbtn text-white text-sm font-semibold transition-colors"
            >
              Обрати тур
            </Link>
            <Link
  to="/hot-tours"
  className="px-6 py-3 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur border border-white/30 text-white text-sm font-medium transition-colors"
>
  Гарячі пропозиції
</Link>
          </div>
        </div>
      </section>

      {/* 2. Категорії відпочинку */}
      <section>
        <h2 className="text-2xl font-bold text-ink mb-6">Категорії відпочинку</h2>
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-4">
          {CATEGORIES_DATA.map((cat) => (
            <button
              key={cat.name}
              onClick={() => handleCategoryClick(cat.name)}
              className="group flex flex-col items-center gap-2.5"
            >
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden ring-2 ring-transparent group-hover:ring-caramel transition-all">
                <img
                  src={cat.img}
                  alt={cat.name}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                />
              </div>
              <span className="text-xs font-medium text-ink group-hover:text-caramel">{cat.name}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Популярні напрямки */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-ink">Популярні напрямки</h2>
          <Link to="/catalog" className="inline-flex items-center gap-1 text-sm font-medium text-caramel hover:underline">
            Показати ще <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {popularTours.map((tour) => (
            <TourCard key={tour.tour_id} tour={tour} />
          ))}
        </div>
      </section>

      {/* 4. Гарячі тури (темні картки-банери як у макеті) */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-ink">Гарячі тури</h2>
          <Link to="/hot-tours" className="inline-flex items-center gap-1 text-sm font-medium text-caramel hover:underline">
            Всі акції <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {hotTours.map((tour) => (
            <div
              key={tour.tour_id}
              className="relative rounded-2xl overflow-hidden h-60 grid grid-cols-5 bg-forest text-white shadow-sm"
            >
              <div className="col-span-2 relative">
                <img src={tour.image_url} alt={tour.title} className="w-full h-full object-cover" />
                <span className="absolute top-3 left-3 bg-discount text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                  -{tour.discount_percent}%
                </span>
              </div>
              <div className="col-span-3 p-4 flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-sm leading-snug">{tour.title}</h3>
                  <p className="text-[11px] text-white/75 mt-1.5 line-clamp-3">
                    {tour.duration_nights} ночей · {tour.meal_plan}. Залишилось місць: {tour.available_seats}
                  </p>
                </div>
                <div>
                  <div className="text-base font-bold text-star mb-2">{formatUAH(tour.final_price)}</div>
                  <Link
                    to={`/tours/${tour.tour_id}`}
                    className="inline-block w-full text-center py-1.5 rounded-full bg-white text-forest hover:bg-caramel hover:text-white text-xs font-semibold transition-colors"
                  >
                    БРОНЮВАТИ
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Відгуки */}
      <section>
        <h2 className="text-2xl font-bold text-ink mb-6">Відгуки</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {reviews.map((rev) => (
            <div key={rev.review_id} className="bg-forest text-white rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="font-semibold text-sm">{rev.client_name}</div>
                    <div className="flex items-center gap-0.5 mt-1">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-star text-star" />
                      ))}
                    </div>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-white/85">{rev.comment}</p>
              </div>
              {rev.country_name && (
                <div className="text-[11px] text-star/90 mt-4 pt-3 border-t border-white/10">
                  Тур: {rev.tour_title} ({rev.country_name})
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 6. Блог мандрівника */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-ink">Блог мандрівника</h2>
          <Link to="/blog" className="text-sm font-medium text-caramel hover:underline">
            Читати всі статті
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {BLOG_POSTS.map((post) => (
            <Link key={post.id} to="/blog" className="group block">
              <div className="h-44 rounded-2xl overflow-hidden mb-3">
                <img
                  src={post.img}
                  alt={post.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <h3 className="font-semibold text-sm text-ink group-hover:text-caramel">{post.title}</h3>
              <p className="text-xs text-mutedtext mt-1">{post.date}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};