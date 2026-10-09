import type { Request, Response } from 'express';
import { badRequestFrom, requireParam } from '../../shared/controllerHelpers';
import { recordAuditLog } from '../../shared/auditLog';
import { activeAcademicYearChanged } from '../notifications/notifications.events';
import {
  createAcademicSessionSchema,
  listAcademicSessionsQuerySchema,
  updateAcademicSessionSchema,
  updateAcademicSessionStatusSchema,
} from './academic-sessions.schemas';
import {
  createAcademicSession,
  getAcademicSessionById,
  listAcademicSessions,
  listAllActiveAcademicSessions,
  setActiveAcademicSession,
  updateAcademicSession,
  updateAcademicSessionStatus,
} from './academic-sessions.service';

export async function list(req: Request, res: Response): Promise<void> {
  const parsed = listAcademicSessionsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listAcademicSessions(parsed.data);
  res.status(200).json(result);
}

export async function listAll(_req: Request, res: Response): Promise<void> {
  const academicSessions = await listAllActiveAcademicSessions();
  res.status(200).json({ academicSessions });
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const academicSession = await getAcademicSessionById(requireParam(req, 'id'));
  res.status(200).json({ academicSession });
}

export async function create(req: Request, res: Response): Promise<void> {
  const parsed = createAcademicSessionSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const academicSession = await createAcademicSession(parsed.data);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'ACADEMIC_YEAR_CREATED',
    entityType: 'AcademicSession',
    entityId: academicSession.id,
    description: `Created academic year ${academicSession.label}.`,
  });
  res.status(201).json({ academicSession, message: 'Academic year created successfully.' });
}

export async function update(req: Request, res: Response): Promise<void> {
  const parsed = updateAcademicSessionSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const academicSession = await updateAcademicSession(requireParam(req, 'id'), parsed.data);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'ACADEMIC_YEAR_UPDATED',
    entityType: 'AcademicSession',
    entityId: academicSession.id,
    description: `Updated academic year ${academicSession.label}.`,
  });
  res.status(200).json({ academicSession, message: 'Academic year updated successfully.' });
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const parsed = updateAcademicSessionStatusSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const academicSession = await updateAcademicSessionStatus(requireParam(req, 'id'), parsed.data);
  const isActive = parsed.data.status === 'ACTIVE';
  const message = isActive ? 'Academic year reactivated successfully.' : 'Academic year deactivated successfully.';
  await recordAuditLog({
    user: req.user ?? null,
    action: isActive ? 'ACADEMIC_YEAR_ACTIVATED' : 'ACADEMIC_YEAR_DEACTIVATED',
    entityType: 'AcademicSession',
    entityId: academicSession.id,
    description: `${isActive ? 'Reactivated' : 'Deactivated'} academic year ${academicSession.label}.`,
  });
  res.status(200).json({ academicSession, message });
}

export async function activate(req: Request, res: Response): Promise<void> {
  const academicSession = await setActiveAcademicSession(requireParam(req, 'id'));
  await activeAcademicYearChanged(academicSession, req.user ?? null);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'ACADEMIC_YEAR_SET_ACTIVE',
    entityType: 'AcademicSession',
    entityId: academicSession.id,
    description: `Set ${academicSession.label} as the active academic year.`,
  });
  res.status(200).json({ academicSession, message: `${academicSession.label} is now the active academic year.` });
}
