import { z } from 'zod';
import {
  courseSchema,
  departmentSchema,
  divisionSchema,
  mobileSchema,
  prnSchema,
  rollNumberSchema,
  yearSchema,
} from '../students/students.schemas';

/**
 * Server-side validation. The client validates the same rules with the same
 * messages for fast feedback, but this is the copy that actually decides —
 * the client is never trusted.
 */

const nameSchema = z
  .string({ required_error: 'Please enter your full name.' })
  .trim()
  .min(3, 'Full name must be at least 3 characters.')
  .max(80, 'Full name must be 80 characters or fewer.')
  .regex(/^[\p{L}][\p{L}\s.'-]*$/u, 'Full name may only contain letters, spaces, apostrophes, dots and hyphens.');

const emailSchema = z
  .string({ required_error: 'Please enter your email.' })
  .trim()
  .toLowerCase()
  .min(1, 'Please enter your email.')
  .email('Please enter a valid email address.')
  .max(120, 'Email must be 120 characters or fewer.');

const passwordSchema = z
  .string({ required_error: 'Please enter a password.' })
  .min(8, 'Password must be at least 8 characters.')
  .max(72, 'Password must be 72 characters or fewer.')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter.')
  .regex(/[0-9]/, 'Password must contain at least one number.');

/**
 * Public registration deliberately does NOT accept ADMIN. Administrator
 * accounts are provisioned by seeding/DB only, so no one can self-promote by
 * editing the request body. See README → "Why ADMIN is not self-service".
 */
export const registerSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string({ required_error: 'Please confirm your password.' }),
    role: z.enum(['STUDENT', 'TEACHER'], {
      errorMap: () => ({ message: 'Please choose Student or Teacher.' }),
    }),
    acceptedTerms: z.literal(true, {
      errorMap: () => ({ message: 'Please confirm the institutional usage declaration.' }),
    }),
    // Student academic details. Required when role is STUDENT (checked below)
    // so a self-registered student gets a real Student record — without one,
    // attendance, timetable and marks have nothing to link the account to.
    prn: prnSchema.optional(),
    rollNumber: rollNumberSchema.optional(),
    mobile: mobileSchema.optional(),
    department: departmentSchema.optional(),
    course: courseSchema.optional(),
    year: yearSchema.optional(),
    division: divisionSchema.optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })
  .superRefine((data, ctx) => {
    if (data.role !== 'STUDENT') return;
    const required: [keyof typeof data, string][] = [
      ['prn', 'PRN is required.'],
      ['rollNumber', 'Roll number is required.'],
      ['mobile', 'Mobile number is required.'],
      ['department', 'Please select a department.'],
      ['course', 'Please select a course.'],
      ['year', 'Please select a year.'],
      ['division', 'Please select a division.'],
    ];
    for (const [field, message] of required) {
      if (data[field] === undefined) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message });
    }
  });

export const updateProfileSchema = z.object({
  name: nameSchema,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ required_error: 'Please enter your current password.' }).min(1, 'Please enter your current password.'),
    newPassword: passwordSchema,
    confirmNewPassword: z.string({ required_error: 'Please confirm your new password.' }),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'Passwords do not match.',
    path: ['confirmNewPassword'],
  });

export const loginSchema = z.object({
  // An email address, or the account's optional username.
  identifier: z
    .string({ required_error: 'Please enter your email or username.' })
    .trim()
    .min(1, 'Please enter your email or username.')
    .max(120, 'Please enter a valid email or username.'),
  password: z.string({ required_error: 'Please enter your password.' }).min(1, 'Please enter your password.'),
  remember: z.boolean().optional().default(false),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
