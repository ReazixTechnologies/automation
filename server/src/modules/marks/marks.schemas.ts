import { AcademicYear, AssessmentType, Department, Division } from '@prisma/client';
import { z } from 'zod';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const titleSchema = z
  .string({ required_error: 'Please enter a title.' })
  .trim()
  .min(2, 'Title must be at least 2 characters.')
  .max(80, 'Title must be 80 characters or fewer.');
const typeSchema = z.nativeEnum(AssessmentType, { errorMap: () => ({ message: 'Please select an assessment type.' }) });
const maxMarksSchema = z.coerce
  .number({ invalid_type_error: 'Maximum marks must be a number.' })
  .int('Maximum marks must be a whole number.')
  .min(1, 'Maximum marks must be between 1 and 1000.')
  .max(1000, 'Maximum marks must be between 1 and 1000.');
const examDateSchema = z
  .string()
  .trim()
  .regex(DATE_REGEX, 'Use a valid date.')
  .optional()
  .or(z.literal(''));

export const createAssessmentSchema = z.object({
  subjectId: z.string({ required_error: 'Please select a subject.' }).min(1, 'Please select a subject.'),
  department: z.nativeEnum(Department, { errorMap: () => ({ message: 'Please select a department.' }) }),
  year: z.nativeEnum(AcademicYear, { errorMap: () => ({ message: 'Please select a year.' }) }),
  division: z.nativeEnum(Division, { errorMap: () => ({ message: 'Please select a division.' }) }),
  title: titleSchema,
  type: typeSchema,
  maxMarks: maxMarksSchema,
  examDate: examDateSchema,
});

export const updateAssessmentSchema = z.object({
  title: titleSchema,
  type: typeSchema,
  maxMarks: maxMarksSchema,
  examDate: examDateSchema,
});

export const saveMarksSchema = z.object({
  entries: z
    .array(
      z.object({
        studentId: z.string().min(1),
        // null + isAbsent false = clear the entry.
        marksObtained: z.number().min(0, 'Marks cannot be negative.').nullable(),
        isAbsent: z.boolean().default(false),
        remarks: z.string().trim().max(200, 'Remarks must be 200 characters or fewer.').optional().or(z.literal('')),
      }),
    )
    .max(500, 'Too many entries in one save.'),
});

export const publishSchema = z.object({ published: z.boolean() });

export const listAssessmentsQuerySchema = z.object({
  subjectId: z.string().trim().optional(),
  department: z.nativeEnum(Department).optional(),
  year: z.nativeEnum(AcademicYear).optional(),
  division: z.nativeEnum(Division).optional(),
  type: z.nativeEnum(AssessmentType).optional(),
  published: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateAssessmentInput = z.infer<typeof createAssessmentSchema>;
export type UpdateAssessmentInput = z.infer<typeof updateAssessmentSchema>;
export type SaveMarksInput = z.infer<typeof saveMarksSchema>;
export type ListAssessmentsQuery = z.infer<typeof listAssessmentsQuerySchema>;
