import { AcademicYear, RecordStatus } from '@prisma/client';
import { z } from 'zod';

const nameSchema = z
  .string({ required_error: 'Division name is required.' })
  .trim()
  .toUpperCase()
  .min(1, 'Division name is required.')
  .max(10, 'Division name must be 10 characters or fewer.');

const courseIdSchema = z.string({ required_error: 'Please select a course.' }).min(1, 'Please select a course.');

const yearOfStudySchema = z.nativeEnum(AcademicYear, {
  errorMap: () => ({ message: 'Please select a year.' }),
});

const academicSessionIdSchema = z
  .string({ required_error: 'Please select an academic year.' })
  .min(1, 'Please select an academic year.');

const capacitySchema = z.coerce
  .number()
  .int('Capacity must be a whole number.')
  .min(1, 'Capacity must be at least 1.')
  .max(500, 'Capacity must be 500 or fewer.')
  .optional();

const statusSchema = z.nativeEnum(RecordStatus, {
  errorMap: () => ({ message: 'Please select a status.' }),
});

export const createDivisionSchema = z.object({
  name: nameSchema,
  courseId: courseIdSchema,
  yearOfStudy: yearOfStudySchema,
  academicSessionId: academicSessionIdSchema,
  capacity: capacitySchema,
  status: statusSchema.default('ACTIVE'),
});

export const updateDivisionSchema = createDivisionSchema;

export const updateDivisionStatusSchema = z.object({ status: statusSchema });

export const listDivisionsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  courseId: z.string().trim().optional(),
  yearOfStudy: yearOfStudySchema.optional(),
  academicSessionId: z.string().trim().optional(),
  status: statusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(10),
});

export type CreateDivisionInput = z.infer<typeof createDivisionSchema>;
export type UpdateDivisionInput = z.infer<typeof updateDivisionSchema>;
export type UpdateDivisionStatusInput = z.infer<typeof updateDivisionStatusSchema>;
export type ListDivisionsQuery = z.infer<typeof listDivisionsQuerySchema>;
