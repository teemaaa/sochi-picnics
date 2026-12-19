import {
  User, PicnicEvent, BookingAdminItem, ReferralItem, BonusTransaction,
  ReferralStatsResponse, Review, PhotoItem, UserFolder, FolderMember,
  ChatMessage, DialogItem, NetworkingStatusResponse
} from '../types';

function getApiBase(): string {
  if (typeof window !== 'undefined') {
    const path = window.location.pathname.toLowerCase();
    if (path.includes('/pikniki_sochi')) {
      return '/Pikniki_Sochi/api';
    }
    // Если страницу открыли по http:// — API зовём сразу по https, иначе POST теряется на 301-редиректе
    if (window.location.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
      return `https://${window.location.hostname}/api`;
    }
  }
  return '/api';
}

/**
 * Telegram userpic URLs (https://t.me/i/userpic/...) load inside the Telegram webview
 * but often fail in the plain browser/PWA. We serve them through our own backend proxy
 * (which caches the real JPEG) so avatars work everywhere.
 */
function rewriteAvatars(node: any): any {
  if (Array.isArray(node)) return node.map(rewriteAvatars);
  if (node && typeof node === 'object') {
    const out: any = {};
    for (const [k, v] of Object.entries(node)) {
      if (
        k === 'avatar_url' &&
        typeof v === 'string' &&
        v.includes('t.me/i/userpic/') &&
        typeof (node as any).id === 'number'
      ) {
        out[k] = `/api/profile/avatar/${(node as any).id}`;
      } else {
        out[k] = rewriteAvatars(v);
      }
    }
    return out;
  }
  return node;
}

