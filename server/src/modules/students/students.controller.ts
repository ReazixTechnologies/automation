import type { Request, Response } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../../utils/apiError';
import { recordAuditLog } from '../../shared/auditLog';
import { buildStudentOptions } from './students.options';
import {
  createStudentSchema,
  listStudentsQuerySchema,
  updateStudentSchema,
  updateStudentStatusSchema,
} from './students.schemas';
import {
  createStudent,
  getStudentById,
  getStudentStats,
  listStudents,
  updateStudent,
  updateStudentStatus,
} from './students.service';

function toFieldErrors(error: ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !(field in fieldErrors)) {
      fieldErrors[field] = issue.message;
    }
  }
  return fieldErrors;
}

function badRequestFrom(error: ZodError): ApiError {
  const fieldErrors = toFieldErrors(error);
  return ApiError.badRequest(
    Object.values(fieldErrors)[0] ?? 'Please check the form and try again.',
    fieldErrors,
  );
}

/** Express types a route param as possibly undefined; the route pattern guarantees it isn't. */
function requireParam(req: Request, name: string): string {
  const value = req.params[name];
  if (!value) throw ApiError.badRequest(`Missing required "${name}" parameter.`);
  return value;
}

export async function getOptions(_req: Request, res: Response): Promise<void> {
  res.status(200).json(buildStudentOptions());
}

export async function getStats(_req: Request, res: Response): Promise<void> {
  const stats = await getStudentStats();
  res.status(200).json(stats);
}

export async function list(req: Request, res: Response): Promise<void> {
  const parsed = listStudentsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listStudents(parsed.data);
  res.status(200).json(result);
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const student = await getStudentById(requireParam(req, 'id'));
  res.status(200).json({ student });
}

export async function create(req: Request, res: Response): Promise<void> {
  const parsed = createStudentSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const { student, temporaryPassword } = await createStudent(parsed.data);

  await recordAuditLog({
    user: req.user ?? null,
    action: 'STUDENT_CREATED',
    entityType: 'Student',
    entityId: student.id,
    description: `Created student ${student.user.name} (${student.prn}).`,
  });

  res.status(201).json({
    student,
    temporaryPassword,
    message: 'Student added successfully.',
  });
}

export async function update(req: Request, res: Response): Promise<void> {
  const parsed = updateStudentSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const student = await updateStudent(requireParam(req, 'id'), parsed.data);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'STUDENT_UPDATED',
    entityType: 'Student',
    entityId: student.id,
    description: `Updated student ${student.user.name} (${student.prn}).`,
  });
  res.status(200).json({ student, message: 'Student details updated successfully.' });
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const parsed = updateStudentStatusSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const student = await updateStudentStatus(requireParam(req, 'id'), parsed.data);
  const isActive = parsed.data.enrollmentStatus === 'ACTIVE';
  const message = isActive ? 'Student reactivated successfully.' : 'Student deactivated successfully.';

  await recordAuditLog({
    user: req.user ?? null,
    action: isActive ? 'STUDENT_ACTIVATED' : 'STUDENT_DEACTIVATED',
    entityType: 'Student',
    entityId: student.id,
    description: `${isActive ? 'Reactivated' : 'Deactivated'} student ${student.user.name} (${student.prn}).`,
  });

  res.status(200).json({ student, message });
}
