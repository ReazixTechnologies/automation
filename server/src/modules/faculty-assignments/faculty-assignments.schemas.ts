import { RecordStatus } from '@prisma/client';
import { z } from 'zod';

const teacherIdSchema = z.string({ required_error: 'Please select a faculty member.' }).min(1, 'Please select a faculty member.');
const subjectIdSchema = z.string({ required_error: 'Please select a subject.' }).min(1, 'Please select a subject.');
const academicSessionIdSchema = z
  .string({ required_error: 'Please select an academic year.' })
  .min(1, 'Please select an academic year.');

const statusSchema = z.nativeEnum(RecordStatus, {
  errorMap: () => ({ message: 'Please select a status.' }),
});

export const createFacultyAssignmentSchema = z.object({
  teacherId: teacherIdSchema,
  subjectId: subjectIdSchema,
  academicSessionId: academicSessionIdSchema,
  status: statusSchema.default('ACTIVE'),
});

export const updateFacultyAssignmentSchema = createFacultyAssignmentSchema;

export const updateFacultyAssignmentStatusSchema = z.object({ status: statusSchema });

export const listFacultyAssignmentsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  teacherId: z.string().trim().optional(),
  subjectId: z.string().trim().optional(),
  departmentId: z.string().trim().optional(),
  status: statusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(10),
});

export type CreateFacultyAssignmentInput = z.infer<typeof createFacultyAssignmentSchema>;
export type UpdateFacultyAssignmentInput = z.infer<typeof updateFacultyAssignmentSchema>;
export type UpdateFacultyAssignmentStatusInput = z.infer<typeof updateFacultyAssignmentStatusSchema>;
export type ListFacultyAssignmentsQuery = z.infer<typeof listFacultyAssignmentsQuerySchema>;
