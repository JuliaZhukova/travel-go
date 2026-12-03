import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, Plane } from "lucide-react";
import { api } from "../api";
import { useTravelStore } from "../store";

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const setManagerUser = useTravelStore((s) => s.setManagerUser);

  const [email, setEmail] = useState("i.kovalenko@travelgo.com");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await api.loginManager(email, password);
      setManagerUser(res.manager);
      navigate("/crm");
    } catch (err: any) {
      setError(err.message || "Помилка авторизації");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-ivory border border-sand rounded-3xl p-8 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-forest text-white flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-bold text-ink">Вхід для персоналу</h1>
          <p className="text-xs text-mutedtext">
            Доступ до CRM-панелі менеджера та модуля аналітики ефективності продажів (DWH)
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Робочий Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="i.kovalenko@travelgo.com"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">Пароль</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Введіть пароль"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm"
            />
          </div>

          {error && <div className="p-3 rounded-xl bg-red-50 text-discount text-xs font-medium">{error}</div>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-full bg-forest hover:bg-caramel text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {loading ? "Перевірка..." : "Увійти в кабінет"}
          </button>
        </form>

        <div className="p-4 rounded-2xl bg-white border border-sand text-xs space-y-1.5">
          <div className="font-semibold text-forest flex items-center gap-1.5">
            <Plane className="w-3.5 h-3.5 text-caramel" />
            Демо-доступ менеджера (з таблиці oltp.managers):
          </div>
          <div className="text-mutedtext">
            Email: <strong className="text-ink">i.kovalenko@travelgo.com</strong>
          </div>
          <div className="text-mutedtext">
            Пароль: <strong className="text-ink">travel2026</strong>
          </div>
          <button
            type="button"
            onClick={() => {
              setEmail("i.kovalenko@travelgo.com");
              setPassword("travel2026");
            }}
            className="mt-1 text-caramel font-semibold hover:underline"
          >
            Заповнити автоматично
          </button>
        </div>
      </div>
    </div>
  );
};