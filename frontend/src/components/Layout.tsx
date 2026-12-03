import React, { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { BarChart3, Briefcase, LogIn, LogOut, Menu, Plane, ShoppingBag, X } from "lucide-react";
import { useTravelStore } from "../store";

const PUBLIC_NAV = [
  { to: "/catalog", label: "Каталог" },
  { to: "/hot-tours", label: "Гарячі тури" },
  { to: "/services", label: "Послуги" },
  { to: "/blog", label: "Блог" },
  { to: "/contacts", label: "Контакти" },
];

export const Layout: React.FC = () => {
  const navigate = useNavigate();
  const cart = useTravelStore((s) => s.cart);
  const managerUser = useTravelStore((s) => s.managerUser);
  const logoutManager = useTravelStore((s) => s.logoutManager);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [subEmail, setSubEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subEmail.trim()) return;
    setSubscribed(true);
    setSubEmail("");
    setTimeout(() => setSubscribed(false), 3500);
  };

  const handleLogout = () => {
    logoutManager();
    navigate("/");
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-sand">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 group">
            <span className="w-9 h-9 rounded-full bg-forest text-white flex items-center justify-center group-hover:bg-caramel transition-colors">
              <Plane className="w-4 h-4 -rotate-12" />
            </span>
            <span className="font-bold tracking-wider text-forest text-lg">TRAVEL GO</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
            {PUBLIC_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `transition-colors ${isActive ? "text-caramel font-semibold" : "text-ink/80 hover:text-caramel"}`
                }
              >
                {item.label}
              </NavLink>
            ))}

            {managerUser && (
              <>
                <span className="h-4 w-px bg-gray-200" />
                <NavLink
                  to="/crm"
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 transition-colors ${
                      isActive ? "text-caramel font-semibold" : "text-forest hover:text-caramel"
                    }`
                  }
                >
                  <Briefcase className="w-4 h-4" />
                  CRM
                </NavLink>
                <NavLink
                  to="/analytics"
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 transition-colors ${
                      isActive ? "text-caramel font-semibold" : "text-forest hover:text-caramel"
                    }`
                  }
                >
                  <BarChart3 className="w-4 h-4" />
                  Аналітика DWH
                </NavLink>
              </>
            )}
          </nav>

          <div className="flex items-center gap-2.5">
            {managerUser ? (
              <div className="hidden sm:flex items-center gap-2 bg-ivory border border-sand px-3 py-1.5 rounded-full">
                <span className="text-xs font-semibold text-forest">{managerUser.full_name}</span>
                <button
                  onClick={handleLogout}
                  title="Вийти з кабінету"
                  className="text-mutedtext hover:text-discount transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-sand bg-ivory hover:bg-sand text-forest text-xs font-semibold transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                Вхід
              </Link>
            )}

            <Link
              to="/checkout"
              className="inline-flex items-center gap-2 bg-forest hover:bg-forest/90 text-white text-sm font-medium px-4 py-2.5 rounded-full transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Кошик</span>
              <span className="w-5 h-5 rounded-full bg-caramel text-white text-xs font-bold flex items-center justify-center">
                {cart ? 1 : 0}
              </span>
            </Link>

            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-lg text-forest hover:bg-sand"
              aria-label="Меню"
            >
              {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden bg-forest text-white px-6 py-5 space-y-3">
            {PUBLIC_NAV.map((item) => (
              <Link key={item.to} to={item.to} onClick={() => setMobileOpen(false)} className="block py-1.5 text-sm hover:text-caramel">
                {item.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-white/15 space-y-2">
              {managerUser ? (
                <>
                  <Link to="/crm" onClick={() => setMobileOpen(false)} className="block py-1 text-sm text-star">
                    CRM Менеджера
                  </Link>
                  <Link to="/analytics" onClick={() => setMobileOpen(false)} className="block py-1 text-sm text-star">
                    Аналітика DWH
                  </Link>
                  <button
                    onClick={() => {
                      setMobileOpen(false);
                      handleLogout();
                    }}
                    className="block py-1 text-xs text-white/75"
                  >
                    Вийти ({managerUser.full_name})
                  </button>
                </>
              ) : (
                <Link to="/login" onClick={() => setMobileOpen(false)} className="block py-1 text-sm text-star">
                  Вхід для менеджера
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-forest text-white/85 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-7 h-7 rounded-full bg-white text-forest flex items-center justify-center">
                <Plane className="w-3.5 h-3.5 -rotate-12" />
              </span>
              <span className="font-bold tracking-wider text-white">TRAVEL GO</span>
            </div>
            <p className="text-xs leading-relaxed text-white/70">
              Сучасний сервіс для планування ваших ідеальних подорожей. Ми робимо світ ближчим, а відпочинок
              комфортнішим.
            </p>
            <p className="text-xs text-white/50 mt-5">© 2026 Travel Go. Всі права захищені.</p>
          </div>

          <div>
            <h4 className="font-semibold text-white text-sm mb-3">Компанія</h4>
            <ul className="space-y-2 text-xs text-white/75">
              <li><Link to="/catalog" className="hover:text-caramel">Каталог турів</Link></li>
              <li><Link to="/hot-tours" className="hover:text-caramel">Гарячі тури</Link></li>
              <li><Link to="/services" className="hover:text-caramel">Наші послуги</Link></li>
              <li><Link to="/blog" className="hover:text-caramel">Блог</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-white text-sm mb-3">Підтримка</h4>
            <ul className="space-y-2 text-xs text-white/75">
              <li><Link to="/contacts" className="hover:text-caramel">Зв'язатися з нами</Link></li>
              <li>
                <Link to={managerUser ? "/crm" : "/login"} className="hover:text-caramel">
                  {managerUser ? "Кабінет менеджера (CRM)" : "Вхід для персоналу"}
                </Link>
              </li>
              <li className="text-white/60">м. Тернопіль, вул. Руська, 36</li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-white text-sm mb-3">Розсилка гарячих турів</h4>
            <form onSubmit={handleSubscribe} className="space-y-2.5">
              <input
                type="email"
                required
                value={subEmail}
                onChange={(e) => setSubEmail(e.target.value)}
                placeholder="Введіть ваш email"
                className="w-full px-3.5 py-2 rounded-full bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/50 focus:outline-none focus:border-caramel"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-full bg-caramel hover:bg-amberbtn text-white text-xs font-semibold transition-colors"
              >
                Підписатися
              </button>
            </form>
            {subscribed && <p className="text-xs text-star mt-2">Дякуємо за підписку!</p>}
          </div>
        </div>
      </footer>
    </div>
  );
};