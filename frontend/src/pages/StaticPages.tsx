import React, { useState } from "react";
import { Clock, Mail, MapPin, Phone, ShieldCheck, Zap } from "lucide-react";
import { BLOG_POSTS, SERVICES_DATA } from "../staticContent";

export const ServicesPage: React.FC = () => {
  const [notice, setNotice] = useState("");
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-12">
      <h1 className="text-3xl font-bold text-ink text-center">Наші послуги</h1>

      {notice && (
        <div className="p-4 rounded-2xl bg-forest text-white text-sm text-center">{notice}</div>
      )}

      <div className="space-y-10">
        {SERVICES_DATA.map((srv, idx) => (
          <div
            key={srv.id}
            className={`grid grid-cols-1 md:grid-cols-2 gap-8 items-center ${
              idx % 2 === 1 ? "md:flex-row-reverse" : ""
            }`}
          >
            <div className={idx % 2 === 1 ? "md:order-2" : ""}>
              <img src={srv.img} alt={srv.title} className="w-full h-64 object-cover rounded-3xl" />
            </div>
            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-ink">{srv.title}</h2>
              <p className="text-sm text-mutedtext leading-relaxed">{srv.text}</p>
              <button
                onClick={() => setNotice(`Запит на послугу «${srv.title}» прийнято! Менеджер зв'яжеться з вами найближчим часом.`)}
                className="px-6 py-2.5 rounded-full bg-caramel hover:bg-amberbtn text-white text-xs font-semibold transition-colors"
              >
                {srv.cta}
              </button>
            </div>
          </div>
        ))}
      </div>

      <section className="text-center space-y-6 pt-6">
        <h2 className="text-2xl font-bold text-ink">Ми дбаємо про ваш комфорт</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-ivory border border-sand rounded-3xl p-8">
          <div className="space-y-2">
            <ShieldCheck className="w-8 h-8 text-caramel mx-auto" />
            <h3 className="font-bold text-sm">100% Безпека</h3>
            <p className="text-xs text-mutedtext">Ми співпрацюємо лише з перевіреними туроператорами та страховими.</p>
          </div>
          <div className="space-y-2">
            <Clock className="w-8 h-8 text-caramel mx-auto" />
            <h3 className="font-bold text-sm">Цілодобова підтримка</h3>
            <p className="text-xs text-mutedtext">Персональні менеджери на зв'язку 24/7 протягом усієї подорожі.</p>
          </div>
          <div className="space-y-2">
            <Zap className="w-8 h-8 text-caramel mx-auto" />
            <h3 className="font-bold text-sm">Швидке оформлення</h3>
            <p className="text-xs text-mutedtext">Онлайн-бронювання та електронний пакет документів за лічені хвилини.</p>
          </div>
        </div>
      </section>
    </div>
  );
};

export const BlogPage: React.FC = () => {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-12">
      {/* Головна стаття */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center bg-ivory border border-sand rounded-3xl p-6">
        <img
          src="https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=900&q=80"
          alt="Еко-подорожі"
          className="w-full h-64 object-cover rounded-2xl"
        />
        <div className="space-y-3">
          <span className="text-xs font-semibold text-caramel">Екотуризм · Поради</span>
          <h1 className="text-2xl font-bold text-ink">Як подорожувати без шкоди для довкілля: 10 золотих правил</h1>
          <p className="text-sm text-mutedtext leading-relaxed">
            Світ відкриває перед нами неймовірні горизонти, проте кожен наш крок залишає слід. Дізнайтеся, як зробити
            подорожі свідомими: обирати еко-готелі, підтримувати локальні спільноти та зменшувати вуглецевий слід.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {BLOG_POSTS.map((post) => (
          <article key={post.id} className="bg-white border border-sand rounded-2xl overflow-hidden flex flex-col">
            <img src={post.img} alt={post.title} className="h-44 w-full object-cover" />
            <div className="p-4 flex-1 flex flex-col">
              <h3 className="font-bold text-sm text-ink mb-2">{post.title}</h3>
              <p className="text-xs text-mutedtext flex-1">{post.excerpt}</p>
              <span className="text-[11px] text-caramel mt-3">{post.date}</span>
            </div>
          </article>
        ))}
      </section>

      <section className="bg-ivory border border-sand rounded-3xl p-8 text-center max-w-2xl mx-auto">
        <h2 className="text-xl font-bold text-ink mb-2">Підпишіться на наші новини</h2>
        <p className="text-xs text-mutedtext mb-4">Отримуйте найкращі статті та гарячі пропозиції раз на тиждень</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setDone(true);
            setEmail("");
          }}
          className="flex flex-col sm:flex-row gap-2 max-w-md mx-auto"
        >
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Введіть ваш email"
            className="flex-1 px-4 py-2.5 rounded-full border border-gray-200 text-xs bg-white"
          />
          <button className="px-6 py-2.5 rounded-full bg-caramel text-white text-xs font-semibold">
            Підписатися
          </button>
        </form>
        {done && <p className="text-xs text-forest font-semibold mt-3">Дякуємо за підписку!</p>}
      </section>
    </div>
  );
};

export const ContactsPage: React.FC = () => {
  const [sent, setSent] = useState(false);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 space-y-10">
      <h1 className="text-3xl font-bold text-ink">Зв'яжіться з нами</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-5">
          <div className="flex items-start gap-4 p-4 rounded-2xl bg-ivory border border-sand">
            <Phone className="w-5 h-5 text-caramel mt-0.5" />
            <div>
              <div className="text-xs text-mutedtext">Телефон</div>
              <div className="font-semibold text-sm text-ink">+38 (067) 000 00 00</div>
            </div>
          </div>
          <div className="flex items-start gap-4 p-4 rounded-2xl bg-ivory border border-sand">
            <Mail className="w-5 h-5 text-caramel mt-0.5" />
            <div>
              <div className="text-xs text-mutedtext">Email</div>
              <div className="font-semibold text-sm text-ink">hello@travelgo.com</div>
            </div>
          </div>
          <div className="flex items-start gap-4 p-4 rounded-2xl bg-ivory border border-sand">
            <MapPin className="w-5 h-5 text-caramel mt-0.5" />
            <div>
              <div className="text-xs text-mutedtext">Адреса офісу</div>
              <div className="font-semibold text-sm text-ink">м. Тернопіль, вул. Руська, 36</div>
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
          }}
          className="bg-ivory border border-sand rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-bold text-ink">Зворотний зв'язок</h2>
          <input required placeholder="Ваше ім'я" className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm" />
          <input required type="email" placeholder="Ваш Email" className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm" />
          <textarea rows={3} placeholder="Ваше запитання..." className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm" />
          <button className="w-full py-2.5 rounded-full bg-forest hover:bg-forest/90 text-white text-sm font-semibold">
            Надіслати
          </button>
          {sent && <p className="text-xs text-forest font-semibold">Повідомлення надіслано! Очікуйте на відповідь.</p>}
        </form>
      </div>

      <div className="rounded-3xl overflow-hidden border border-sand h-72">
        <iframe
          title="Офіс TRAVEL GO Тернопіль"
          src="https://www.openstreetmap.org/export/embed.html?bbox=25.586%2C49.548%2C25.602%2C49.556&layer=mapnik&marker=49.5523%2C25.5945"
          className="w-full h-full border-0"
        />
      </div>
    </div>
  );
};