import {
  User, PicnicEvent, BookingAdminItem, ReferralItem, BonusTransaction,
  ReferralStatsResponse, Review, PhotoItem, UserFolder, FolderMember
} from '../types';

function getApiBase(): string {
  if (typeof window !== 'undefined') {
    const path = window.location.pathname.toLowerCase();
    if (path.includes('/pikniki_sochi')) {
      return '/Pikniki_Sochi/api';
    }
  }
  return '/api';
}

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

  const response = await fetch(`${getApiBase()}${endpoint}`, {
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
  async getAuthMe(payload?: { initData?: string; telegram_id?: string; auth_tg_id?: string; username?: string; referrerId?: number }) {
    return request<{ user: User | null; botUsername: string; token?: string; isWebVisitor?: boolean }>('/auth/me', {
      method: 'POST',
      body: JSON.stringify(payload || {})
    });
  },

  async webLogin(contact: string, referrerId?: number) {
    return request<{ user: User; botUsername: string; token: string }>('/auth/web-login', {
      method: 'POST',
      body: JSON.stringify({ contact, referrerId })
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
    has_car?: boolean | number;
    car_status?: string;
    car_details?: string;
    ready_for_podcast?: boolean | number;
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
    ticketCount?: number;
    secondGuestUserId?: number;
    secondGuestName?: string;
  }) {
    return request<{ success: boolean; message: string; booking: any }>('/bookings/create', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Networking (Все участники)
  async getResidents(search?: string, carOnly?: boolean, podcastOnly?: boolean, folderId?: number | null) {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (carOnly) params.set('carOnly', 'true');
    if (podcastOnly) params.set('podcastOnly', 'true');
    if (folderId) params.set('folderId', String(folderId));
    const query = params.toString() ? `?${params.toString()}` : '';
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
    has_car?: boolean;
    car_status?: string;
    car_details?: string;
    ready_for_podcast?: boolean | number;
    notifications_enabled?: boolean | number;
  }) {
    return request<{ success: boolean; user: User }>('/profile/update', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  // Reviews & Photos
  async getReviews() {
    return request<{ reviews: Review[] }>('/reviews', { method: 'GET' });
  },

  async addReview(data: { userId: number; text: string; photoUrl?: string; photoBase64?: string }) {
    return request<{ success: boolean; review: Review }>('/reviews', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async deleteReview(reviewId: number, userId: number) {
    return request<{ success: boolean }>('/reviews/' + reviewId, {
      method: 'DELETE',
      body: JSON.stringify({ userId })
    });
  },

  async getPhotos() {
    return request<{ photos: PhotoItem[] }>('/photos', { method: 'GET' });
  },

  async getMyPhotos(userId: number) {
    return request<{ photos: PhotoItem[] }>('/photos/my?userId=' + userId, { method: 'GET' });
  },

  async uploadPhoto(data: { userId: number; imageBase64: string; caption?: string; is_public?: boolean | number }) {
    return request<{ success: boolean; photo: PhotoItem }>('/photos/upload', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async togglePhotoVisibility(photoId: number, userId: number, is_public: boolean | number) {
    return request<{ success: boolean; is_public: number }>('/photos/' + photoId + '/visibility', {
      method: 'PUT',
      body: JSON.stringify({ userId, is_public })
    });
  },

  async deletePhoto(photoId: number, userId: number) {
    return request<{ success: boolean }>('/photos/' + photoId, {
      method: 'DELETE',
      body: JSON.stringify({ userId })
    });
  },

  // Folders & Personal Notes
  async getFolders(userId?: number) {
    const q = userId ? '?userId=' + userId : '';
    const res = await request<{ personalFolders: UserFolder[]; adminFolders: UserFolder[] }>('/folders' + q, { method: 'GET' });
    const p = res.personalFolders || [];
    const a = res.adminFolders || [];
    return {
      personalFolders: p,
      adminFolders: a,
      folders: [...p, ...a]
    };
  },

  async createFolder(dataOrUserId: { userId?: number; name: string; color?: string; is_admin?: boolean | number } | number, name?: string) {
    const body = typeof dataOrUserId === 'number' 
      ? { userId: dataOrUserId, name: name || '' }
      : dataOrUserId;
    return request<{ success: boolean; folder: UserFolder }>('/folders', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  },

  async deleteFolder(folderId: number, userId?: number) {
    return request<{ success: boolean }>('/folders/' + folderId, {
      method: 'DELETE',
      body: JSON.stringify({ userId })
    });
  },

  async getFolderMembers(folderId: number) {
    return request<{ members: FolderMember[] }>('/folders/' + folderId + '/members', { method: 'GET' });
  },

  async addFolderMember(folderIdOrData: { folderId: number; targetUserId: number; note?: string } | number, targetUserId?: number, note?: string) {
    const body = typeof folderIdOrData === 'number'
      ? { folderId: folderIdOrData, targetUserId: targetUserId!, note }
      : folderIdOrData;
    return request<{ success: boolean }>('/folders/member', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  },

  async removeFolderMember(folderId: number, targetUserId: number) {
    return request<{ success: boolean }>('/folders/member', {
      method: 'DELETE',
      body: JSON.stringify({ folderId, targetUserId })
    });
  },

  async getUserMemberships(userId: number, targetUserId: number) {
    const res = await request<{
      memberships: Array<{ folder_id: number; note: string | null; folder_name: string; folder_color: string; is_admin: number }>;
      personalNote: string;
    }>('/folders/user-memberships?userId=' + userId + '&targetUserId=' + targetUserId, { method: 'GET' });
    const memberships = res.memberships || [];
    return {
      ...res,
      memberships,
      folder_ids: memberships.map(m => m.folder_id),
      note: res.personalNote || ''
    };
  },

  async saveUserNote(authorIdOrData: { authorId: number; targetUserId: number; note: string; is_admin?: boolean | number } | number, targetUserId?: number, note?: string) {
    const body = typeof authorIdOrData === 'number'
      ? { authorId: authorIdOrData, targetUserId: targetUserId!, note: note || '' }
      : authorIdOrData;
    return request<{ success: boolean; note: string }>('/folders/user-note', {
      method: 'POST',
      body: JSON.stringify(body)
    });
  },

  async setUserNote(authorId: number, targetUserId: number, note: string) {
    return this.saveUserNote(authorId, targetUserId, note);
  },

  // Promo Video & Referral Broadcast
  async sendPromoVideo(userId: number) {
    return request<{ success: boolean; message: string }>('/profile/send-promo-video', {
      method: 'POST',
      body: JSON.stringify({ userId })
    });
  },

  async sendReferralBroadcast(userId: number, text: string) {
    return request<{ success: boolean; report: any }>('/profile/referral-broadcast', {
      method: 'POST',
      body: JSON.stringify({ userId, text })
    });
  },

  // Admin APIs
  async adminGetPendingCount() {
    return request<{ count: number }>('/admin/pending-count', { method: 'GET' });
  },

  async adminSendBroadcast(data: {
    audience: string;
    eventId?: number;
    event_date?: string;
    eventDate?: string;
    folderId?: number;
    folder_id?: number;
    text: string;
    mediaBase64?: string;
    media_base64?: string;
    mediaType?: 'photo' | 'video';
    media_type?: 'photo' | 'video';
  }) {
    const payload = {
      audience: data.audience,
      text: data.text,
      mediaBase64: data.mediaBase64 || data.media_base64,
      mediaType: data.mediaType || data.media_type,
      eventDate: data.eventDate || data.event_date,
      folderId: data.folderId || data.folder_id
    };
    const res = await request<{ success: boolean; report: { total: number; sent: number; failed: number } }>('/admin/broadcast', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    return {
      success: res.success,
      report: res.report,
      total: res.report?.total || 0,
      sent: res.report?.sent || 0,
      failed: res.report?.failed || 0
    };
  },

  async adminBroadcast(data: any) {
    return this.adminSendBroadcast(data);
  },

  async adminGetBookings() {
    return request<{ bookings: BookingAdminItem[] }>('/admin/bookings', {
      method: 'GET'
    });
  },

  async adminApproveBooking(id: number) {
    return request<{ success: boolean; message: string }>(`/admin/bookings/${id}/approve`, {
      method: 'POST'
    });
  },

  async adminRejectBooking(id: number, reason?: string) {
    return request<{ success: boolean; message: string }>(`/admin/bookings/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason })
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

  async adminDeleteUser(userId: number) {
    return request<{ success: boolean; message: string }>(`/admin/users/${userId}`, {
      method: 'DELETE'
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
  },

  async getStatsSummary() {
    return request<{ totalUsersCount: number; completedResidentsCount: number }>('/auth/stats/summary', {
      method: 'GET'
    });
  },

  async adminSetUserRole(userId: number, role: 'user' | 'moderator' | 'admin') {
    return request<{ success: boolean; role: string; message: string }>(`/admin/users/${userId}/role`, {
      method: 'POST',
      body: JSON.stringify({ role })
    });
  },

  async adminGetAnalytics(period: string = '7days') {
    return request<any>(`/admin/analytics?period=${period}`, {
      method: 'GET'
    });
  }
};
