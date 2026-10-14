import { User, ClubEvent, Ride, Resident, PncTransaction } from '../types.js';

const API_BASE = '/api';

class ApiClient {
  private currentUserId: number = 1;

  setUserId(id: number) {
    this.currentUserId = id;
    localStorage.setItem('picnics_user_id', id.toString());
  }

  getUserId(): number {
    const saved = localStorage.getItem('picnics_user_id');
    if (saved) return parseInt(saved, 10);
    return this.currentUserId;
  }

  private getHeaders(): HeadersInit {
    return {
      'Content-Type': 'application/json',
      'x-user-id': this.getUserId().toString(),
    };
  }

  // Auth
  async loginTelegram(initData: string, demoUserId?: number): Promise<{ user: User; token: string }> {
    const res = await fetch(`${API_BASE}/auth/telegram`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData, demoUserId }),
    });
    if (!res.ok) throw new Error('Auth failed');
    const data = await res.json();
    this.setUserId(data.user.id);
    return data;
  }

  async getMe(): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: this.getHeaders(),
    });
    if (!res.ok) throw new Error('Failed to fetch user');
    return res.json();
  }

  async getDemoUsers(): Promise<User[]> {
    const res = await fetch(`${API_BASE}/auth/demo-users`);
    return res.json();
  }

  // Onboarding
  async completeOnboarding(data: any): Promise<{ success: boolean; user: User; bonusAwarded: number }> {
    const res = await fetch(`${API_BASE}/onboarding/complete`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to complete onboarding');
    }
    return res.json();
  }

  // Events
  async getEvents(category?: string): Promise<ClubEvent[]> {
    const url = category && category !== 'all' ? `${API_BASE}/events?category=${category}` : `${API_BASE}/events`;
    const res = await fetch(url, { headers: this.getHeaders() });
    return res.json();
  }

  async getEvent(id: number): Promise<any> {
    const res = await fetch(`${API_BASE}/events/${id}`, { headers: this.getHeaders() });
    if (!res.ok) throw new Error('Event not found');
    return res.json();
  }

  // Bookings
  async bookTicket(data: {
    eventId: number;
    ticketType: 'standard' | 'vip';
    quantity: number;
    usePncDiscount: boolean;
    paymentMethod: 'card' | 'prodamus' | 'pnc';
  }): Promise<any> {
    const res = await fetch(`${API_BASE}/bookings`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Booking failed');
    }
    return res.json();
  }

  async getMyBookings(): Promise<any[]> {
    const res = await fetch(`${API_BASE}/bookings/my`, { headers: this.getHeaders() });
    return res.json();
  }

  // Rides / Carpooling
  async getRides(eventId: number): Promise<Ride[]> {
    const res = await fetch(`${API_BASE}/rides?eventId=${eventId}`, { headers: this.getHeaders() });
    return res.json();
  }

  async createRide(data: {
    eventId: number;
    departurePlace: string;
    departureTime: string;
    seatsTotal: number;
    comment: string;
  }): Promise<any> {
    const res = await fetch(`${API_BASE}/rides`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to create ride');
    return res.json();
  }

  async joinRide(rideId: number): Promise<any> {
    const res = await fetch(`${API_BASE}/rides/${rideId}/join`, {
      method: 'POST',
      headers: this.getHeaders(),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to join ride');
    }
    return res.json();
  }

  // Networking
  async getResidents(params?: { search?: string; niche?: string; location?: string; filter?: string }): Promise<Resident[]> {
    const query = new URLSearchParams(params as any).toString();
    const res = await fetch(`${API_BASE}/networking/residents?${query}`, { headers: this.getHeaders() });
    return res.json();
  }

  async getAiMatches(): Promise<any[]> {
    const res = await fetch(`${API_BASE}/networking/ai-matches`, { headers: this.getHeaders() });
    return res.json();
  }

  async sendMatchRequest(targetUserId: number): Promise<any> {
    const res = await fetch(`${API_BASE}/networking/match-request`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ targetUserId }),
    });
    return res.json();
  }

  async toggleSaveContact(targetUserId: number): Promise<any> {
    const res = await fetch(`${API_BASE}/networking/save-contact`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ targetUserId }),
    });
    return res.json();
  }

  // Profile
  async getProfile(): Promise<any> {
    const res = await fetch(`${API_BASE}/profile/details`, { headers: this.getHeaders() });
    return res.json();
  }

  async updateProfile(data: any): Promise<any> {
    const res = await fetch(`${API_BASE}/profile/update`, {
      method: 'PUT',
      headers: this.getHeaders(),
      body: JSON.stringify(data),
    });
    return res.json();
  }

  // Admin
  async getAdminOverview(): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/overview`, { headers: this.getHeaders() });
    if (!res.ok) throw new Error('Forbidden');
    return res.json();
  }

  async getAdminEventsStats(): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/events-stats`, { headers: this.getHeaders() });
    return res.json();
  }

  async createAdminEvent(data: any): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/events`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify(data),
    });
    return res.json();
  }

  async getAdminEventSummary(id: number): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/events/${id}/summary`, { headers: this.getHeaders() });
    return res.json();
  }

  async getAdminResidents(params?: { search?: string; filter?: string }): Promise<any> {
    const query = new URLSearchParams(params as any).toString();
    const res = await fetch(`${API_BASE}/admin/residents?${query}`, { headers: this.getHeaders() });
    return res.json();
  }

  async adjustAdminPnc(targetUserId: number, amount: number, reason: string): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/residents/${targetUserId}/pnc`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ amount, reason }),
    });
    return res.json();
  }

  async toggleAdminVip(targetUserId: number): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/residents/${targetUserId}/toggle-vip`, {
      method: 'POST',
      headers: this.getHeaders(),
    });
    return res.json();
  }

  async markAttendance(targetUserId: number, eventId?: number): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/residents/${targetUserId}/mark-attendance`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ eventId }),
    });
    return res.json();
  }

  async getAdminNetworkingStats(): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/networking-stats`, { headers: this.getHeaders() });
    return res.json();
  }

  // Shop & Gamification
  async getShopItems(): Promise<any[]> {
    const res = await fetch(`${API_BASE}/shop/items`, { headers: this.getHeaders() });
    return res.json();
  }

  async purchaseShopItem(itemId: number): Promise<any> {
    const res = await fetch(`${API_BASE}/shop/purchase`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ itemId }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to purchase item');
    }
    return res.json();
  }

  async getGamification(): Promise<any> {
    const res = await fetch(`${API_BASE}/shop/gamification`, { headers: this.getHeaders() });
    return res.json();
  }

  async leaveReview(reviewText: string, rating: number = 5): Promise<any> {
    const res = await fetch(`${API_BASE}/profile/leave-review`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ reviewText, rating }),
    });
    if (!res.ok) throw new Error('Failed to submit review');
    return res.json();
  }

  async sendAdminBroadcast(text: string, eventId?: number): Promise<any> {
    const res = await fetch(`${API_BASE}/admin/broadcast`, {
      method: 'POST',
      headers: this.getHeaders(),
      body: JSON.stringify({ text, eventId }),
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Failed to send broadcast');
    }
    return res.json();
  }

  async getConfig(): Promise<any> {
    const res = await fetch(`${API_BASE}/auth/config`);
    return res.json();
  }
}

export const api = new ApiClient();
