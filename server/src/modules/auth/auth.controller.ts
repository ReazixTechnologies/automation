import type { Request, Response } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../../utils/apiError';
import { signAccessToken } from '../../utils/jwt';
import { clearAuthCookie, setAuthCookie } from './auth.cookie';
import { changePasswordSchema, loginSchema, registerSchema, updateProfileSchema } from './auth.schemas';
import { authenticateUser, changeOwnPassword, registerUser, updateOwnProfile } from './auth.service';
import { recordAuditLog } from '../../shared/auditLog';
import { passwordChangedBySelf, registrationAwaitingApproval } from '../notifications/notifications.events';

/** Turns a Zod failure into the { field: message } shape the forms render. */
function toFieldErrors(error: ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !(field in fieldErrors)) {
      fieldErrors[field] = issue.message;
    }
  }
  return fieldErrors;
}

function badRequestFrom(error: ZodError): ApiError {
  const fieldErrors = toFieldErrors(error);
  return ApiError.badRequest(
    Object.values(fieldErrors)[0] ?? 'Please check the form and try again.',
    fieldErrors,
  );
}

export async function register(req: Request, res: Response): Promise<void> {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const { user, requiresApproval } = await registerUser(parsed.data);
  if (requiresApproval) await registrationAwaitingApproval(user);

  res.status(201).json({
    user,
    requiresApproval,
    message: requiresApproval
      ? 'Registration submitted. An administrator will verify your details — you can sign in once your account is approved.'
      : 'Account created successfully. You can now sign in.',
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const user = await authenticateUser(parsed.data);
  const remember = parsed.data.remember ?? false;
  const token = signAccessToken({ userId: user.id, role: user.role }, remember);

  setAuthCookie(res, token, remember);
  await recordAuditLog({ user, action: 'LOGIN', entityType: 'User', entityId: user.id, description: `${user.name} signed in.` });
  res.status(200).json({ user });
}

export async function logout(_req: Request, res: Response): Promise<void> {
  clearAuthCookie(res);
  res.status(200).json({ message: 'Signed out.' });
}

export async function me(req: Request, res: Response): Promise<void> {
  // `authenticateToken` has already resolved and attached the current user.
  if (!req.user) throw ApiError.unauthorized();
  res.status(200).json({ user: req.user });
}

export async function updateProfile(req: Request, res: Response): Promise<void> {
  if (!req.user) throw ApiError.unauthorized();
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const user = await updateOwnProfile(req.user.id, parsed.data);
  await recordAuditLog({
    user,
    action: 'PROFILE_UPDATED',
    entityType: 'User',
    entityId: user.id,
    description: `${user.name} updated their profile.`,
  });
  res.status(200).json({ user, message: 'Profile updated successfully.' });
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  if (!req.user) throw ApiError.unauthorized();
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  await changeOwnPassword(req.user.id, parsed.data);
  await passwordChangedBySelf(req.user);
  await recordAuditLog({
    user: req.user,
    action: 'PASSWORD_CHANGED',
    entityType: 'User',
    entityId: req.user.id,
    description: `${req.user.name} changed their password.`,
  });
  res.status(200).json({ message: 'Password changed successfully.' });
}
