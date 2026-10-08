import { z } from 'zod';
import { ENROLLMENT_STATUSES } from '@/types/student';

/**
 * Client-side rules for the Add/Edit Student form. Mirrors
 * `server/src/modules/students/students.schemas.ts` for instant feedback —
 * the server copy is the one that actually decides.
 */

const nameSchema = z
  .string()
  .trim()
  .min(3, 'Student name must be at least 3 characters.')
  .max(80, 'Student name must be 80 characters or fewer.')
  .regex(/^[\p{L}][\p{L}\s.'-]*$/u, "Student name may only contain letters, spaces, apostrophes, dots and hyphens.");

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Email is required.')
  .email('Please enter a valid email address.')
  .max(120, 'Email must be 120 characters or fewer.');

const prnSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(4, 'PRN must be at least 4 characters.')
  .max(20, 'PRN must be 20 characters or fewer.')
  .regex(/^[A-Z0-9]+$/, 'PRN may only contain letters and numbers.');

const rollNumberSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(1, 'Roll number is required.')
  .max(10, 'Roll number must be 10 characters or fewer.')
  .regex(/^[A-Z0-9]+$/, 'Roll number may only contain letters and numbers.');

const mobileSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Please enter a valid 10-digit mobile number.');

// The <select> only ever offers values the server-provided /options list
// contains, so a plain "non-empty" check is enough here — the server enum
// validation is what actually decides, per this project's client/server split.
const departmentSchema = z.string().min(1, 'Please select a department.');
const courseSchema = z.string().min(1, 'Please select a course.');
const yearSchema = z.string().min(1, 'Please select a year.');
const divisionSchema = z.string().min(1, 'Please select a division.');
const enrollmentStatusSchema = z.enum(ENROLLMENT_STATUSES, {
  errorMap: () => ({ message: 'Please select an enrollment status.' }),
});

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

const addressSchema = z
  .string()
  .trim()
  .max(200, 'Address must be 200 characters or fewer.')
  .optional()
  .or(z.literal(''));

export const addStudentFormSchema = z.object({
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

// Email is read-only on edit — see StudentForm.
export const editStudentFormSchema = addStudentFormSchema.omit({ email: true });

export type AddStudentFormValues = z.infer<typeof addStudentFormSchema>;
export type EditStudentFormValues = z.infer<typeof editStudentFormSchema>;
