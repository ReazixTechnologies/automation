import { RecordStatus } from '@prisma/client';
import { z } from 'zod';

const labelSchema = z
  .string({ required_error: 'Academic year label is required.' })
  .trim()
  .min(4, 'Academic year label must be at least 4 characters.')
  .max(20, 'Academic year label must be 20 characters or fewer.');

const dateSchema = z
  .string()
  .trim()
  .optional()
  .or(z.literal(''))
  .refine((value) => !value || !Number.isNaN(Date.parse(value)), 'Please enter a valid date.');

const statusSchema = z.nativeEnum(RecordStatus, {
  errorMap: () => ({ message: 'Please select a status.' }),
});

export const createAcademicSessionSchema = z.object({
  label: labelSchema,
  startDate: dateSchema,
  endDate: dateSchema,
  status: statusSchema.default('ACTIVE'),
});

export const updateAcademicSessionSchema = createAcademicSessionSchema;

export const updateAcademicSessionStatusSchema = z.object({ status: statusSchema });

export const listAcademicSessionsQuerySchema = z.object({
  status: statusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(10),
});

export type CreateAcademicSessionInput = z.infer<typeof createAcademicSessionSchema>;
export type UpdateAcademicSessionInput = z.infer<typeof updateAcademicSessionSchema>;
export type UpdateAcademicSessionStatusInput = z.infer<typeof updateAcademicSessionStatusSchema>;
export type ListAcademicSessionsQuery = z.infer<typeof listAcademicSessionsQuerySchema>;