async function request<T>(endpoint: string, options: RequestInit = {}, timeoutMs = 10000): Promise<T> {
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

  // AbortController timeout protection (10 seconds default; heavy uploads pass their own)
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${getApiBase()}${endpoint}`, {
      ...options,
      headers,
      signal: options.signal || controller.signal
    });

    clearTimeout(timeoutId);
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const error: any = new Error(data?.error || `HTTP error ${response.status}`);
      error.response = { data, status: response.status };
      throw error;
    }

    return rewriteAvatars(data) as T;
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err?.name === 'AbortError') {
      throw new Error('Превышено время ожидания ответа — проверьте интернет-соединение и попробуйте ещё раз (файл мог быть слишком большим для этой сети)');
    }
    throw err;
  }
}

export const api = {
  // Auth
  async getAuthMe(payload?: { initData?: string; telegram_id?: string; auth_tg_id?: string; username?: string; referrerId?: number }) {
    return request<{ user: User | null; botUsername: string; token?: string; isWebVisitor?: boolean }>('/auth/me', {
      method: 'POST',
      body: JSON.stringify(payload || {})
    });
  },

  async webLogin(contact: string, referrerId?: number, referralSource?: string) {
    return request<{ user: User; botUsername: string; token: string }>('/auth/web-login', {
      method: 'POST',
      body: JSON.stringify({ contact, referrerId, referralSource })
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
    ready_to_grill?: boolean | number;
    ready_to_host?: boolean | number;
    can_organize?: boolean | number;
    ready_to_ambassador?: boolean | number;
    open_to_networking?: boolean | number;
    is_blogger?: boolean | number;
    partnerToken?: string | null;
  }) {
    return request<{ success: boolean; user: User; partner?: { ok: boolean; reason?: string; partnerName?: string; eventLabel?: string } | null }>('/onboarding/complete', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Events & Dates
  async getUpcomingEvents(userId?: number) {
    const query = userId ? `?userId=${userId}` : '';
    return request<{ events: PicnicEvent[] }>(`/events/upcoming${query}`, {
      method: 'GET'
    }, 30000);
  },

  async getAfishaPosts(kind?: 'event' | 'news') {
    const q = kind ? `?kind=${kind}` : '';
    return request<{ posts: any[] }>(`/events/afisha${q}`, {
      method: 'GET'
    });
  },

  async adminGetAfishaPosts(kind?: 'event' | 'news') {
    const q = kind ? `?kind=${kind}` : '';
    return request<{ posts: any[] }>(`/admin/afisha-posts${q}`, { method: 'GET' });
  },

  async adminCreateAfishaPost(payload: {
    kind: 'event' | 'news';
    title: string;
    content: string;
    event_date?: string;
    price?: string;
    location?: string;
    telegram_link?: string;
  }) {
    return request<{ success: boolean; id: number; message: string }>('/admin/afisha-posts', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async adminUpdateAfishaPost(id: number, payload: Record<string, string>) {
    return request<{ success: boolean; message: string }>(`/admin/afisha-posts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    });
  },

  async adminDeleteAfishaPost(id: number) {
    return request<{ success: boolean; message: string }>(`/admin/afisha-posts/${id}`, {
      method: 'DELETE'
    });
  },

  async uploadReceipt(imageBase64: string, filename?: string) {
    return request<{ success: boolean; receipt_url: string }>('/bookings/upload-receipt', {
      method: 'POST',
      body: JSON.stringify({ imageBase64, filename })
    }, 120000);
  },

  async createBooking(data: {
    eventId: number;
    userId: number;
    paymentMethod: 'sbp' | 'bonus_1000';
    receiptUrl?: string;
    ticketCount?: number;
    secondGuestUserId?: number;
    secondGuestName?: string;
    guestUserIds?: number[];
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
  async recordShare(userId: number) {
    return request<{ success: boolean }>('/profile/record-share', {
      method: 'POST',
      body: JSON.stringify({ userId })
    }).catch(() => ({ success: false }));
  },

  async getProfile(userId: number) {
    return request<{
      user: User;
      referrals: ReferralItem[];
      transactions: BonusTransaction[];
      referralLinks: {
        telegram: string;
        web: string;
        ref?: { telegram: string; web: string };
        cert?: { telegram: string; web: string };
        raffle?: { telegram: string; web: string };
      };
      offerStats?: {
        ref: number;
        cert: number;
        certBought: number;
        raffle: number;
        raffleTickets: number;
        totalReferrals: number;
      };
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
    ready_to_grill?: boolean | number;
    ready_to_host?: boolean | number;
    can_organize?: boolean | number;
    ready_to_ambassador?: boolean | number;
    notifications_enabled?: boolean | number;
    open_to_networking?: boolean | number;
    is_blogger?: boolean | number;
  }) {
    return request<{ success: boolean; user: User }>('/profile/update', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  async uploadAvatar(userId: number, avatarBase64: string) {
    return request<{ success: boolean; user: User }>('/profile/avatar', {
      method: 'POST',
      body: JSON.stringify({ userId, avatarBase64 })
    }, 120000);
  },

  // Reviews & Photos
  async getReviews() {
    return request<{ reviews: Review[] }>('/reviews', { method: 'GET' });
  },

  async addReview(data: { userId: number; text: string; photoUrl?: string; photoBase64?: string }) {
    return request<{ success: boolean; review: Review }>('/reviews', {
      method: 'POST',
      body: JSON.stringify(data)
    }, 120000);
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
    }, 300000);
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
    mediaUrl?: string;
    media_url?: string;
    mediaType?: 'photo' | 'video';
    media_type?: 'photo' | 'video';
    saveAsTemplate?: boolean;
    templateName?: string;
    audienceTitle?: string;
  }) {
    const payload = {
      audience: data.audience,
      text: data.text,
      mediaBase64: data.mediaBase64 || data.media_base64,
      mediaUrl: data.mediaUrl || data.media_url,
      mediaType: data.mediaType || data.media_type,
      eventDate: data.eventDate || data.event_date,
      folderId: data.folderId || data.folder_id,
      saveAsTemplate: data.saveAsTemplate,
      templateName: data.templateName,
      audienceTitle: data.audienceTitle
    };
    const res = await request<{ success: boolean; broadcastId?: number; total?: number; status?: string; message?: string; report?: { total: number; sent: number; failed: number } }>('/admin/broadcast', {
      method: 'POST',
      body: JSON.stringify(payload)
    }, 300000);
    return {
      success: res.success,
      broadcastId: res.broadcastId,
      status: res.status,
      message: res.message,
      report: res.report,
      total: res.total ?? (res.report?.total || 0),
      sent: res.report?.sent || 0,
      failed: res.report?.failed || 0
    };
  },

  async adminBroadcast(data: any) {
    return this.adminSendBroadcast(data);
  },

  // Two-step broadcast media upload with real progress (XHR)
  async adminUploadBroadcastMedia(
    base64: string,
    type: 'photo' | 'video',
    onProgress?: (pct: number) => void
  ): Promise<{ success: boolean; media_url: string; media_type: 'photo' | 'video'; size: number }> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${getApiBase()}/admin/broadcast/upload-media`);
      xhr.timeout = 600000; // 10 минут на загрузку
      try {
        const storedUser = JSON.parse(localStorage.getItem('picnics_user') || '{}');
        if (storedUser?.id) xhr.setRequestHeader('x-user-id', String(storedUser.id));
        if (storedUser?.username) xhr.setRequestHeader('x-username', String(storedUser.username));
        if (storedUser?.role) xhr.setRequestHeader('x-user-role', String(storedUser.role));
      } catch {}
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onload = () => {
        let data: any = {};
        try { data = JSON.parse(xhr.responseText || '{}'); } catch {}
        if (xhr.status >= 200 && xhr.status < 300 && data?.media_url) {
          resolve(data);
        } else {
          reject(new Error(data?.error || `Ошибка сервера (${xhr.status})`));
        }
      };
      xhr.onerror = () => reject(new Error('Соединение прервано — проверьте интернет и попробуйте ещё раз'));
      xhr.ontimeout = () => reject(new Error('Загрузка не успела завершиться — попробуйте на более стабильной сети'));
      xhr.send(JSON.stringify({ mediaBase64: base64, mediaType: type }));
    });
  },

  async adminGetBroadcastHistory(search?: string, type?: 'all' | 'templates' | 'archive') {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (type) params.set('type', type);
    const query = params.toString() ? `?${params.toString()}` : '';
    return request<{ history: any[] }>(`/admin/broadcast/history${query}`, {
      method: 'GET'
    });
  },

  async adminDeleteBroadcastTemplate(id: number) {
    return request<{ success: boolean }>(`/admin/broadcast/templates/${id}`, {
      method: 'DELETE'
    });
  },

  async adminDeleteBroadcastArchive(id: number) {
    return request<{ success: boolean }>(`/admin/broadcast/history/${id}`, {
      method: 'DELETE'
    });
  },

  async adminGetBroadcastStatus(id: number) {
    return request<{ id: number; total: number; sent: number; failed: number; status: string }>(`/admin/broadcast/status/${id}`, {
      method: 'GET'
    });
  },

  async adminGetBookings() {
    return request<{ bookings: BookingAdminItem[] }>('/admin/bookings', {
      method: 'GET'
    });
  },

  async adminApproveBooking(id: number, secondGuestUserId?: number) {
    return request<{ success: boolean; message: string }>(`/admin/bookings/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(secondGuestUserId ? { secondGuestUserId } : {})
    });
  },

  // Оплату не закрываем: админ может исправить количество билетов в любой брони
  async adminUpdateBookingTickets(id: number, ticketCount: number) {
    return request<{ success: boolean; ticket_count: number; amount_rub: number }>(`/admin/bookings/${id}/tickets`, {
      method: 'POST',
      body: JSON.stringify({ ticketCount })
    });
  },

  /** Брони, где куплено больше одного билета, но второй участник не указан */
  async getBookingsNeedingSecondGuest(userId: number) {
    return request<{ bookings: Array<{
      booking_id: number;
      ticket_count: number;
      status: string;
      created_at: string;
      event_id: number;
      event_title: string;
      event_date: string;
    }> }>(`/bookings/needs-second-guest?userId=${userId}`, { method: 'GET' });
  },

  async setBookingSecondGuest(bookingId: number, userId: number, secondGuestUserId: number) {
    return request<{ success: boolean; guest_name: string }>(`/bookings/${bookingId}/second-guest`, {
      method: 'POST',
      body: JSON.stringify({ userId, secondGuestUserId })
    });
  },

  /** Спецпредложение: пакет «10 проходок за 3 000 ₽» */
  async buyPassPack(userId: number, receiptUrl: string) {
    return request<{ success: boolean; pack_id: number; message: string }>('/bookings/pack', {
      method: 'POST',
      body: JSON.stringify({ userId, receiptUrl })
    });
  },

  async getMyPacks(userId: number) {
    return request<{ packs: Array<{
      id: number;
      amount_rub: number;
      passes_count: number;
      bonuses_awarded: number;
      status: string;
      receipt_url: string | null;
      created_at: string;
      confirmed_at: string | null;
    }> }>(`/bookings/pack/mine?userId=${userId}`, { method: 'GET' });
  },

  /** Перевод PNC другому участнику */
  async transferPnc(userId: number, toUsername: string, amount: number) {
    return request<{ success: boolean; sent: number; to: string; balance: number; bonus_balance?: number; message: string }>(
      '/profile/transfer-pnc',
      { method: 'POST', body: JSON.stringify({ userId, toUsername, amount }) }
    );
  },
  async adminGetPacks() {
    return request<{ packs: any[] }>('/admin/packs', { method: 'GET' });
  },

  // ===== Партнёры и подарочные сертификаты =====
  async lookupPartner(token: string) {
    return request<{ ok: boolean; partner: { name: string; direction: string; has_certificates: boolean } }>(
      `/partners/lookup/${encodeURIComponent(token)}`, { method: 'GET' });
  },
  async applyPartner(payload: { userId?: number; name: string; direction?: string; contact?: string }) {
    return request<{ success: boolean; id: number; status: string; message: string }>(
      '/partners/apply', { method: 'POST', body: JSON.stringify(payload) });
  },
  async getMyPartners(userId: number) {
    return request<{ partners: any[] }>(`/partners/my?userId=${userId}`, { method: 'GET' });
  },
  async adminGetPartners() {
    return request<{ partners: any[] }>('/admin/partners', { method: 'GET' });
  },
  async adminCreatePartner(payload: { userId?: number; name: string; direction?: string; contact?: string; monthlyQuota: number }) {
    return request<{ success: boolean; partner: any }>('/admin/partners', { method: 'POST', body: JSON.stringify(payload) });
  },
  async adminApprovePartner(id: number, monthlyQuota: number) {
    return request<{ success: boolean; partner: any }>(`/admin/partners/${id}/approve`, { method: 'POST', body: JSON.stringify({ monthlyQuota }) });
  },
  async adminUpdatePartner(id: number, payload: { name?: string; direction?: string; contact?: string; monthlyQuota?: number; status?: string }) {
    return request<{ success: boolean; partner: any }>(`/admin/partners/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  async adminDeletePartner(id: number) {
    return request<{ success: boolean }>(`/admin/partners/${id}`, { method: 'DELETE' });
  },

  /** Архив рассылок (ручных и авто) */
  async adminGetBroadcasts(limit: number = 60) {
    return request<{ broadcasts: any[] }>(`/admin/broadcasts?limit=${limit}`, { method: 'GET' });
  },

  async adminGetBroadcastSchedules() {
    return request<{ schedules: any[] }>('/admin/broadcast-schedules', { method: 'GET' });
  },

  async adminCreateBroadcastSchedule(payload: {
    adminId?: number;
    audience: string;
    audienceTitle?: string;
    eventDate?: string | null;
    folderId?: number | null;
    text: string;
    mediaBase64?: string | null;
    mediaUrl?: string | null;
    mediaType?: 'photo' | 'video' | null;
    repeat: 'once' | 'daily' | 'weekly';
    runAt: string;
  }) {
    return request<{ success: boolean; id: number; recipients_preview: number; message: string }>(
      '/admin/broadcast-schedules',
      { method: 'POST', body: JSON.stringify(payload) },
      300000
    );
  },

  async adminPauseBroadcastSchedule(id: number) {
    return request<{ success: boolean; message: string }>(`/admin/broadcast-schedules/${id}/pause`, {
      method: 'POST', body: JSON.stringify({})
    });
  },

  async adminResumeBroadcastSchedule(id: number) {
    return request<{ success: boolean; message: string; next_run_at: string }>(`/admin/broadcast-schedules/${id}/resume`, {
      method: 'POST', body: JSON.stringify({})
    });
  },

  async adminDeleteBroadcastSchedule(id: number) {
    return request<{ success: boolean; message: string }>(`/admin/broadcast-schedules/${id}`, { method: 'DELETE' });
  },

  async adminApprovePack(id: number) {
    return request<{ success: boolean; message: string }>(`/admin/packs/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({})
    });
  },

  async adminRejectPack(id: number, reason?: string) {
    return request<{ success: boolean; message: string }>(`/admin/packs/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason })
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

  async adminAdjustBonus(userId: number, amount: number, reason?: string, exactAmount?: number) {
    return request<{ success: boolean; user: User }>(`/admin/users/${userId}/adjust-bonus`, {
      method: 'POST',
      body: JSON.stringify({ amount, reason, exactAmount })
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
  },

  // Networking Match & In-App Chat API
  async getNetworkingStatus(userId: number, targetUserId: number) {
    return request<NetworkingStatusResponse>(`/networking/status?userId=${userId}&targetUserId=${targetUserId}`, {
      method: 'GET'
    });
  },

  async sendNetworkingRequest(senderId: number, receiverId: number) {
    return request<{ success: boolean; status: string; matchId: number; isMutual: boolean }>('/networking/request', {
      method: 'POST',
      body: JSON.stringify({ senderId, receiverId })
    });
  },

  async respondNetworkingRequest(matchId: number, action: 'accept' | 'decline', userId: number) {
    return request<{ success: boolean; status: string }>('/networking/respond', {
      method: 'POST',
      body: JSON.stringify({ matchId, action, userId })
    });
  },

  async getDialogs(userId: number) {
    return request<{ dialogs: DialogItem[] }>(`/networking/dialogs?userId=${userId}`, {
      method: 'GET'
    });
  },

  async getChatMessages(userId: number, partnerId: number) {
    return request<{ messages: ChatMessage[] }>(`/networking/messages?userId=${userId}&partnerId=${partnerId}`, {
      method: 'GET'
    });
  },

  async sendChatMessage(senderId: number, receiverId: number, text: string) {
    return request<{ success: boolean; message: ChatMessage }>('/networking/messages', {
      method: 'POST',
      body: JSON.stringify({ senderId, receiverId, text })
    });
  },

  async getUnreadNetworkingCount(userId: number) {
    return request<{ unreadMessages: number; pendingRequests: number; total: number }>(`/networking/unread-count?userId=${userId}`, {
      method: 'GET'
    });
  },

  async adminGetDailyFinances(from?: string, to?: string) {
    const qs = [from ? `from=${encodeURIComponent(from)}` : '', to ? `to=${encodeURIComponent(to)}` : ''].filter(Boolean).join('&');
    return request<{
      summary: {
        total_revenue: number;
        total_tickets: number;
        total_auto_amount: number;
        total_manual_amount: number;
        total_auto_tickets: number;
        total_manual_tickets: number;
        total_expenses: number;
        total_profit: number;
      };
      categories: Array<{ id: number; name: string; kind: string }>;
      expense_by_category: Array<{ category: string; total: number }>;
      daily: Array<{
        date: string;
        auto_bookings_count: number;
        auto_tickets_count: number;
        auto_amount_rub: number;
        manual_tickets_count: number;
        manual_amount_rub: number;
        expense_amount_rub: number;
        income_amount_rub: number;
        profit_rub: number;
        expense_entries: Array<{
          id: number;
          date: string;
          amount_rub: number;
          category: string | null;
          description: string;
          payment_method: string;
        }>;
        manual_entries: Array<{
          id: number;
          date: string;
          tickets_count: number;
          amount_rub: number;
          payment_method: string;
          description: string;
          created_at: string;
        }>;
        total_tickets: number;
        total_amount_rub: number;
      }>;
    }>(`/admin/finances/daily${qs ? `?${qs}` : ''}`, {
      method: 'GET'
    });
  },

  async adminGetFinanceCategories() {
    return request<{ categories: Array<{ id: number; name: string; kind: string }> }>('/admin/finances/categories', { method: 'GET' });
  },

  async adminAddFinanceCategory(name: string, kind: 'expense' | 'income' = 'expense') {
    return request<{ success: boolean; category: any }>('/admin/finances/categories', {
      method: 'POST',
      body: JSON.stringify({ name, kind })
    });
  },

  async adminDeleteFinanceCategory(id: number) {
    return request<{ success: boolean }>(`/admin/finances/categories/${id}`, { method: 'DELETE' });
  },

  async adminAddManualFinance(data: {
    date: string;
    tickets_count: number;
    amount_rub: number;
    payment_method: string;
    description: string;
    kind?: 'income' | 'expense';
    category?: string | null;
  }) {
    return request<{ success: boolean; entry: any }>('/admin/finances/manual', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async adminDeleteManualFinance(id: number) {
    return request<{ success: boolean }>(`/admin/finances/manual/${id}`, {
      method: 'DELETE'
    });
  },

  // ========== RAFFLE VIP 2027 ==========
  async getRaffleStats(userId?: number) {
    const query = userId ? `?userId=${userId}` : '';
    return request<{
      total: number;
      claimed: number;
      remaining: number;
      target_date: string;
      user_tickets: { ticket_number: number; type: string; created_at: string }[];
      user_ticket_count: number;
      referral_count: number;
      welcome_claimed: boolean;
    }>(`/raffle/vip-2027/stats${query}`, {
      method: 'GET'
    });
  },

  async claimRaffleTicket(userId: number) {
    return request<{ success: boolean; already: boolean; ticket_number: number | null; user_ticket_count: number }>(
      '/raffle/vip-2027/claim',
      { method: 'POST', body: JSON.stringify({ userId }) }
    );
  },

  async sendRafflePromo(userId: number) {
    return request<{ success: boolean }>('/raffle/vip-2027/send-promo', {
      method: 'POST',
      body: JSON.stringify({ userId })
    });
  }
};
