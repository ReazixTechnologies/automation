import { RecordStatus } from '@prisma/client';
import { z } from 'zod';

const nameSchema = z
  .string({ required_error: 'Department name is required.' })
  .trim()
  .min(3, 'Department name must be at least 3 characters.')
  .max(100, 'Department name must be 100 characters or fewer.');

const codeSchema = z
  .string({ required_error: 'Department code is required.' })
  .trim()
  .toUpperCase()
  .min(2, 'Department code must be at least 2 characters.')
  .max(10, 'Department code must be 10 characters or fewer.')
  .regex(/^[A-Z0-9]+$/, 'Department code may only contain letters and numbers.');

const descriptionSchema = z
  .string()
  .trim()
  .max(600, 'Description must be 600 characters or fewer.')
  .optional()
  .or(z.literal(''));

const establishedYearSchema = z.coerce
  .number()
  .int()
  .min(1900, 'Please enter a valid year.')
  .max(new Date().getFullYear(), 'Please enter a valid year.')
  .optional();

const intakeSchema = z.coerce.number().int().min(1, 'Intake must be at least 1.').max(10000, 'Please enter a valid intake.').optional();

const headOfDepartmentSchema = z.string().trim().max(100, 'Name must be 100 characters or fewer.').optional().or(z.literal(''));

const statusSchema = z.nativeEnum(RecordStatus, {
  errorMap: () => ({ message: 'Please select a status.' }),
});

export const createDepartmentSchema = z.object({
  name: nameSchema,
  code: codeSchema,
  description: descriptionSchema,
  establishedYear: establishedYearSchema,
  intake: intakeSchema,
  headOfDepartment: headOfDepartmentSchema,
  status: statusSchema.default('ACTIVE'),
});

export const updateDepartmentSchema = createDepartmentSchema;

export const updateDepartmentStatusSchema = z.object({ status: statusSchema });

export const listDepartmentsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: statusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(10),
});

export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>;
export type UpdateDepartmentStatusInput = z.infer<typeof updateDepartmentStatusSchema>;
export type ListDepartmentsQuery = z.infer<typeof listDepartmentsQuerySchema>;
