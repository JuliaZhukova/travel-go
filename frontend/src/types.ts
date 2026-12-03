export interface Country {
  country_id: number;
  name: string;
  iso_code: string;
  region: string;
  visa_required: boolean;
  active_tours_count: number;
}

export interface ReviewItem {
  review_id: number;
  rating: number;
  comment: string;
  created_at: string;
  client_name: string;
  tour_title?: string;
  country_name?: string;
}

export interface Tour {
  tour_id: number;
  country_id: number;
  country_name: string;
  region: string;
  title: string;
  city: string;
  hotel_name: string;
  tour_type: "Екскурсійний" | "Пляжний" | "Сімейний" | "Пригодницький";
  category: "Пляжні" | "Гірські" | "Екскурсії" | "Екопохід" | "Круїзи" | "Євротур" | "Йога-тур";
  meal_plan: string;
  departure_city: string;
  start_date: string;
  end_date: string;
  duration_nights: number;
  base_price: number;
  discount_percent: number;
  final_price: number;
  total_seats: number;
  available_seats: number;
  all_inclusive: boolean;
  has_spa: boolean;
  has_transfer: boolean;
  has_aquapark: boolean;
  is_hot: boolean;
  image_url: string;
  description: string;
  is_active: boolean;
  avg_rating: number;
  reviews_count: number;
  bookings_count?: number;
  visa_required?: boolean;
  reviews?: ReviewItem[];
}

export interface BookingItem {
  booking_id: number;
  booking_date: string;
  tourists_count: number;
  unit_price: number;
  total_amount: number;
  payment_method: string;
  status: "pending" | "confirmed" | "paid" | "cancelled" | "completed";
  notes?: string;
  tour_id: number;
  tour_title: string;
  country_name: string;
  client_id: number;
  client_name: string;
  client_phone: string;
  client_email: string;
  manager_id?: number;
  manager_name?: string;
  paid_amount: number;
}

export interface ClientItem {
  client_id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  birth_date?: string;
  created_at: string;
  bookings_count: number;
  lifetime_value: number;
}

export interface AuditLogItem {
  log_id: number;
  table_name: string;
  record_id: number;
  action_type: string;
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  changed_by: string;
  changed_at: string;
}

export interface DashboardData {
  source_mode: string;
  kpi: {
    total_bookings: number;
    paid_bookings: number;
    cancelled_bookings: number;
    total_revenue: number;
    avg_check: number;
    conversion_rate: number;
    cancellation_rate: number;
  };
  monthly_dynamics: {
    year: number;
    month: number;
    period_label: string;
    month_name_uk: string;
    season: string;
    total_bookings: number;
    paid_bookings: number;
    cancelled_bookings: number;
    total_tourists: number;
    revenue: number;
    avg_check: number;
    conversion_rate: number;
    ytd_revenue: number;
    mom_growth_pct: number | null;
  }[];
  top_destinations: {
    revenue_rank: number;
    country_id: number;
    country_name: string;
    region: string;
    total_bookings: number;
    paid_bookings: number;
    total_tourists: number;
    total_revenue: number;
    avg_check: number;
    revenue_share_pct: number;
  }[];
  manager_performance: {
    efficiency_rank: number;
    manager_id: number;
    full_name: string;
    department: string;
    commission_rate: number;
    total_bookings: number;
    paid_bookings: number;
    cancelled_bookings: number;
    conversion_rate: number;
    total_revenue: number;
    total_commission: number;
    avg_check: number;
  }[];
  status_distribution: {
    booking_status: string;
    bookings_count: number;
    total_gross_amount: number;
    total_paid_amount: number;
    share_pct: number;
  }[];
  metadata_catalog: {
    metadata_id: number;
    schema_name: string;
    object_name: string;
    object_type: string;
    source_system: string;
    granularity: string;
    business_desc: string;
    refresh_strategy: string;
    last_refreshed_at: string;
    row_count: number;
  }[];
}