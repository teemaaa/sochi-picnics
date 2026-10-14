export interface User {
  id: number;
  telegram_id: string;
  username: string | null;
  full_name: string;
  avatar_url: string | null;
  city: string;
  niche: string | null;
  requests: string | null;
  offers: string | null;
  political_views: string | null;
  food_preferences: string;
  bath_preferences: string | null;
  has_car: number | boolean;
  car_district: string | null;
  car_capacity: number;
  pnc_balance: number;
  xp: number;
  level: string;
  is_vip: number | boolean;
  attendance_streak: number;
  onboarding_completed: number;
  role: 'user' | 'admin';
  created_at?: string;
  botUsername?: string;
}

export interface ClubEvent {
  id: number;
  title: string;
  category: 'bath' | 'breakfast' | 'mountain' | 'vip';
  category_name: string;
  date_time: string;
  location: string;
  description: string;
  speaker: string;
  image_url: string;
  badge: string;
  features: string[];
  std_price_rub: number;
  std_price_pnc: number;
  std_seats_total: number;
  std_seats_taken: number;
  std_seats_remaining: number;
  vip_price_rub: number;
  vip_price_pnc: number;
  vip_seats_total: number;
  vip_seats_taken: number;
  vip_seats_remaining: number;
  total_seats: number;
  total_remaining: number;
  is_booked?: boolean;
}

export interface Ride {
  id: number;
  event_id: number;
  driver_user_id: number;
  driver_name: string;
  driver_avatar: string;
  driver_username: string | null;
  driver_niche: string;
  departure_place: string;
  departure_time: string;
  seats_total: number;
  seats_available: number;
  comment: string;
  is_driver: boolean;
  is_passenger: boolean;
  passengers: Array<{
    id: number;
    full_name: string;
    avatar_url: string;
    username: string | null;
  }>;
}

export interface PncTransaction {
  id: number;
  user_id: number;
  amount: number;
  reason: string;
  type: string;
  created_at: string;
}

export interface Resident {
  id: number;
  telegram_id: string;
  username: string | null;
  full_name: string;
  avatar_url: string | null;
  city: string;
  niche: string;
  requests: string;
  offers: string;
  level: string;
  is_vip: boolean;
  has_car: boolean;
  car_district: string | null;
  is_saved: boolean;
  match_status: string | null;
  ai_score: number;
  match_reasons: string[];
  is_online: boolean;
}

export interface ShopItem {
  id: number;
  title: string;
  price_pnc: number;
  icon: string;
  category: 'merch' | 'ticket' | 'coupon';
  description: string;
  is_available: number;
}

export interface Achievement {
  id: string;
  title: string;
  icon: string;
  condition: string;
  current: number;
  target: number;
  isCompleted: boolean;
  isSecret?: boolean;
  reward: string;
}
