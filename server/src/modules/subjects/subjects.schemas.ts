import { RecordStatus, SubjectType } from '@prisma/client';
import { z } from 'zod';

const nameSchema = z
  .string({ required_error: 'Subject name is required.' })
  .trim()
  .min(2, 'Subject name must be at least 2 characters.')
  .max(100, 'Subject name must be 100 characters or fewer.');

// Allows a trailing "*" — the official syllabus prints some codes that way
// (e.g. "RCP23FES104*") and codes are transcribed exactly as published.
const codeSchema = z
  .string({ required_error: 'Subject code is required.' })
  .trim()
  .toUpperCase()
  .min(2, 'Subject code must be at least 2 characters.')
  .max(20, 'Subject code must be 20 characters or fewer.')
  .regex(/^[A-Z0-9*]+$/, 'Subject code may only contain letters, numbers and an asterisk.');

const departmentIdSchema = z.string({ required_error: 'Please select a department.' }).min(1, 'Please select a department.');
const courseIdSchema = z.string({ required_error: 'Please select a course.' }).min(1, 'Please select a course.');

const courseCategorySchema = z.string().trim().max(10, 'Category must be 10 characters or fewer.').optional().or(z.literal(''));

const semesterSchema = z.coerce
  .number({ invalid_type_error: 'Please select a semester.' })
  .int()
  .min(1, 'Semester must be between 1 and 8.')
  .max(8, 'Semester must be between 1 and 8.');

const creditsSchema = z.coerce
  .number({ invalid_type_error: 'Credits are required.' })
  .int('Credits must be a whole number.')
  .min(1, 'Credits must be at least 1.')
  .max(10, 'Credits must be 10 or fewer.');

const subjectTypeSchema = z.nativeEnum(SubjectType, {
  errorMap: () => ({ message: 'Please select a subject type.' }),
});

const statusSchema = z.nativeEnum(RecordStatus, {
  errorMap: () => ({ message: 'Please select a status.' }),
});

export const createSubjectSchema = z.object({
  name: nameSchema,
  code: codeSchema,
  departmentId: departmentIdSchema,
  courseId: courseIdSchema,
  semester: semesterSchema,
  credits: creditsSchema,
  subjectType: subjectTypeSchema,
  courseCategory: courseCategorySchema,
  status: statusSchema.default('ACTIVE'),
});

export const updateSubjectSchema = createSubjectSchema;

export const updateSubjectStatusSchema = z.object({ status: statusSchema });

export const listSubjectsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  departmentId: z.string().trim().optional(),
  courseId: z.string().trim().optional(),
  semester: semesterSchema.optional(),
  status: statusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(10),
});

export type CreateSubjectInput = z.infer<typeof createSubjectSchema>;
export type UpdateSubjectInput = z.infer<typeof updateSubjectSchema>;
export type UpdateSubjectStatusInput = z.infer<typeof updateSubjectStatusSchema>;
export type ListSubjectsQuery = z.infer<typeof listSubjectsQuerySchema>;
