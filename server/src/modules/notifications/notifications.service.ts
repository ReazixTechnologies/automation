import type { NotificationPreference, NotificationType, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';

/**
 * Module 9 — in-app notifications.
 *
 * Writing: `notifyMany` is the only way rows are created. It is called from
 * real server-side events (see notifications.events.ts) — never from a page
 * load or a poll — and:
 *   - drops recipients who switched that category off (security notices are
 *     mandatory and have no switch);
 *   - inserts with ON CONFLICT DO NOTHING on (recipientId, dedupeKey), so the
 *     same business event processed twice (retries, double clicks, two
 *     pollers expiring the same session) yields exactly one notification;
 *   - never throws: a notification failure must not turn a committed
 *     attendance record (or any other real action) into an error response.
 *
 * Reading: every query is scoped to the signed-in user's id; a notification
 * id alone never grants access.
 */

export type PreferenceCategory = keyof Pick<
  NotificationPreference,
  'attendanceConfirmations' | 'lowAttendanceWarnings' | 'sessionUpdates' | 'timetableChanges' | 'academicUpdates'
>;

export const PREFERENCE_CATEGORIES: PreferenceCategory[] = [
  'attendanceConfirmations',
  'lowAttendanceWarnings',
  'sessionUpdates',
  'timetableChanges',
  'academicUpdates',
];

export interface NotifyInput {
  recipientId: string;
  type: NotificationType;
  /** Which preference governs it; `mandatory` (security/approval notices) can't be switched off. */
  category: PreferenceCategory | 'mandatory';
  title: string;
  message: string;
  linkPath?: string;
  related?: { type: string; id: string };
  dedupeKey: string;
  expiresInDays?: number;
}

/** Server-built in-app paths only: "/x/y", no scheme, no protocol-relative "//". */
const SAFE_PATH = /^\/(?!\/)[A-Za-z0-9/_\-?=&.]*$/;

export async function notifyMany(inputs: NotifyInput[]): Promise<number> {
  if (inputs.length === 0) return 0;
  try {
    const optional = inputs.filter((i) => i.category !== 'mandatory');
    const prefs = optional.length
      ? await prisma.notificationPreference.findMany({ where: { userId: { in: [...new Set(optional.map((i) => i.recipientId))] } } })
      : [];
    const prefByUser = new Map(prefs.map((p) => [p.userId, p]));

    const now = Date.now();
    const data: Prisma.NotificationCreateManyInput[] = inputs
      .filter((i) => i.category === 'mandatory' || prefByUser.get(i.recipientId)?.[i.category] !== false)
      .map((i) => ({
        recipientId: i.recipientId,
        type: i.type,
        title: i.title.slice(0, 160),
        message: i.message.slice(0, 600),
        linkPath: i.linkPath && SAFE_PATH.test(i.linkPath) ? i.linkPath : null,
        relatedEntityType: i.related?.type ?? null,
        relatedEntityId: i.related?.id ?? null,
        dedupeKey: i.dedupeKey,
        expiresAt: i.expiresInDays ? new Date(now + i.expiresInDays * 86_400_000) : null,
      }));
    if (data.length === 0) return 0;
    const { count } = await prisma.notification.createMany({ data, skipDuplicates: true });
    return count;
  } catch (error) {
    console.error('[smartattend] Notification delivery failed:', (error as Error)?.message);
    return 0;
  }
}

export const notify = (input: NotifyInput) => notifyMany([input]);

// ---------------------------------------------------------------------------
// Reading (always the signed-in user's own rows)
// ---------------------------------------------------------------------------

const notExpired = (): Prisma.NotificationWhereInput => ({ OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] });

const PUBLIC_SELECT = {
  id: true,
  type: true,
  title: true,
  message: true,
  linkPath: true,
  readAt: true,
  createdAt: true,
} satisfies Prisma.NotificationSelect;

type PublicNotification = Prisma.NotificationGetPayload<{ select: typeof PUBLIC_SELECT }>;

function toDTO(n: PublicNotification) {
  return { ...n, readAt: n.readAt?.toISOString() ?? null, createdAt: n.createdAt.toISOString() };
}

export interface ListNotificationsQuery {
  status: 'all' | 'unread';
  type?: NotificationType;
  page: number;
  pageSize: number;
}

export async function listNotifications(userId: string, query: ListNotificationsQuery) {
  const where: Prisma.NotificationWhereInput = {
    recipientId: userId,
    ...(query.status === 'unread' ? { readAt: null } : {}),
    ...(query.type ? { type: query.type } : {}),
    AND: [notExpired()],
  };
  const [total, rows, unread] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: PUBLIC_SELECT,
    }),
    unreadCount(userId),
  ]);
  return {
    notifications: rows.map(toDTO),
    unreadCount: unread,
    pagination: { page: query.page, pageSize: query.pageSize, total, totalPages: Math.max(1, Math.ceil(total / query.pageSize)) },
  };
}

export function unreadCount(userId: string): Promise<number> {
  return prisma.notification.count({ where: { recipientId: userId, readAt: null, AND: [notExpired()] } });
}

/** Ownership is part of the WHERE clause: someone else's id simply matches nothing. */
export async function markRead(userId: string, id: string) {
  await prisma.notification.updateMany({ where: { id, recipientId: userId, readAt: null }, data: { readAt: new Date() } });
  const row = await prisma.notification.findFirst({ where: { id, recipientId: userId }, select: PUBLIC_SELECT });
  if (!row) throw ApiError.notFound('This notification is no longer available.');
  return toDTO(row);
}

export async function markAllRead(userId: string) {
  const { count } = await prisma.notification.updateMany({ where: { recipientId: userId, readAt: null }, data: { readAt: new Date() } });
  return { updated: count };
}

// ---------------------------------------------------------------------------
// Preferences
// ---------------------------------------------------------------------------

export async function getPreferences(userId: string) {
  const row = await prisma.notificationPreference.findUnique({ where: { userId } });
  return Object.fromEntries(PREFERENCE_CATEGORIES.map((key) => [key, row ? row[key] : true])) as Record<PreferenceCategory, boolean>;
}

export async function updatePreferences(userId: string, patch: Partial<Record<PreferenceCategory, boolean>>) {
  await prisma.notificationPreference.upsert({ where: { userId }, create: { userId, ...patch }, update: patch });
  return getPreferences(userId);
}
