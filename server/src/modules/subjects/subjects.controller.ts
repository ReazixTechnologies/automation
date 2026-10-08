import type { Request, Response } from 'express';
import { badRequestFrom, requireParam } from '../../shared/controllerHelpers';
import { recordAuditLog } from '../../shared/auditLog';
import {
  createSubjectSchema,
  listSubjectsQuerySchema,
  updateSubjectSchema,
  updateSubjectStatusSchema,
} from './subjects.schemas';
import {
  createSubject,
  getSubjectById,
  listAllActiveSubjects,
  listSubjects,
  updateSubject,
  updateSubjectStatus,
} from './subjects.service';

export async function list(req: Request, res: Response): Promise<void> {
  const parsed = listSubjectsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listSubjects(parsed.data);
  res.status(200).json(result);
}

export async function listAll(_req: Request, res: Response): Promise<void> {
  const subjects = await listAllActiveSubjects();
  res.status(200).json({ subjects });
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const subject = await getSubjectById(requireParam(req, 'id'));
  res.status(200).json({ subject });
}

export async function create(req: Request, res: Response): Promise<void> {
  const parsed = createSubjectSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const subject = await createSubject(parsed.data);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'SUBJECT_CREATED',
    entityType: 'AcademicSubject',
    entityId: subject.id,
    description: `Created subject ${subject.name} (${subject.code}).`,
  });
  res.status(201).json({ subject, message: 'Subject created successfully.' });
}

export async function update(req: Request, res: Response): Promise<void> {
  const parsed = updateSubjectSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const subject = await updateSubject(requireParam(req, 'id'), parsed.data);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'SUBJECT_UPDATED',
    entityType: 'AcademicSubject',
    entityId: subject.id,
    description: `Updated subject ${subject.name} (${subject.code}).`,
  });
  res.status(200).json({ subject, message: 'Subject updated successfully.' });
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const parsed = updateSubjectStatusSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const subject = await updateSubjectStatus(requireParam(req, 'id'), parsed.data);
  const isActive = parsed.data.status === 'ACTIVE';
  const message = isActive ? 'Subject reactivated successfully.' : 'Subject deactivated successfully.';
  await recordAuditLog({
    user: req.user ?? null,
    action: isActive ? 'SUBJECT_ACTIVATED' : 'SUBJECT_DEACTIVATED',
    entityType: 'AcademicSubject',
    entityId: subject.id,
    description: `${isActive ? 'Reactivated' : 'Deactivated'} subject ${subject.name}.`,
  });
  res.status(200).json({ subject, message });
}
