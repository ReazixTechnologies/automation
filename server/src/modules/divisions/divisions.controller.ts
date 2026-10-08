import type { Request, Response } from 'express';
import { badRequestFrom, requireParam } from '../../shared/controllerHelpers';
import { recordAuditLog } from '../../shared/auditLog';
import {
  createDivisionSchema,
  listDivisionsQuerySchema,
  updateDivisionSchema,
  updateDivisionStatusSchema,
} from './divisions.schemas';
import {
  createDivision,
  getDivisionById,
  listDivisions,
  updateDivision,
  updateDivisionStatus,
} from './divisions.service';

export async function list(req: Request, res: Response): Promise<void> {
  const parsed = listDivisionsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listDivisions(parsed.data);
  res.status(200).json(result);
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const division = await getDivisionById(requireParam(req, 'id'));
  res.status(200).json({ division });
}

export async function create(req: Request, res: Response): Promise<void> {
  const parsed = createDivisionSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const division = await createDivision(parsed.data);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'DIVISION_CREATED',
    entityType: 'AcademicDivision',
    entityId: division.id,
    description: `Created division ${division.name} (${division.course.name}).`,
  });
  res.status(201).json({ division, message: 'Division created successfully.' });
}

export async function update(req: Request, res: Response): Promise<void> {
  const parsed = updateDivisionSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const division = await updateDivision(requireParam(req, 'id'), parsed.data);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'DIVISION_UPDATED',
    entityType: 'AcademicDivision',
    entityId: division.id,
    description: `Updated division ${division.name} (${division.course.name}).`,
  });
  res.status(200).json({ division, message: 'Division updated successfully.' });
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const parsed = updateDivisionStatusSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const division = await updateDivisionStatus(requireParam(req, 'id'), parsed.data);
  const isActive = parsed.data.status === 'ACTIVE';
  const message = isActive ? 'Division reactivated successfully.' : 'Division deactivated successfully.';
  await recordAuditLog({
    user: req.user ?? null,
    action: isActive ? 'DIVISION_ACTIVATED' : 'DIVISION_DEACTIVATED',
    entityType: 'AcademicDivision',
    entityId: division.id,
    description: `${isActive ? 'Reactivated' : 'Deactivated'} division ${division.name}.`,
  });
  res.status(200).json({ division, message });
}
