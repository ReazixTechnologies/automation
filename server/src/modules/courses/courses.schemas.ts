import { RecordStatus } from '@prisma/client';
import { z } from 'zod';

const nameSchema = z
  .string({ required_error: 'Course name is required.' })
  .trim()
  .min(3, 'Course name must be at least 3 characters.')
  .max(100, 'Course name must be 100 characters or fewer.');

const codeSchema = z
  .string({ required_error: 'Course code is required.' })
  .trim()
  .toUpperCase()
  .min(2, 'Course code must be at least 2 characters.')
  .max(15, 'Course code must be 15 characters or fewer.')
  .regex(/^[A-Z0-9]+$/, 'Course code may only contain letters and numbers.');

const departmentIdSchema = z.string({ required_error: 'Please select a department.' }).min(1, 'Please select a department.');

const durationYearsSchema = z.coerce
  .number({ invalid_type_error: 'Duration is required.' })
  .int('Duration must be a whole number of years.')
  .min(1, 'Duration must be at least 1 year.')
  .max(6, 'Duration must be 6 years or fewer.');

const statusSchema = z.nativeEnum(RecordStatus, {
  errorMap: () => ({ message: 'Please select a status.' }),
});

export const createCourseSchema = z.object({
  name: nameSchema,
  code: codeSchema,
  departmentId: departmentIdSchema,
  durationYears: durationYearsSchema,
  status: statusSchema.default('ACTIVE'),
});

export const updateCourseSchema = createCourseSchema;

export const updateCourseStatusSchema = z.object({ status: statusSchema });

export const listCoursesQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  departmentId: z.string().trim().optional(),
  status: statusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(10),
});

export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;
export type UpdateCourseStatusInput = z.infer<typeof updateCourseStatusSchema>;
export type ListCoursesQuery = z.infer<typeof listCoursesQuerySchema>;
