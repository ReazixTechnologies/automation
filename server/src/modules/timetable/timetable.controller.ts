import type { Request, Response } from 'express';
import { ApiError } from '../../utils/apiError';
import { badRequestFrom, requireParam } from '../../shared/controllerHelpers';
import { recordAuditLog } from '../../shared/auditLog';
import { prisma } from '../../lib/prisma';
import { inBackground, timetableChanged } from '../notifications/notifications.events';
import {
  createTimetableSchema,
  listTimetableQuerySchema,
  updateTimetableSchema,
  updateTimetableStatusSchema,
} from './timetable.schemas';
import {
  createTimetable,
  getTimetableById,
  listTimetable,
  updateTimetable,
  updateTimetableStatus,
} from './timetable.service';

function requireUser(req: Request) {
  if (!req.user) throw ApiError.unauthorized();
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const parsed = listTimetableQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listTimetable(parsed.data, requireUser(req));
  res.status(200).json(result);
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const entry = await getTimetableById(requireParam(req, 'id'), requireUser(req));
  res.status(200).json({ timetable: entry });
}

export async function create(req: Request, res: Response): Promise<void> {
  const parsed = createTimetableSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const entry = await createTimetable(parsed.data);
  inBackground(timetableChanged('created', entry));
  await recordAuditLog({
    user: req.user ?? null,
    action: 'TIMETABLE_CREATED',
    entityType: 'Timetable',
    entityId: entry.id,
    description: `Scheduled ${entry.subject.name} on ${entry.dayOfWeek} ${entry.startTime}-${entry.endTime}.`,
  });
  res.status(201).json({ timetable: entry, message: 'Schedule created successfully.' });
}

export async function update(req: Request, res: Response): Promise<void> {
  const parsed = updateTimetableSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const id = requireParam(req, 'id');
  const before = await prisma.timetable.findUnique({ where: { id }, select: { teacherId: true } });
  const entry = await updateTimetable(id, parsed.data);
  inBackground(timetableChanged('updated', entry, before?.teacherId));
  await recordAuditLog({
    user: req.user ?? null,
    action: 'TIMETABLE_UPDATED',
    entityType: 'Timetable',
    entityId: entry.id,
    description: `Updated schedule for ${entry.subject.name} (${entry.dayOfWeek} ${entry.startTime}-${entry.endTime}).`,
  });
  res.status(200).json({ timetable: entry, message: 'Schedule updated successfully.' });
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const parsed = updateTimetableStatusSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const entry = await updateTimetableStatus(requireParam(req, 'id'), parsed.data);
  const isActive = parsed.data.status === 'ACTIVE';
  inBackground(timetableChanged(isActive ? 'reactivated' : 'deactivated', entry));
  const message = isActive ? 'Schedule reactivated successfully.' : 'Schedule deactivated successfully.';
  await recordAuditLog({
    user: req.user ?? null,
    action: isActive ? 'TIMETABLE_ACTIVATED' : 'TIMETABLE_DEACTIVATED',
    entityType: 'Timetable',
    entityId: entry.id,
    description: `${isActive ? 'Reactivated' : 'Deactivated'} schedule for ${entry.subject.name}.`,
  });
  res.status(200).json({ timetable: entry, message });
}
