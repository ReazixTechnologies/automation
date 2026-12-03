import { AcademicYear, Course, Department, Division, EnrollmentStatus } from '@prisma/client';
import { z } from 'zod';

/**
 * Server-side validation for Student Management.
 *
 * Mirrors the client's `studentFormSchema` (client/src/lib/studentValidation.ts)
 * for instant feedback, but — same rule as Module 1 — this copy is the one
 * that actually decides.
 */

const nameSchema = z
  .string({ required_error: 'Student name is required.' })
  .trim()
  .min(3, 'Student name must be at least 3 characters.')
  .max(80, 'Student name must be 80 characters or fewer.')
  .regex(/^[\p{L}][\p{L}\s.'-]*$/u, "Student name may only contain letters, spaces, apostrophes, dots and hyphens.");

const emailSchema = z
  .string({ required_error: 'Email is required.' })
  .trim()
  .toLowerCase()
  .min(1, 'Email is required.')
  .email('Please enter a valid email address.')
  .max(120, 'Email must be 120 characters or fewer.');

export const prnSchema = z
  .string({ required_error: 'PRN is required.' })
  .trim()
  .toUpperCase()
  .min(4, 'PRN must be at least 4 characters.')
  .max(20, 'PRN must be 20 characters or fewer.')
  .regex(/^[A-Z0-9]+$/, 'PRN may only contain letters and numbers.');

export const rollNumberSchema = z
  .string({ required_error: 'Roll number is required.' })
  .trim()
  .toUpperCase()
  .min(1, 'Roll number is required.')
  .max(10, 'Roll number must be 10 characters or fewer.')
  .regex(/^[A-Z0-9]+$/, 'Roll number may only contain letters and numbers.');

export const mobileSchema = z
  .string({ required_error: 'Mobile number is required.' })
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Please enter a valid 10-digit mobile number.');

export const departmentSchema = z.nativeEnum(Department, {
  errorMap: () => ({ message: 'Please select a department.' }),
});
export const courseSchema = z.nativeEnum(Course, { errorMap: () => ({ message: 'Please select a course.' }) });
export const yearSchema = z.nativeEnum(AcademicYear, { errorMap: () => ({ message: 'Please select a year.' }) });
export const divisionSchema = z.nativeEnum(Division, { errorMap: () => ({ message: 'Please select a division.' }) });
const enrollmentStatusSchema = z.nativeEnum(EnrollmentStatus, {
  errorMap: () => ({ message: 'Please select an enrollment status.' }),
});

// Deliberately a URL, not a file upload: Module 2 has no file-storage
// infrastructure yet. Left blank, the UI renders an initials avatar instead.
const profilePhotoSchema = z
  .string()
  .trim()
  .url('Please enter a valid image URL.')
  .max(500)
  .optional()
  .or(z.literal(''));

const dateOfBirthSchema = z
  .string()
  .trim()
  .optional()
  .or(z.literal(''))
  .refine(
    (value) => !value || (!Number.isNaN(Date.parse(value)) && new Date(value) <= new Date()),
    'Please enter a valid date of birth.',
  );

const addressSchema = z.string().trim().max(200, 'Address must be 200 characters or fewer.').optional().or(z.literal(''));

export const createStudentSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  prn: prnSchema,
  rollNumber: rollNumberSchema,
  mobile: mobileSchema,
  department: departmentSchema,
  course: courseSchema,
  year: yearSchema,
  division: divisionSchema,
  profilePhoto: profilePhotoSchema,
  dateOfBirth: dateOfBirthSchema,
  address: addressSchema,
  enrollmentStatus: enrollmentStatusSchema.default('ACTIVE'),
});

// Any valid address is accepted (institutional or personal, e.g. @gmail.com).
// Email is a sign-in identifier, so uniqueness is still enforced on save.
export const updateStudentSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  prn: prnSchema,
  rollNumber: rollNumberSchema,
  mobile: mobileSchema,
  department: departmentSchema,
  course: courseSchema,
  year: yearSchema,
  division: divisionSchema,
  profilePhoto: profilePhotoSchema,
  dateOfBirth: dateOfBirthSchema,
  address: addressSchema,
  enrollmentStatus: enrollmentStatusSchema,
});

export const updateStudentStatusSchema = z.object({
  enrollmentStatus: enrollmentStatusSchema,
});

const sortableFields = ['name', 'prn', 'rollNumber', 'year'] as const;

export const listStudentsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  department: departmentSchema.optional(),
  year: yearSchema.optional(),
  division: divisionSchema.optional(),
  status: enrollmentStatusSchema.optional(),
  sortBy: z.enum(sortableFields).default('name'),
  sortDir: z.enum(['asc', 'desc']).default('asc'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
export type UpdateStudentStatusInput = z.infer<typeof updateStudentStatusSchema>;
export type ListStudentsQuery = z.infer<typeof listStudentsQuerySchema>;
