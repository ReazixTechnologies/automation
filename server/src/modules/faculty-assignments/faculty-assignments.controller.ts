import type { Request, Response } from 'express';
import { badRequestFrom, requireParam } from '../../shared/controllerHelpers';
import { recordAuditLog } from '../../shared/auditLog';
import {
  createFacultyAssignmentSchema,
  listFacultyAssignmentsQuerySchema,
  updateFacultyAssignmentSchema,
  updateFacultyAssignmentStatusSchema,
} from './faculty-assignments.schemas';
import {
  createFacultyAssignment,
  listFacultyAssignments,
  updateFacultyAssignment,
  updateFacultyAssignmentStatus,
} from './faculty-assignments.service';

export async function list(req: Request, res: Response): Promise<void> {
  const parsed = listFacultyAssignmentsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listFacultyAssignments(parsed.data);
  res.status(200).json(result);
}

export async function create(req: Request, res: Response): Promise<void> {
  const parsed = createFacultyAssignmentSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const assignment = await createFacultyAssignment(parsed.data);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'ASSIGNMENT_CREATED',
    entityType: 'FacultySubjectAssignment',
    entityId: assignment.id,
    description: `Assigned ${assignment.teacher.name} to teach ${assignment.subject.name}.`,
  });
  res.status(201).json({ assignment, message: 'Faculty assigned to subject successfully.' });
}

export async function update(req: Request, res: Response): Promise<void> {
  const parsed = updateFacultyAssignmentSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const assignment = await updateFacultyAssignment(requireParam(req, 'id'), parsed.data);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'ASSIGNMENT_UPDATED',
    entityType: 'FacultySubjectAssignment',
    entityId: assignment.id,
    description: `Updated assignment: ${assignment.teacher.name} → ${assignment.subject.name}.`,
  });
  res.status(200).json({ assignment, message: 'Assignment updated successfully.' });
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const parsed = updateFacultyAssignmentStatusSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const assignment = await updateFacultyAssignmentStatus(requireParam(req, 'id'), parsed.data);
  const isActive = parsed.data.status === 'ACTIVE';
  const message = isActive ? 'Assignment reactivated successfully.' : 'Assignment deactivated successfully.';
  await recordAuditLog({
    user: req.user ?? null,
    action: isActive ? 'ASSIGNMENT_ACTIVATED' : 'ASSIGNMENT_DEACTIVATED',
    entityType: 'FacultySubjectAssignment',
    entityId: assignment.id,
    description: `${isActive ? 'Reactivated' : 'Deactivated'} assignment: ${assignment.teacher.name} → ${assignment.subject.name}.`,
  });
  res.status(200).json({ assignment, message });
}
