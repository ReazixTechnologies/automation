import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellOff, CheckCheck, ExternalLink, RefreshCw, Settings2 } from 'lucide-react';
import { NotificationTypeIcon } from '@/components/notifications/NotificationTypeIcon';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { ApiRequestError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { announceNotificationsChanged, notificationsApi, onNotificationsChanged, relativeTime, safeInternalPath } from '@/lib/notificationsApi';
import {
  NOTIFICATION_TYPE_LABEL,
  NOTIFICATION_TYPES,
  type AppNotification,
  type NotificationList,
  type NotificationPreferences,
  type NotificationType,
} from '@/types/notifications';
import type { Role } from '@/types/auth';

const PAGE_SIZE = 20;

/** Which switches each role sees — a student never runs sessions, a teacher never gets low-attendance warnings. */
const PREFERENCE_ROWS: Array<{ key: keyof NotificationPreferences; label: string; hint: string; roles: Role[] }> = [
  { key: 'attendanceConfirmations', label: 'Attendance confirmations', hint: 'When your attendance is recorded.', roles: ['STUDENT'] },
  { key: 'lowAttendanceWarnings', label: 'Low-attendance warnings', hint: 'When a subject falls below the configured threshold (needs a calculable percentage).', roles: ['STUDENT'] },
  { key: 'sessionUpdates', label: 'Session updates', hint: 'When one of your sessions expires or is closed by an administrator.', roles: ['TEACHER'] },
  { key: 'timetableChanges', label: 'Timetable changes', hint: 'When a class on your timetable is added, changed or removed.', roles: ['STUDENT', 'TEACHER'] },
  { key: 'academicUpdates', label: 'Academic configuration', hint: 'When another administrator changes the active academic year.', roles: ['ADMIN'] },
];

function Preferences({ role }: { role: Role }) {
  const { showToast } = useToast();
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [saving, setSaving] = useState<keyof NotificationPreferences | null>(null);

  useEffect(() => {
    notificationsApi.preferences().then((d) => setPrefs(d.preferences)).catch(() => setPrefs(null));
  }, []);

  const toggle = async (key: keyof NotificationPreferences) => {
    if (!prefs) return;
    setSaving(key);
    try {
      const { preferences } = await notificationsApi.savePreferences({ [key]: !prefs[key] });
      setPrefs(preferences);
    } catch (err) {
      showToast(err instanceof ApiRequestError ? err.message : 'Unable to save your preference.', 'error');
    } finally {
      setSaving(null);
    }
  };

  const rows = PREFERENCE_ROWS.filter((row) => row.roles.includes(role));
  return (
    <section className="rounded-[--radius-card] border border-line bg-surface">
      <div className="flex items-center gap-2 border-b border-line px-5 py-4">
        <Settings2 aria-hidden="true" className="size-5 text-navy" />
        <h2 className="font-semibold text-ink">Notification preferences</h2>
      </div>
      {!prefs ? (
        <p className="px-5 py-6 text-sm text-muted">Loading preferences…</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((row) => (
            <li key={row.key} className="flex items-center justify-between gap-4 px-5 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{row.label}</p>
                <p className="text-xs text-muted">{row.hint}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={prefs[row.key]}
                aria-label={row.label}
                disabled={saving !== null}
                onClick={() => void toggle(row.key)}
                className={cn(
                  'relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60',
                  prefs[row.key] ? 'bg-navy' : 'bg-line-strong',
                )}
              >
                <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', prefs[row.key] ? 'left-[22px]' : 'left-0.5')} />
              </button>
            </li>
          ))}
          <li className="px-5 py-3 text-xs text-muted">
            Security notices (password resets and changes){role === 'ADMIN' ? ' and account-approval requests' : ''} are always
            delivered. Email delivery is not configured — notifications appear in the app only.
          </li>
        </ul>
      )}
    </section>
  );
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [status, setStatus] = useState<'all' | 'unread'>('all');
  const [type, setType] = useState<NotificationType | ''>('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<NotificationList | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    notificationsApi
      .list({ status, type: type || undefined, page, pageSize: PAGE_SIZE }, { timeoutMs: 10_000 })
      .then(setResult)
      .catch(() => setFailed(true));
  }, [status, type, page]);

  useEffect(() => {
    load();
  }, [load]);

  // The bell changed read state on this page — reload the list.
  useEffect(() => onNotificationsChanged(load), [load]);

  const markOne = async (item: AppNotification) => {
    try {
      await notificationsApi.markRead(item.id);
      announceNotificationsChanged();
    } catch (err) {
      showToast(err instanceof ApiRequestError ? err.message : 'Unable to update this notification.', 'error');
      load();
    }
  };

  const open = async (item: AppNotification) => {
    const path = safeInternalPath(item.linkPath);
    if (!item.readAt) {
      await notificationsApi.markRead(item.id).catch(() => undefined);
      announceNotificationsChanged();
    }
    if (path) navigate(path);
  };

  const markAll = async () => {
    await notificationsApi.markAllRead().catch(() => showToast('Unable to mark notifications as read.', 'error'));
    announceNotificationsChanged();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Notifications</h1>
          <p className="mt-1 text-sm text-muted">
            {result ? `${result.unreadCount} unread` : 'Your notifications'} · created by real events in SmartAttend.
          </p>
        </div>
        <Button variant="secondary" onClick={() => void markAll()} disabled={!result?.unreadCount}>
          <CheckCheck aria-hidden="true" className="size-4" />
          Mark all as read
        </Button>
      </div>

      <section className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
          <div role="tablist" aria-label="Show" className="inline-flex w-fit rounded-[--radius-field] border border-line p-1">
            {(['all', 'unread'] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={status === value}
                onClick={() => {
                  setStatus(value);
                  setPage(1);
                }}
                className={cn(
                  'rounded-[calc(var(--radius-field)-4px)] px-3 py-1.5 text-sm font-semibold capitalize',
                  status === value ? 'bg-navy text-white' : 'text-navy hover:bg-navy-50',
                )}
              >
                {value}
              </button>
            ))}
          </div>
          <div className="sm:w-56">
            <Select
              label="Type"
              value={type}
              onChange={(e) => {
                setType(e.target.value as NotificationType | '');
                setPage(1);
              }}
              options={NOTIFICATION_TYPES.map((t) => ({ value: t, label: NOTIFICATION_TYPE_LABEL[t] }))}
              placeholder="All types"
            />
          </div>
        </div>

        {failed ? (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <p className="text-sm font-semibold text-ink">Unable to load notifications. Please try again.</p>
            <Button variant="secondary" onClick={load}>
              <RefreshCw aria-hidden="true" className="size-4" />
              Try again
            </Button>
          </div>
        ) : !result ? (
          <div className="space-y-2 p-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-[--radius-field] bg-navy-50/70" />
            ))}
          </div>
        ) : result.notifications.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <BellOff aria-hidden="true" className="size-7 text-muted" />
            <p className="text-sm text-muted">
              {status === 'unread' || type ? 'You’re all caught up.' : 'You’re all caught up. No notifications yet.'}
            </p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-line">
              {result.notifications.map((item) => {
                const link = safeInternalPath(item.linkPath);
                return (
                  <li key={item.id} className={cn('flex gap-3 px-4 py-4 sm:px-5', !item.readAt && 'bg-navy-50/40')}>
                    <NotificationTypeIcon type={item.type} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {!item.readAt && <span aria-label="Unread" className="size-2 rounded-full bg-crimson" />}
                        <p className={cn('text-sm text-ink', !item.readAt && 'font-semibold')}>{item.title}</p>
                        <span className="rounded-full bg-canvas px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
                          {NOTIFICATION_TYPE_LABEL[item.type]}
                        </span>
                      </div>
                      {/* Plain text — React escapes it; no HTML is ever rendered from a notification. */}
                      <p className="mt-0.5 text-sm text-muted">{item.message}</p>
                      <p className="mt-1 text-xs text-muted/80" title={new Date(item.createdAt).toLocaleString('en-IN')}>
                        {relativeTime(item.createdAt)}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-3">
                        {link && (
                          <button type="button" onClick={() => void open(item)} className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:underline">
                            <ExternalLink aria-hidden="true" className="size-3.5" />
                            Open
                          </button>
                        )}
                        {!item.readAt && (
                          <button type="button" onClick={() => void markOne(item)} className="text-xs font-semibold text-navy hover:underline">
                            Mark as read
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <Pagination
              page={result.pagination.page}
              pageSize={result.pagination.pageSize}
              total={result.pagination.total}
              totalPages={result.pagination.totalPages}
              onPageChange={setPage}
              itemLabel="notifications"
            />
          </>
        )}
      </section>

      {user && <Preferences role={user.role} />}
    </div>
  );
}
