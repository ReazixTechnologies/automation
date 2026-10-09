import { api, type RequestOptions } from '@/lib/api';
import type { AppNotification, NotificationList, NotificationPreferences, NotificationType } from '@/types/notifications';

export const notificationsApi = {
  list: (query: { status?: 'all' | 'unread'; type?: NotificationType; page?: number; pageSize?: number }, options?: RequestOptions) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (value) params.set(key, String(value));
    return api.get<NotificationList>(`/notifications${params.size ? `?${params}` : ''}`, options);
  },
  unreadCount: (options?: RequestOptions) => api.get<{ unreadCount: number }>('/notifications/unread-count', options),
  markRead: (id: string) => api.patch<{ notification: AppNotification }>(`/notifications/${encodeURIComponent(id)}/read`),
  markAllRead: () => api.patch<{ updated: number }>('/notifications/read-all'),
  preferences: () => api.get<{ preferences: NotificationPreferences }>('/notifications/preferences'),
  savePreferences: (patch: Partial<NotificationPreferences>) =>
    api.patch<{ preferences: NotificationPreferences; message: string }>('/notifications/preferences', patch),
};

/**
 * A notification link is followed only if it is an in-app path ("/x/…"), never
 * a full URL, a protocol-relative "//host" or a "javascript:" scheme — the
 * server already refuses to store those; this is the second check.
 */
export function safeInternalPath(link: string | null): string | null {
  return link && /^\/(?!\/)[A-Za-z0-9/_\-?=&.]*$/.test(link) ? link : null;
}

export function relativeTime(iso: string, now = Date.now()): string {
  const seconds = Math.round((now - Date.parse(iso)) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Same-page signal between the bell and the notification center: whenever one
 * changes read state, the other refreshes straight away instead of waiting
 * for its next poll.
 */
const CHANGED_EVENT = 'smartattend:notifications-changed';

export function announceNotificationsChanged(): void {
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

export function onNotificationsChanged(listener: () => void): () => void {
  window.addEventListener(CHANGED_EVENT, listener);
  return () => window.removeEventListener(CHANGED_EVENT, listener);
}
