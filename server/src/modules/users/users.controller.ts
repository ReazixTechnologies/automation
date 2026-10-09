import type { Request, Response } from 'express';
import { ApiError } from '../../utils/apiError';
import { badRequestFrom, requireParam } from '../../shared/controllerHelpers';
import { recordAuditLog } from '../../shared/auditLog';
import { passwordResetByAdmin } from '../notifications/notifications.events';
import { listUsersQuerySchema, updateUserStatusSchema } from './users.schemas';
import { getUserById, listUsers, resetUserPassword, updateUserStatus } from './users.service';

function requireUser(req: Request) {
  if (!req.user) throw ApiError.unauthorized();
  return req.user;
}

export async function list(req: Request, res: Response): Promise<void> {
  const parsed = listUsersQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listUsers(parsed.data);
  res.status(200).json(result);
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const user = await getUserById(requireParam(req, 'id'));
  res.status(200).json({ user });
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const parsed = updateUserStatusSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const requestingUser = requireUser(req);
  const id = requireParam(req, 'id');
  const user = await updateUserStatus(id, parsed.data, requestingUser);

  await recordAuditLog({
    user: requestingUser,
    action: parsed.data.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entityType: 'User',
    entityId: user.id,
    description: `${parsed.data.isActive ? 'Reactivated' : 'Deactivated'} user ${user.name} (${user.role}).`,
  });

  const message = parsed.data.isActive ? 'User reactivated successfully.' : 'User deactivated successfully.';
  res.status(200).json({ user, message });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const requestingUser = requireUser(req);
  const id = requireParam(req, 'id');
  const { user, temporaryPassword } = await resetUserPassword(id);

  await recordAuditLog({
    user: requestingUser,
    action: 'USER_PASSWORD_RESET',
    entityType: 'User',
    entityId: user.id,
    description: `Reset the sign-in password for ${user.name}.`,
  });

  await passwordResetByAdmin(user.id, requestingUser);
  res.status(200).json({ user, temporaryPassword, message: 'Password reset successfully.' });
}
