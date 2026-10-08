import type { Request, Response } from 'express';
import { badRequestFrom, requireParam } from '../../shared/controllerHelpers';
import { recordAuditLog } from '../../shared/auditLog';
import { buildFacultyOptions } from './faculty.options';
import {
  createFacultySchema,
  listFacultyQuerySchema,
  updateFacultySchema,
  updateFacultyStatusSchema,
} from './faculty.schemas';
import {
  createFaculty,
  getFacultyAssignments,
  getFacultyById,
  listFaculty,
  updateFaculty,
  updateFacultyStatus,
} from './faculty.service';

export async function getOptions(_req: Request, res: Response): Promise<void> {
  res.status(200).json(await buildFacultyOptions());
}

export async function list(req: Request, res: Response): Promise<void> {
  const parsed = listFacultyQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listFaculty(parsed.data);
  res.status(200).json(result);
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const id = requireParam(req, 'id');
  const [faculty, assignments] = await Promise.all([getFacultyById(id), getFacultyAssignments(id)]);
  res.status(200).json({ faculty, assignments });
}

export async function create(req: Request, res: Response): Promise<void> {
  const parsed = createFacultySchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const { faculty, temporaryPassword } = await createFaculty(parsed.data);

  await recordAuditLog({
    user: req.user ?? null,
    action: 'FACULTY_CREATED',
    entityType: 'Teacher',
    entityId: faculty.id,
    description: `Created faculty ${faculty.user.name} (${faculty.employeeId}).`,
  });

  res.status(201).json({ faculty, temporaryPassword, message: 'Faculty added successfully.' });
}

export async function update(req: Request, res: Response): Promise<void> {
  const parsed = updateFacultySchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const faculty = await updateFaculty(requireParam(req, 'id'), parsed.data);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'FACULTY_UPDATED',
    entityType: 'Teacher',
    entityId: faculty.id,
    description: `Updated faculty ${faculty.user.name} (${faculty.employeeId}).`,
  });
  res.status(200).json({ faculty, message: 'Faculty updated successfully.' });
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const parsed = updateFacultyStatusSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const faculty = await updateFacultyStatus(requireParam(req, 'id'), parsed.data);
  const isActive = parsed.data.status === 'ACTIVE';
  const message = isActive ? 'Faculty reactivated successfully.' : 'Faculty deactivated successfully.';

  await recordAuditLog({
    user: req.user ?? null,
    action: isActive ? 'FACULTY_ACTIVATED' : 'FACULTY_DEACTIVATED',
    entityType: 'Teacher',
    entityId: faculty.id,
    description: `${isActive ? 'Reactivated' : 'Deactivated'} faculty ${faculty.user.name} (${faculty.employeeId}).`,
  });

  res.status(200).json({ faculty, message });
}
