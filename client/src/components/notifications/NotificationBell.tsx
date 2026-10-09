import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { NotificationTypeIcon } from '@/components/notifications/NotificationTypeIcon';
import { useAuth } from '@/hooks/useAuth';
import { useLivePoll } from '@/hooks/useLivePoll';
import { cn } from '@/lib/cn';
import { announceNotificationsChanged, notificationsApi, onNotificationsChanged, relativeTime, safeInternalPath } from '@/lib/notificationsApi';
import { homePathForRole } from '@/config/roles';
import type { AppNotification } from '@/types/notifications';

// Unread count is polled (no WebSocket/SSE in this project): every 30 s while
// the tab is visible, one request at a time, stopped on sign-out.
const POLL_MS = 30_000;
const DROPDOWN_LIMIT = 6;

/** Header bell: real unread count from the database, compact dropdown of the latest notifications. */
export function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [failed, setFailed] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const centerPath = user ? `${homePathForRole(user.role)}/notifications` : '/login';

  const { connection, refreshNow } = useLivePoll({
    fetcher: useCallback((signal: AbortSignal) => notificationsApi.unreadCount({ signal, timeoutMs: 8000 }), []),
    onData: (data) => setUnread(data.unreadCount),
    intervalMs: POLL_MS,
    enabled: Boolean(user),
  });

  // The notification center changed read state on this page — refresh now.
  useEffect(() => onNotificationsChanged(refreshNow), [refreshNow]);

  const loadItems = useCallback(() => {
    setFailed(false);
    notificationsApi
      .list({ page: 1, pageSize: DROPDOWN_LIMIT }, { timeoutMs: 8000 })
      .then((data) => {
        setItems(data.notifications);
        setUnread(data.unreadCount);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    if (!open) return;
    loadItems();
    const onClick = (event: MouseEvent) => {
      if (!panelRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, loadItems]);

  const openItem = async (item: AppNotification) => {
    if (!item.readAt) {
      await notificationsApi.markRead(item.id).catch(() => undefined);
      announceNotificationsChanged();
    }
    setOpen(false);
    const path = safeInternalPath(item.linkPath);
    navigate(path ?? centerPath);
  };

  const markAll = async () => {
    await notificationsApi.markAllRead().catch(() => undefined);
    loadItems();
    announceNotificationsChanged();
  };

  const badge = unread === null || unread === 0 ? null : unread > 99 ? '99+' : String(unread);

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        className="relative flex size-10 items-center justify-center rounded-[--radius-field] text-navy transition-colors hover:bg-navy-50"
      >
        <Bell aria-hidden="true" className="size-5" />
        {badge && (
          <span className="absolute right-1 top-1 min-w-[18px] rounded-full bg-crimson px-1 text-center text-[10px] font-bold leading-[18px] text-white">
            {badge}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-12 z-40 w-[min(92vw,22rem)] overflow-hidden rounded-[--radius-card] border border-line bg-surface shadow-[0_12px_32px_rgba(11,42,74,0.16)]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">
              Notifications{unread ? <span className="ml-1.5 text-xs font-medium text-muted">{unread} unread</span> : null}
            </p>
            {Boolean(unread) && (
              <button type="button" onClick={() => void markAll()} className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline">
                <CheckCheck aria-hidden="true" className="size-3.5" />
                Mark all read
              </button>
            )}
          </div>

          {failed ? (
            <p className="px-4 py-8 text-center text-sm text-muted">Unable to load notifications. Please try again.</p>
          ) : items === null ? (
            <p className="px-4 py-8 text-center text-sm text-muted">Loading…</p>
          ) : items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">You’re all caught up. No notifications yet.</p>
          ) : (
            <ul className="max-h-[22rem] divide-y divide-line overflow-y-auto">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => void openItem(item)}
                    className={cn('flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-canvas', !item.readAt && 'bg-navy-50/50')}
                  >
                    <NotificationTypeIcon type={item.type} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        {!item.readAt && <span aria-label="Unread" className="size-2 shrink-0 rounded-full bg-crimson" />}
                        <span className={cn('truncate text-sm text-ink', !item.readAt && 'font-semibold')}>{item.title}</span>
                      </span>
                      <span className="line-clamp-2 text-xs text-muted">{item.message}</span>
                      <span className="mt-0.5 block text-[11px] text-muted/80">{relativeTime(item.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-between border-t border-line px-4 py-2.5">
            <span className="text-[11px] text-muted">
              {connection === 'error' || connection === 'reconnecting' ? 'Reconnecting…' : 'Updates every 30 s'}
            </span>
            <Link to={centerPath} onClick={() => setOpen(false)} className="text-sm font-semibold text-navy hover:underline">
              View all
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
