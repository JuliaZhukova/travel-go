import React, { useEffect, useState } from "react";
import { api } from "../api";
import { TourCard } from "../components/TourCard";
import { useTravelStore } from "../store";
import type { Country, Tour } from "../types";

const TOUR_TYPES = ["Екскурсійний", "Пляжний", "Сімейний", "Пригодницький"];

export const CatalogPage: React.FC = () => {
  const { filters, setFilters, resetFilters } = useTravelStore();
  const [countries, setCountries] = useState<Country[]>([]);
  const [tours, setTours] = useState<Tour[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTours = () => {
    setLoading(true);
    api
      .getTours({
        country_ids: filters.countryIds.join(","),
        tour_types: filters.tourTypes.join(","),
        category: filters.category || undefined,
        all_inclusive: filters.allInclusive || undefined,
        has_spa: filters.hasSpa || undefined,
        has_transfer: filters.hasTransfer || undefined,
        has_aquapark: filters.hasAquapark || undefined,
        min_price: filters.minPrice || undefined,
        max_price: filters.maxPrice || undefined,
        sort_by: filters.sortBy,
      })
      .then((res) => setTours(res.items))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    api.getCountries().then(setCountries);
  }, []);

  useEffect(() => {
    loadTours();
  }, [filters.sortBy, filters.category]);

  const toggleCountry = (id: number) => {
    const exists = filters.countryIds.includes(id);
    setFilters({
      countryIds: exists ? filters.countryIds.filter((c) => c !== id) : [...filters.countryIds, id],
    });
  };

  const toggleType = (t: string) => {
    const exists = filters.tourTypes.includes(t);
    setFilters({
      tourTypes: exists ? filters.tourTypes.filter((x) => x !== t) : [...filters.tourTypes, t],
    });
  };

  const handleReset = () => {
    resetFilters();
    setTimeout(() => {
      api.getTours({ sort_by: "popular" }).then((r) => setTours(r.items));
    }, 0);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
      <h1 className="text-3xl font-bold text-ink mb-6">Каталог турів</h1>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Ліва панель фільтрів як у макеті */}
        <aside className="bg-ivory border border-sand rounded-2xl p-5 h-fit space-y-6">
          <div>
            <h3 className="font-semibold text-sm text-ink mb-2.5">Напрямок</h3>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {countries.map((c) => (
                <label key={c.country_id} className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filters.countryIds.includes(c.country_id)}
                    onChange={() => toggleCountry(c.country_id)}
                    className="accent-caramel rounded"
                  />
                  <span>{c.name}</span>
                  <span className="ml-auto text-mutedtext">({c.active_tours_count})</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-sm text-ink mb-2.5">Тип туру</h3>
            <div className="space-y-1.5">
              {TOUR_TYPES.map((t) => (
                <label key={t} className="flex items-center gap-2 text-xs text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={filters.tourTypes.includes(t)}
                    onChange={() => toggleType(t)}
                    className="accent-caramel rounded"
                  />
                  <span>{t}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-sm text-ink mb-2.5">Особливі побажання</h3>
            <div className="space-y-1.5 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.allInclusive}
                  onChange={(e) => setFilters({ allInclusive: e.target.checked })}
                  className="accent-caramel"
                />
                Все включено
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.hasSpa}
                  onChange={(e) => setFilters({ hasSpa: e.target.checked })}
                  className="accent-caramel"
                />
                Йога та СПА
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.hasTransfer}
                  onChange={(e) => setFilters({ hasTransfer: e.target.checked })}
                  className="accent-caramel"
                />
                Трансфер включено
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.hasAquapark}
                  onChange={(e) => setFilters({ hasAquapark: e.target.checked })}
                  className="accent-caramel"
                />
                Власний аквапарк
              </label>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-sm text-ink mb-2.5">Ціна (грн)</h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Від"
                value={filters.minPrice}
                onChange={(e) => setFilters({ minPrice: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg border border-gray-200 text-xs bg-white"
              />
              <input
                type="number"
                placeholder="До"
                value={filters.maxPrice}
                onChange={(e) => setFilters({ maxPrice: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg border border-gray-200 text-xs bg-white"
              />
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              onClick={loadTours}
              className="flex-1 py-2 rounded-full bg-forest hover:bg-forest/90 text-white text-xs font-semibold"
            >
              Застосувати
            </button>
            <button
              onClick={handleReset}
              className="px-4 py-2 rounded-full bg-discount hover:bg-discount/90 text-white text-xs font-semibold"
            >
              Скинути
            </button>
          </div>
        </aside>

        {/* Сітка турів */}
        <div className="lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div className="text-sm text-mutedtext">
              Знайдено: <span className="font-semibold text-ink">{tours.length} турів</span>
              {filters.category && (
                <span className="ml-2 inline-flex items-center gap-1 bg-sand text-forest px-2.5 py-0.5 rounded-full text-xs">
                  Категорія: {filters.category}
                  <button onClick={() => setFilters({ category: "" })} className="ml-1 font-bold">
                    ×
                  </button>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-mutedtext">Сортувати за:</span>
              <select
                value={filters.sortBy}
                onChange={(e) => setFilters({ sortBy: e.target.value as any })}
                className="border border-gray-200 rounded-full px-3 py-1.5 bg-white text-ink font-medium"
              >
                <option value="popular">Популярністю</option>
                <option value="price_asc">Спочатку дешевші</option>
                <option value="price_desc">Спочатку дорожчі</option>
                <option value="rating">Рейтингом</option>
                <option value="discount">Розміром знижки</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-20 text-center text-mutedtext text-sm">Завантаження каталогу з PostgreSQL...</div>
          ) : tours.length === 0 ? (
            <div className="py-16 text-center bg-ivory rounded-2xl border border-sand">
              <p className="text-ink font-medium mb-2">За обраними фільтрами турів не знайдено</p>
              <button onClick={handleReset} className="text-sm text-caramel font-semibold hover:underline">
                Скинути фільтри
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {tours.map((tour) => (
                <TourCard key={tour.tour_id} tour={tour} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};