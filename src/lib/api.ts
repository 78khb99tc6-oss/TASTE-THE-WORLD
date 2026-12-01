import type {
  AdSlotItem,
  AdminReportItem,
  CollectionItem,
  CommentItem,
  NotificationItem,
  RecipeItem,
  RecipeTranslation,
  ThemeMode,
  TimeWindow,
  TrendingMetric,
  UserPrivate,
  UserPublic,
} from '../types';

const SESSION_TOKEN_STORAGE_KEY = 'ttw_session_token';

function readStoredToken(): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(SESSION_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage access errors
  }
  return null;
}

function writeStoredToken(token: string | null): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (token) {
        window.localStorage.setItem(SESSION_TOKEN_STORAGE_KEY, token);
      } else {
        window.localStorage.removeItem(SESSION_TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // ignore storage access errors
  }
}

let authTokenMemory: string | null = readStoredToken();
const visitorIdMemory =
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : String(Math.random()).slice(2);

export function setAuthToken(token: string | null): void {
  authTokenMemory = token;
  writeStoredToken(token);
}

export function getAuthToken(): string | null {
  return authTokenMemory;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'X-Visitor-Id': visitorIdMemory,
    ...(init.headers as Record<string, string> | undefined),
  };
  if (authTokenMemory) {
    headers['Authorization'] = `Bearer ${authTokenMemory}`;
  }
  if (init.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(path, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path === '/api/auth/me') {
      setAuthToken(null);
    }
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  register(payload: {
    username: string;
    displayName: string;
    email: string;
    password: string;
    preferredLanguage: string;
    countryCode: string;
    themeMode?: ThemeMode;
    acceptedTerms: boolean;
    websiteTrap?: string;
  }) {
    return request<{
      token: string;
      user: UserPrivate;
      verificationTokenPreview?: string;
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  verifyEmail(token: string) {
    return request<{ verified: boolean; user: UserPrivate }>('/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  },
  resendVerification() {
    return request<{ verificationTokenPreview?: string; alreadyVerified?: boolean }>(
      '/api/auth/resend-verification',
      { method: 'POST' }
    );
  },
  requestPasswordReset(email: string) {
    return request<{ ok: boolean; resetTokenPreview?: string; message: string }>(
      '/api/auth/request-reset',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      }
    );
  },
  resetPassword(token: string, newPassword: string) {
    return request<{ reset: boolean }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    });
  },
  login(payload: { identifier: string; password: string }) {
    return request<{ token: string; user: UserPrivate }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  demoLogin(username: string) {
    return request<{ token: string; user: UserPrivate }>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ username }),
    });
  },
  getMe() {
    return request<{ user: UserPrivate }>('/api/auth/me');
  },
  updateProfile(payload: Record<string, unknown>) {
    return request<{ user: UserPrivate }>('/api/users/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  getUserProfile(username: string) {
    return request<{
      user: UserPublic;
      recipes: RecipeItem[];
      drafts: RecipeItem[];
      savedRecipes: RecipeItem[];
      collections: CollectionItem[];
    }>(`/api/users/${encodeURIComponent(username)}`);
  },
  toggleFollow(userId: number) {
    return request<{ following: boolean }>(`/api/users/${userId}/follow`, { method: 'POST' });
  },
  toggleBlock(userId: number) {
    return request<{ blocked: boolean }>(`/api/users/${userId}/block`, { method: 'POST' });
  },
  exportMyData() {
    return request<Record<string, unknown>>('/api/account/export');
  },
  deleteAccount(confirmText: string) {
    return request<{ deleted: boolean }>('/api/account', {
      method: 'DELETE',
      body: JSON.stringify({ confirmText }),
    });
  },
  uploadImage(dataUrl: string) {
    return request<{ url: string }>('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    });
  },
  listRecipes(params: Record<string, string>) {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined)
    ).toString();
    return request<{ recipes: RecipeItem[] }>(`/api/recipes${qs ? `?${qs}` : ''}`);
  },
  getCountryStats() {
    return request<{ countries: Array<{ countryCode: string; recipeCount: number }> }>(
      '/api/recipes/countries'
    );
  },
  getTrending(window: TimeWindow, metric: TrendingMetric) {
    return request<{
      recipes: RecipeItem[];
      topChefs: UserPublic[];
      risingChefs: UserPublic[];
      topByCountry: Array<{ countryCode: string; recipeCount: number; topRecipe: RecipeItem }>;
    }>(`/api/recipes/trending?window=${window}&metric=${metric}`);
  },
  getSpotlights() {
    return request<{
      recipeOfTheDay: { recipe: RecipeItem; source: 'editorial' | 'community'; note: string } | null;
      chefOfTheWeek: {
        chef: UserPublic;
        score: number;
        source: 'editorial' | 'community';
        note: string;
      } | null;
      adSlots: AdSlotItem[];
    }>('/api/spotlights');
  },
  getRecipe(id: number) {
    return request<{ recipe: RecipeItem; comments: CommentItem[] }>(`/api/recipes/${id}`);
  },
  createRecipe(payload: Record<string, unknown>) {
    return request<{ recipe: RecipeItem }>('/api/recipes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateRecipe(id: number, payload: Record<string, unknown>) {
    return request<{ recipe: RecipeItem }>(`/api/recipes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  deleteRecipe(id: number) {
    return request<{ deleted: boolean }>(`/api/recipes/${id}`, { method: 'DELETE' });
  },
  toggleLike(id: number) {
    return request<{ liked: boolean; likesCount: number }>(`/api/recipes/${id}/like`, {
      method: 'POST',
    });
  },
  toggleSave(id: number) {
    return request<{ saved: boolean; savesCount: number }>(`/api/recipes/${id}/save`, {
      method: 'POST',
    });
  },
  addComment(recipeId: number, body: string, parentId?: number | null) {
    return request<{ comment: CommentItem }>(`/api/recipes/${recipeId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body, parentId: parentId ?? null }),
    });
  },
  deleteComment(commentId: number) {
    return request<{ deleted: boolean }>(`/api/comments/${commentId}`, { method: 'DELETE' });
  },
  translateRecipe(recipeId: number, targetLanguage: string) {
    return request<{ translation: RecipeTranslation; cached?: boolean }>(
      `/api/recipes/${recipeId}/translate`,
      {
        method: 'POST',
        body: JSON.stringify({ targetLanguage }),
      }
    );
  },
  listCollections() {
    return request<{ collections: CollectionItem[] }>('/api/collections');
  },
  createCollection(payload: { title: string; description?: string; isPrivate?: boolean }) {
    return request<{ collection: CollectionItem }>('/api/collections', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getCollection(id: number) {
    return request<{ collection: CollectionItem; recipes: RecipeItem[] }>(`/api/collections/${id}`);
  },
  deleteCollection(id: number) {
    return request<{ deleted: boolean }>(`/api/collections/${id}`, { method: 'DELETE' });
  },
  toggleCollectionItem(collectionId: number, recipeId: number) {
    return request<{ added: boolean; collection: CollectionItem }>(
      `/api/collections/${collectionId}/items`,
      {
        method: 'POST',
        body: JSON.stringify({ recipeId }),
      }
    );
  },
  getNotifications() {
    return request<{ notifications: NotificationItem[] }>('/api/notifications');
  },
  markNotificationsRead() {
    return request<{ ok: boolean }>('/api/notifications/read', { method: 'POST' });
  },
  submitReport(payload: {
    targetType: 'recipe' | 'comment' | 'user';
    targetId: number;
    reason: string;
    details?: string;
  }) {
    return request<{ reported: boolean }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  getAdminStatus() {
    return request<{ hasAdmin: boolean; isAdmin: boolean; requiresPasscode: boolean }>(
      '/api/admin/status'
    );
  },
  claimAdmin(passcode?: string) {
    return request<{ claimed: boolean; user: UserPrivate }>('/api/admin/claim', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
  },
  getAdminOverview() {
    return request<{
      stats: {
        users: number;
        publishedRecipes: number;
        draftRecipes: number;
        openReports: number;
        activeAdSlots: number;
      };
      users: Array<UserPublic & { email: string }>;
      reports: AdminReportItem[];
      recipes: RecipeItem[];
      curations: Record<string, { targetId: number; note: string }>;
      adSlots: AdSlotItem[];
    }>('/api/admin/overview');
  },
  toggleUserSuspend(userId: number) {
    return request<{ isSuspended: boolean }>(`/api/admin/users/${userId}/suspend`, {
      method: 'POST',
    });
  },
  updateReportStatus(reportId: number, status: 'open' | 'resolved' | 'dismissed') {
    return request<{ id: number; status: string }>(`/api/admin/reports/${reportId}`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
  },
  adminDeleteRecipe(recipeId: number) {
    return request<{ deleted: boolean }>(`/api/admin/recipes/${recipeId}`, { method: 'DELETE' });
  },
  saveCuration(key: 'recipe_of_the_day' | 'chef_of_the_week', targetId: number, note?: string) {
    return request<{ saved?: boolean; cleared?: boolean }>('/api/admin/curations', {
      method: 'POST',
      body: JSON.stringify({ key, targetId, note }),
    });
  },
  createAdSlot(payload: {
    slotName: string;
    partnerName: string;
    headline: string;
    targetUrl: string;
    isActive: boolean;
  }) {
    return request<{ adSlot: AdSlotItem }>('/api/admin/ads', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  toggleAdSlot(id: number, isActive: boolean) {
    return request<{ id: number; isActive: boolean }>(`/api/admin/ads/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
  },
  deleteAdSlot(id: number) {
    return request<{ deleted: boolean }>(`/api/admin/ads/${id}`, { method: 'DELETE' });
  },
};
