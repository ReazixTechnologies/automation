import type { Request, Response } from 'express';
import { ApiError } from '../../utils/apiError';
import { badRequestFrom, requireParam } from '../../shared/controllerHelpers';
import { listNotificationsQuerySchema, updatePreferencesSchema } from './notifications.schemas';
import { getPreferences, listNotifications, markAllRead, markRead, unreadCount, updatePreferences } from './notifications.service';

// Every handler uses req.user.id — no recipient id is ever read from the request.
function userId(req: Request): string {
  if (!req.user) throw ApiError.unauthorized();
  return req.user.id;
}

export async function list(req: Request, res: Response): Promise<void> {
  const parsed = listNotificationsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(await listNotifications(userId(req), parsed.data));
}

export async function count(req: Request, res: Response): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ unreadCount: await unreadCount(userId(req)) });
}

export async function readOne(req: Request, res: Response): Promise<void> {
  res.status(200).json({ notification: await markRead(userId(req), requireParam(req, 'id')) });
}

export async function readAll(req: Request, res: Response): Promise<void> {
  res.status(200).json(await markAllRead(userId(req)));
}

export async function preferences(req: Request, res: Response): Promise<void> {
  res.status(200).json({ preferences: await getPreferences(userId(req)) });
}

export async function savePreferences(req: Request, res: Response): Promise<void> {
  const parsed = updatePreferencesSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);
  res.status(200).json({ preferences: await updatePreferences(userId(req), parsed.data), message: 'Notification preferences saved.' });
}
