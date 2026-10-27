export interface User {
  id: number;
  telegram_id: string;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  full_name: string;
  avatar_url: string | null;
  niche: string | null;
  requests: string | null;
  offers: string | null;
  contact: string | null;
  bonus_balance: number;
  status_1: number | boolean;
  status_2: number | boolean;
  status_3: number | boolean;
  status_network_master?: number | boolean;
  attendance_streak: number;
  total_attended_baths: number;
  has_paid_visit?: number;
  has_car?: number | boolean;
  car_status?: 'driver' | 'passenger' | 'none';
  car_details?: string | null;
  in_discipline_game?: number | boolean;
  ready_for_podcast?: number | boolean;
  notifications_enabled?: number | boolean;
  onboarding_completed: number;
  role: 'user' | 'moderator' | 'admin';
  created_at?: string;
  botUsername?: string;
}

export interface Attendee {
  booking_id: number;
  user_id: number;
  first_name?: string;
  last_name?: string;
  full_name: string;
  avatar_url: string | null;
  niche: string | null;
  status_1: number | boolean;
  status_2: number | boolean;
  status_3: number | boolean;
  status_network_master?: number | boolean;
  username: string | null;
  contact: string | null;
  has_car?: number | boolean;
  car_status?: 'driver' | 'passenger' | 'none';
  car_details?: string | null;
  in_discipline_game?: number | boolean;
  ready_for_podcast?: number | boolean;
  payment_method?: string;
}

export interface AnalyticsData {
  period: string;
  chartFormat: string;
  revenueRub: number;
  revenuePnc: number;
  totalBookings: number;
  totalVisits: number;
  uniqueVisitors: number;
  newUsers: number;
  conversionRate: number;
  chartData: Array<{ label: string; views: number; revenue: number }>;
}

export interface StatsSummaryResponse {
  totalUsersCount: number;
  completedResidentsCount: number;
}

export interface PicnicEvent {
  id: number;
  title: string;
  date: string;
  time: string;
  location: string;
  description: string;
  capacity: number;
  price_rub: number;
  sbp_phone: string;
  sbp_bank: string;
  sbp_recipient: string;
  confirmed_count: number;
  seats_available: number;
  user_booking_status: 'confirmed' | 'pending_verification' | 'rejected' | null;
  is_user_booked: boolean;
  attendees: Attendee[];
  raffle_winner?: {
    id: number;
    full_name: string;
    first_name?: string;
    last_name?: string;
    avatar_url: string | null;
    niche: string | null;
    next_event_date?: string | null;
    next_event_title?: string | null;
  } | null;
}

export interface BookingAdminItem {
  id: number;
  event_id: number;
  user_id: number;
  user_name: string;
  user_contact: string;
  user_username: string | null;
  avatar_url: string | null;
  event_title: string;
  event_date: string;
  event_price: number;
  payment_method: string;
  receipt_url: string | null;
  status: 'pending_verification' | 'pending' | 'confirmed' | 'rejected';
  ticket_count?: number;
  amount_rub?: number;
  second_guest_name?: string | null;
  rejection_reason?: string | null;
  created_at: string;
}

export interface ReferralItem {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  niche: string;
  avatar_url: string | null;
  username?: string | null;
  contact?: string | null;
  created_at: string;
}

export interface BonusTransaction {
  id: number;
  amount: number;
  reason: string;
  type: string;
  created_at: string;
}

export interface InviteeStat {
  id: number;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  created_at: string;
  onboarding_completed: number;
  has_paid_visit: number;
  has_paid: boolean;
  confirmed_bookings_count: number;
}

export interface InviterStat {
  id: number;
  full_name: string;
  username: string | null;
  avatar_url: string | null;
  bonus_balance: number;
  contact: string | null;
  invitees_count: number;
  invitees: InviteeStat[];
}

export interface ReferralStatsResponse {
  total_invites: number;
  paying_referrals: number;
  inviters: InviterStat[];
}

export interface Review {
  id: number;
  user_id: number;
  author_name: string;
  author_avatar: string | null;
  author_niche: string | null;
  author_username: string | null;
  text: string;
  photo_url: string | null;
  created_at: string;
}

export interface PhotoItem {
  id: number;
  user_id: number;
  author_name?: string;
  author_avatar?: string | null;
  author_niche?: string | null;
  author_username?: string | null;
  photo_url: string;
  caption?: string | null;
  is_public: number | boolean;
  created_at: string;
}

export interface UserFolder {
  id: number;
  owner_user_id: number | null;
  name: string;
  color: string;
  is_admin: number | boolean;
  member_count: number;
  created_at: string;
}

export interface FolderMember {
  membership_id: number;
  folder_id: number;
  user_id: number;
  full_name: string;
  avatar_url: string | null;
  niche: string | null;
  contact: string | null;
  username: string | null;
  note: string | null;
  status_1: number | boolean;
  status_2: number | boolean;
  status_3: number | boolean;
  in_discipline_game: number | boolean;
  has_car: number | boolean;
  car_status: string | null;
}
