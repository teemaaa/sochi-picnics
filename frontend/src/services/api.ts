import { User, PicnicEvent, BookingAdminItem, ReferralItem, BonusTransaction, ReferralStatsResponse } from '../types';

const API_BASE = '/api';

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const storedUser = localStorage.getItem('picnics_user');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {})
  };

  if (storedUser) {
    try {
      const user = JSON.parse(storedUser);
      if (user.id) headers['x-user-id'] = String(user.id);
      if (user.username) headers['x-username'] = user.username;
      if (user.role) headers['x-user-role'] = user.role;
    } catch {}
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error: any = new Error(data?.error || `HTTP error ${response.status}`);
    error.response = { data, status: response.status };
    throw error;
  }

  return data as T;
}

export const api = {
  // Auth
  async getAuthMe(payload?: { initData?: string; telegram_id?: string; auth_tg_id?: string; username?: string }) {
    return request<{ user: User | null; botUsername: string; token?: string; isWebVisitor?: boolean }>('/auth/me', {
      method: 'POST',
      body: JSON.stringify(payload || {})
    });
  },

  async webLogin(contact: string) {
    return request<{ user: User; botUsername: string; token: string }>('/auth/web-login', {
      method: 'POST',
      body: JSON.stringify({ contact })
    });
  },

  async getConfig() {
    return request<{
      botUsername: string;
      appUrl: string;
      sbp_phone: string;
      sbp_bank: string;
      sbp_recipient: string;
      adminUsernames: string[];
    }>('/auth/config', {
      method: 'GET'
    });
  },

  // Onboarding
  async completeOnboarding(data: {
    userId: number;
    first_name: string;
    last_name: string;
    niche: string;
    requests: string;
    offers: string;
    contact: string;
  }) {
    return request<{ success: boolean; user: User }>('/onboarding/complete', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Events & Dates
  async getUpcomingEvents(userId?: number) {
    const query = userId ? `?userId=${userId}` : '';
    return request<{ events: PicnicEvent[] }>(`/events/upcoming${query}`, {
      method: 'GET'
    });
  },

  // Bookings & Payments
  async uploadReceipt(imageBase64: string, filename?: string) {
    return request<{ success: boolean; receipt_url: string }>('/bookings/upload-receipt', {
      method: 'POST',
      body: JSON.stringify({ imageBase64, filename })
    });
  },

  async createBooking(data: {
    eventId: number;
    userId: number;
    paymentMethod: 'sbp' | 'bonus_1000';
    receiptUrl?: string;
  }) {
    return request<{ success: boolean; message: string; booking: any }>('/bookings/create', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Networking (Все участники)
  async getResidents(search?: string) {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return request<{ residents: User[] }>(`/networking/residents${query}`, {
      method: 'GET'
    });
  },

  // Profile
  async getProfile(userId: number) {
    return request<{
      user: User;
      referrals: ReferralItem[];
      transactions: BonusTransaction[];
      referralLinks: { telegram: string; web: string };
    }>(`/profile/me?userId=${userId}`, {
      method: 'GET'
    });
  },

  async updateProfile(data: {
    userId: number;
    first_name?: string;
    last_name?: string;
    niche?: string;
    requests?: string;
    offers?: string;
    contact?: string;
  }) {
    return request<{ success: boolean; user: User }>('/profile/update', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  // Admin Panel
  async adminGetBookings() {
    return request<{ bookings: BookingAdminItem[] }>('/admin/bookings', {
      method: 'GET'
    });
  },

  async adminApproveBooking(bookingId: number) {
    return request<{ success: boolean; message: string }>(`/admin/bookings/${bookingId}/approve`, {
      method: 'POST'
    });
  },

  async adminRejectBooking(bookingId: number) {
    return request<{ success: boolean; message: string }>(`/admin/bookings/${bookingId}/reject`, {
      method: 'POST'
    });
  },

  async adminGetEvents() {
    return request<{ events: any[] }>('/admin/events', {
      method: 'GET'
    });
  },

  async adminCreateEvent(data: any) {
    return request<{ success: boolean; event: any }>('/admin/events', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async adminUpdateEvent(id: number, data: any) {
    return request<{ success: boolean; event: any }>(`/admin/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  async adminDeleteEvent(id: number) {
    return request<{ success: boolean }>(`/admin/events/${id}`, {
      method: 'DELETE'
    });
  },

  async adminRunRaffle(eventId: number) {
    return request<{
      success: boolean;
      winner: User;
      nextEvent: any;
      message: string;
    }>(`/admin/events/${eventId}/raffle`, {
      method: 'POST'
    });
  },

  async adminGetUsers() {
    return request<{ users: User[] }>('/admin/users', {
      method: 'GET'
    });
  },

  async adminAdjustBonus(userId: number, amount: number, reason?: string) {
    return request<{ success: boolean; user: User }>(`/admin/users/${userId}/adjust-bonus`, {
      method: 'POST',
      body: JSON.stringify({ amount, reason })
    });
  },

  async adminGetReferralStats() {
    return request<ReferralStatsResponse>('/admin/referrals-stats', {
      method: 'GET'
    });
  },

  async getResident(id: number) {
    return request<{ resident: User }>(`/networking/resident/${id}`, {
      method: 'GET'
    });
  }
};
