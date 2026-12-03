import type {
  AuditLogItem,
  BookingItem,
  ClientItem,
  Country,
  DashboardData,
  ReviewItem,
  Tour,
} from "./types";

export const API_BASE = "http://localhost:8000/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Помилка сервера" }));
    throw new Error(err.detail || "Помилка запиту до API");
  }
  return res.json();
}

export const api = {
    loginManager: (email: string, password: string) =>
    request<{ manager: { manager_id: number; full_name: string; email: string; department: string } }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  getCountries: () => request<Country[]>("/countries"),
  getManagers: () => request<any[]>("/managers"),
  getReviews: (limit = 3) => request<ReviewItem[]>(`/reviews?limit=${limit}`),
  getTours: (params?: Record<string, string | number | boolean | undefined>) => {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== "" && v !== false) qs.set(k, String(v));
      });
    }
    const query = qs.toString() ? `?${qs.toString()}` : "";
    return request<{ total: number; items: Tour[] }>(`/tours${query}`);
  },
  getTourById: (id: number) => request<Tour>(`/tours/${id}`),
  createTour: (body: Record<string, unknown>) =>
    request("/tours", { method: "POST", body: JSON.stringify(body) }),
  updateTour: (id: number, body: Record<string, unknown>) =>
    request(`/tours/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  archiveTour: (id: number) => request(`/tours/${id}`, { method: "DELETE" }),

  createBooking: (body: Record<string, unknown>) =>
    request<{ message: string; booking: any }>("/bookings", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getBookings: (params?: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== "") qs.set(k, String(v));
      });
    }
    const query = qs.toString() ? `?${qs.toString()}` : "";
    return request<{ total: number; items: BookingItem[] }>(`/bookings${query}`);
  },
  updateBookingStatus: (id: number, status: string) =>
    request(`/bookings/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  registerPayment: (id: number, amount: number, payment_method: string) =>
    request(`/bookings/${id}/pay`, {
      method: "POST",
      body: JSON.stringify({ amount, payment_method }),
    }),

  getClients: (search?: string) =>
    request<ClientItem[]>(`/clients${search ? `?search=${encodeURIComponent(search)}` : ""}`),
  getAuditLog: () => request<AuditLogItem[]>("/audit-log"),

  getDashboard: (dateFrom?: string, dateTo?: string) => {
    const qs = new URLSearchParams();
    if (dateFrom) qs.set("date_from", dateFrom);
    if (dateTo) qs.set("date_to", dateTo);
    const query = qs.toString() ? `?${qs.toString()}` : "";
    return request<DashboardData>(`/analytics/dashboard${query}`);
  },
  refreshDwh: () => request<{ message: string; facts_count: number }>("/analytics/refresh-dwh", { method: "POST" }),
  importToursFile: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${API_BASE}/analytics/import-tours`, { method: "POST", body: form });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Помилка імпорту" }));
      throw new Error(err.detail);
    }
    return res.json();
  },
};

export function formatUAH(val: number): string {
  return `${Math.round(val).toLocaleString("uk-UA")} грн`;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("uk-UA", { day: "2-digit", month: "short" });
}