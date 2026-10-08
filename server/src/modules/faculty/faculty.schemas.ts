import { RecordStatus } from '@prisma/client';
import { z } from 'zod';

/**
 * Server-side validation for Faculty Management. Mirrors the shape of
 * `students.schemas.ts` (Module 2) — see spec §7/§8.
 */

const nameSchema = z
  .string({ required_error: 'Faculty name is required.' })
  .trim()
  .min(3, 'Faculty name must be at least 3 characters.')
  .max(80, 'Faculty name must be 80 characters or fewer.')
  .regex(/^[\p{L}][\p{L}\s.'-]*$/u, "Faculty name may only contain letters, spaces, apostrophes, dots and hyphens.");

const emailSchema = z
  .string({ required_error: 'Email is required.' })
  .trim()
  .toLowerCase()
  .min(1, 'Email is required.')
  .email('Please enter a valid email address.')
  .max(120, 'Email must be 120 characters or fewer.');

// Not restricted to [A-Z0-9]: official records use the RCPIT website's own
// record identifier verbatim (e.g. "1-439824081") — see schema.prisma comment
// on Teacher.employeeId.
const employeeIdSchema = z
  .string({ required_error: 'Employee ID is required.' })
  .trim()
  .min(1, 'Employee ID is required.')
  .max(30, 'Employee ID must be 30 characters or fewer.');

// Not published by RCPIT for any faculty member — optional, never required.
const mobileSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Please enter a valid 10-digit mobile number.')
  .optional()
  .or(z.literal(''));

const departmentIdSchema = z.string({ required_error: 'Please select a department.' }).min(1, 'Please select a department.');

// Free text, not an enum — see schema.prisma comment on Teacher.designation.
const designationSchema = z
  .string({ required_error: 'Designation is required.' })
  .trim()
  .min(2, 'Designation is required.')
  .max(80, 'Designation must be 80 characters or fewer.');

const qualificationSchema = z
  .string({ required_error: 'Qualification is required.' })
  .trim()
  .min(2, 'Qualification is required.')
  .max(120, 'Qualification must be 120 characters or fewer.');

const specializationSchema = z.string().trim().max(200, 'Area of expertise must be 200 characters or fewer.').optional().or(z.literal(''));

const experienceSchema = z.string().trim().max(40, 'Experience must be 40 characters or fewer.').optional().or(z.literal(''));

const profilePhotoSchema = z
  .string()
  .trim()
  .url('Please enter a valid image URL.')
  .max(500)
  .optional()
  .or(z.literal(''));

const statusSchema = z.nativeEnum(RecordStatus, {
  errorMap: () => ({ message: 'Please select a status.' }),
});

export const createFacultySchema = z.object({
  name: nameSchema,
  email: emailSchema,
  employeeId: employeeIdSchema,
  mobile: mobileSchema,
  departmentId: departmentIdSchema,
  designation: designationSchema,
  qualification: qualificationSchema,
  specialization: specializationSchema,
  experience: experienceSchema,
  profilePhoto: profilePhotoSchema,
  status: statusSchema.default('ACTIVE'),
});

// Email is intentionally absent — same rule as Module 2's Student edit form.
export const updateFacultySchema = z.object({
  name: nameSchema,
  employeeId: employeeIdSchema,
  mobile: mobileSchema,
  departmentId: departmentIdSchema,
  designation: designationSchema,
  qualification: qualificationSchema,
  specialization: specializationSchema,
  experience: experienceSchema,
  profilePhoto: profilePhotoSchema,
  status: statusSchema,
});

export const updateFacultyStatusSchema = z.object({ status: statusSchema });

const sortableFields = ['name', 'employeeId', 'designation'] as const;

export const listFacultyQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  departmentId: z.string().trim().optional(),
  designation: designationSchema.optional(),
  status: statusSchema.optional(),
  sortBy: z.enum(sortableFields).default('name'),
  sortDir: z.enum(['asc', 'desc']).default('asc'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export type CreateFacultyInput = z.infer<typeof createFacultySchema>;
export type UpdateFacultyInput = z.infer<typeof updateFacultySchema>;
export type UpdateFacultyStatusInput = z.infer<typeof updateFacultyStatusSchema>;
export type ListFacultyQuery = z.infer<typeof listFacultyQuerySchema>;
