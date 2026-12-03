import { create } from "zustand";
import type { Tour } from "./types";

export interface ManagerUser {
  manager_id: number;
  full_name: string;
  email: string;
  department: string;
}

interface CartItem {
  tour: Tour;
  touristsCount: number;
}

interface FilterState {
  countryIds: number[];
  tourTypes: string[];
  category: string;
  allInclusive: boolean;
  hasSpa: boolean;
  hasTransfer: boolean;
  hasAquapark: boolean;
  minPrice: string;
  maxPrice: string;
  sortBy: "popular" | "price_asc" | "price_desc" | "rating" | "discount";
}

interface TravelStore {
  cart: CartItem | null;
  filters: FilterState;
  managerUser: ManagerUser | null;
  setCart: (tour: Tour, touristsCount?: number) => void;
  updateTouristsCount: (count: number) => void;
  clearCart: () => void;
  setFilters: (patch: Partial<FilterState>) => void;
  resetFilters: () => void;
  setManagerUser: (user: ManagerUser) => void;
  logoutManager: () => void;
}

const DEFAULT_FILTERS: FilterState = {
  countryIds: [],
  tourTypes: [],
  category: "",
  allInclusive: false,
  hasSpa: false,
  hasTransfer: false,
  hasAquapark: false,
  minPrice: "",
  maxPrice: "",
  sortBy: "popular",
};

function loadSavedManager(): ManagerUser | null {
  try {
    const raw = localStorage.getItem("travelgo_manager");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const useTravelStore = create<TravelStore>((set) => ({
  cart: null,
  filters: DEFAULT_FILTERS,
  managerUser: loadSavedManager(),
  setCart: (tour, touristsCount = 2) => set({ cart: { tour, touristsCount } }),
  updateTouristsCount: (count) =>
    set((state) =>
      state.cart ? { cart: { ...state.cart, touristsCount: Math.max(1, Math.min(20, count)) } } : state
    ),
  clearCart: () => set({ cart: null }),
  setFilters: (patch) => set((state) => ({ filters: { ...state.filters, ...patch } })),
  resetFilters: () => set({ filters: DEFAULT_FILTERS }),
  setManagerUser: (user) => {
    localStorage.setItem("travelgo_manager", JSON.stringify(user));
    set({ managerUser: user });
  },
  logoutManager: () => {
    localStorage.removeItem("travelgo_manager");
    set({ managerUser: null });
  },
}));