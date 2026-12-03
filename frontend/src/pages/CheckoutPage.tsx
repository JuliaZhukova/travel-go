import React, { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { api, formatShortDate, formatUAH } from "../api";
import { useTravelStore } from "../store";

export const CheckoutPage: React.FC = () => {
  const { cart, updateTouristsCount, clearCart } = useTravelStore();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [latinName, setLatinName] = useState("");
  const [passportNumber, setPassportNumber] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"card_online" | "office_cash" | "bank_transfer">("card_online");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdBookingId, setCreatedBookingId] = useState<number | null>(null);

  if (createdBookingId) {
    return (
      <div className="max-w-lg mx-auto px-6 py-24 text-center">
        <div className="bg-white border border-sand rounded-3xl p-10 shadow-md space-y-4">
          <CheckCircle2 className="w-14 h-14 text-forest mx-auto" />
          <h1 className="text-2xl font-bold text-ink">Замовлення прийнято!</h1>
          <p className="text-sm text-mutedtext">
            Номер бронювання: <strong className="text-ink">#{createdBookingId}</strong>. Для підтвердження ми вам
            зателефонуємо. Квоту місць та аналітичне сховище DWH уже оновлено автоматично.
          </p>
          <div className="flex justify-center gap-3 pt-4">
            <Link to="/catalog" className="px-6 py-2.5 rounded-full bg-forest text-white text-xs font-semibold">
              До каталогу
            </Link>
            <Link to="/crm" className="px-6 py-2.5 rounded-full bg-caramel text-white text-xs font-semibold">
              Переглянути в CRM
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!cart) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-ink">Кошик порожній</h1>
        <p className="text-sm text-mutedtext">Оберіть бажаний тур у каталозі, щоб перейти до оформлення замовлення.</p>
        <Link to="/catalog" className="inline-block px-6 py-3 rounded-full bg-caramel text-white text-sm font-semibold">
          Перейти в каталог
        </Link>
      </div>
    );
  }

  const totalAmount = cart.tour.final_price * cart.touristsCount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await api.createBooking({
        tour_id: cart.tour.tour_id,
        first_name: firstName,
        last_name: lastName,
        phone,
        email,
        passport_latin_name: latinName || undefined,
        passport_number: passportNumber || undefined,
        birth_date: birthDate || undefined,
        tourists_count: cart.touristsCount,
        payment_method: paymentMethod,
      });
      setCreatedBookingId(res.booking.booking_id);
      clearCart();
    } catch (err: any) {
      setError(err.message || "Помилка оформлення бронювання");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8">
      <h1 className="text-3xl font-bold text-ink mb-6">Оформлення замовлення</h1>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* Крок 1: Контактні дані */}
          <div className="bg-ivory border border-sand rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-forest text-white text-xs font-bold flex items-center justify-center">
                1
              </span>
              <h2 className="font-bold text-ink">Контактні дані</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                required
                placeholder="Ім'я *"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm"
              />
              <input
                required
                placeholder="Прізвище *"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm"
              />
              <input
                required
                placeholder="Телефон (+380...) *"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm"
              />
              <input
                required
                type="email"
                placeholder="Email адреса *"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm"
              />
            </div>
          </div>

          {/* Крок 2: Дані туристів */}
          <div className="bg-ivory border border-sand rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-forest text-white text-xs font-bold flex items-center justify-center">
                2
              </span>
              <h2 className="font-bold text-ink">Дані туриста (для документів)</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                placeholder="Ім'я та прізвище латиницею (як у паспорті)"
                value={latinName}
                onChange={(e) => setLatinName(e.target.value)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm"
              />
              <input
                placeholder="Серія та номер закордонного паспорта"
                value={passportNumber}
                onChange={(e) => setPassportNumber(e.target.value)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm"
              />
              <div>
                <label className="block text-xs text-mutedtext mb-1">Дата народження</label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full px-4 py-2 rounded-xl border border-gray-200 bg-white text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-mutedtext mb-1">Кількість туристів</label>
                <input
                  type="number"
                  min={1}
                  max={cart.tour.available_seats}
                  value={cart.touristsCount}
                  onChange={(e) => updateTouristsCount(Number(e.target.value))}
                  className="w-full px-4 py-2 rounded-xl border border-gray-200 bg-white text-sm"
                />
              </div>
            </div>
          </div>

          {/* Крок 3: Спосіб оплати */}
          <div className="bg-ivory border border-sand rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-7 h-7 rounded-full bg-forest text-white text-xs font-bold flex items-center justify-center">
                3
              </span>
              <h2 className="font-bold text-ink">Спосіб оплати</h2>
            </div>

            {[
              { id: "card_online", title: "Оплата карткою онлайн (Visa / MasterCard)", sub: "Миттєва реєстрація платежу та статус «Оплачено»" },
              { id: "bank_transfer", title: "Безготівковий розрахунок", sub: "Виставлення рахунку на оплату протягом 24 годин" },
              { id: "office_cash", title: "Оплата в офісі (м. Тернопіль, вул. Руська, 36)", sub: "Бронювання фіксує місця, оплата при візиті" },
            ].map((opt) => (
              <label
                key={opt.id}
                className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer bg-white ${
                  paymentMethod === opt.id ? "border-caramel ring-1 ring-caramel" : "border-gray-200"
                }`}
              >
                <input
                  type="radio"
                  name="pm"
                  checked={paymentMethod === opt.id}
                  onChange={() => setPaymentMethod(opt.id as any)}
                  className="mt-1 accent-caramel"
                />
                <div>
                  <div className="text-sm font-semibold text-ink">{opt.title}</div>
                  <div className="text-xs text-mutedtext">{opt.sub}</div>
                </div>
              </label>
            ))}
          </div>

          {error && <div className="p-3 rounded-xl bg-red-50 text-discount text-sm font-medium">{error}</div>}
        </div>

        {/* Підсумок замовлення */}
        <div className="bg-ivory border border-sand rounded-3xl p-6 h-fit space-y-4">
          <div className="flex gap-3">
            <img src={cart.tour.image_url} alt={cart.tour.title} className="w-20 h-20 rounded-xl object-cover" />
            <div>
              <div className="font-bold text-sm text-ink">{cart.tour.title}</div>
              <div className="text-xs text-mutedtext mt-1">
                {cart.tour.city}, {cart.tour.country_name}
              </div>
            </div>
          </div>

          <div className="border-y border-sand py-3 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-mutedtext">Тривалість:</span>
              <span className="font-medium">{cart.tour.duration_nights} ночей</span>
            </div>
            <div className="flex justify-between">
              <span className="text-mutedtext">Дати:</span>
              <span className="font-medium">
                {formatShortDate(cart.tour.start_date)} — {formatShortDate(cart.tour.end_date)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-mutedtext">Кількість туристів:</span>
              <span className="font-medium">{cart.touristsCount} ос.</span>
            </div>
            <div className="flex justify-between">
              <span className="text-mutedtext">Переліт та трансфер:</span>
              <span className="font-medium text-forest">Включено</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-base font-bold text-ink">
            <span>Разом до сплати:</span>
            <span>{formatUAH(totalAmount)}</span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-full bg-caramel hover:bg-amberbtn text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {submitting ? "Обробка..." : "Підтвердити замовлення"}
          </button>
        </div>
      </form>
    </div>
  );
};