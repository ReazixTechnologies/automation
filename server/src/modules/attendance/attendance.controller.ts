import type { Request, Response } from 'express';
import { badRequestFrom } from '../../shared/controllerHelpers';
import { listAttendanceRecordsQuerySchema, listAttendanceSessionsQuerySchema } from './attendance.schemas';
import { listAttendanceRecords, listAttendanceSessions } from './attendance.service';

export async function listSessions(req: Request, res: Response): Promise<void> {
  const parsed = listAttendanceSessionsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listAttendanceSessions(parsed.data);
  res.status(200).json(result);
}

export async function listRecords(req: Request, res: Response): Promise<void> {
  const parsed = listAttendanceRecordsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listAttendanceRecords(parsed.data);
  res.status(200).json(result);
}
