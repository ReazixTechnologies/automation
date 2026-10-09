import { z } from 'zod';

/**
 * Client-side form rules. These mirror `server/src/modules/auth/auth.schemas.ts`
 * so the user gets instant feedback, but the server re-runs the same checks and
 * is the copy that actually decides.
 */

export const loginFormSchema = z.object({
  // An email address, or the account's optional username.
  identifier: z.string().trim().min(1, 'Please enter your email or username.').max(120),
  password: z.string().min(1, 'Please enter your password.'),
  remember: z.boolean(),
});

export const registerFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, 'Full name must be at least 3 characters.')
      .max(80, 'Full name must be 80 characters or fewer.')
      .regex(
        /^[\p{L}][\p{L}\s.'-]*$/u,
        "Full name may only contain letters, spaces, apostrophes, dots and hyphens.",
      ),
    email: z
      .string()
      .trim()
      .min(1, 'Please enter your email.')
      .email('Please enter a valid email address.')
      .max(120, 'Email must be 120 characters or fewer.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(72, 'Password must be 72 characters or fewer.')
      .regex(/[A-Za-z]/, 'Password must contain at least one letter.')
      .regex(/[0-9]/, 'Password must contain at least one number.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    role: z.enum(['STUDENT', 'TEACHER'], {
      errorMap: () => ({ message: 'Please choose Student or Teacher.' }),
    }),
    acceptedTerms: z.literal(true, {
      errorMap: () => ({ message: 'Please confirm the institutional usage declaration.' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export type LoginFormValues = z.infer<typeof loginFormSchema>;
export type RegisterFormValues = z.infer<typeof registerFormSchema>;

/** Strength hint shown under the password field on the registration form. */
export function describePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3;
  label: string;
} {
  if (password.length === 0) return { score: 0, label: '' };

  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password) && /[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak password' };
  if (score === 2) return { score: 2, label: 'Reasonable password' };
  return { score: 3, label: 'Strong password' };
}
