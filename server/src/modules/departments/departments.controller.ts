import type { Request, Response } from 'express';
import { badRequestFrom, requireParam } from '../../shared/controllerHelpers';
import { recordAuditLog } from '../../shared/auditLog';
import {
  createDepartmentSchema,
  listDepartmentsQuerySchema,
  updateDepartmentSchema,
  updateDepartmentStatusSchema,
} from './departments.schemas';
import {
  createDepartment,
  getDepartmentById,
  listAllActiveDepartments,
  listDepartments,
  updateDepartment,
  updateDepartmentStatus,
} from './departments.service';

export async function list(req: Request, res: Response): Promise<void> {
  const parsed = listDepartmentsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listDepartments(parsed.data);
  res.status(200).json(result);
}

export async function listAll(_req: Request, res: Response): Promise<void> {
  const departments = await listAllActiveDepartments();
  res.status(200).json({ departments });
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const department = await getDepartmentById(requireParam(req, 'id'));
  res.status(200).json({ department });
}

export async function create(req: Request, res: Response): Promise<void> {
  const parsed = createDepartmentSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const department = await createDepartment(parsed.data);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'DEPARTMENT_CREATED',
    entityType: 'AcademicDepartment',
    entityId: department.id,
    description: `Created department ${department.name} (${department.code}).`,
  });
  res.status(201).json({ department, message: 'Department created successfully.' });
}

export async function update(req: Request, res: Response): Promise<void> {
  const parsed = updateDepartmentSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const department = await updateDepartment(requireParam(req, 'id'), parsed.data);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'DEPARTMENT_UPDATED',
    entityType: 'AcademicDepartment',
    entityId: department.id,
    description: `Updated department ${department.name} (${department.code}).`,
  });
  res.status(200).json({ department, message: 'Department updated successfully.' });
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const parsed = updateDepartmentStatusSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const department = await updateDepartmentStatus(requireParam(req, 'id'), parsed.data);
  const isActive = parsed.data.status === 'ACTIVE';
  const message = isActive ? 'Department reactivated successfully.' : 'Department deactivated successfully.';
  await recordAuditLog({
    user: req.user ?? null,
    action: isActive ? 'DEPARTMENT_ACTIVATED' : 'DEPARTMENT_DEACTIVATED',
    entityType: 'AcademicDepartment',
    entityId: department.id,
    description: `${isActive ? 'Reactivated' : 'Deactivated'} department ${department.name}.`,
  });
  res.status(200).json({ department, message });
}
