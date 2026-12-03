import type { Request, Response } from 'express';
import { z } from 'zod';
import { badRequestFrom, requireParam } from '../../shared/controllerHelpers';
import { recordAuditLog } from '../../shared/auditLog';
import { registrationApproved } from '../notifications/notifications.events';
import {
  approveRegistration,
  countPendingRegistrations,
  listRegistrationRequests,
  rejectRegistration,
} from './registrations.service';

const listQuerySchema = z.object({ role: z.enum(['STUDENT', 'TEACHER']).optional() });
const rejectSchema = z.object({ reason: z.string().trim().max(300).optional() });

export async function list(req: Request, res: Response): Promise<void> {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);
  const requests = await listRegistrationRequests(parsed.data.role);
  res.status(200).json({ requests });
}

export async function count(_req: Request, res: Response): Promise<void> {
  res.status(200).json({ pending: await countPendingRegistrations() });
}

export async function approve(req: Request, res: Response): Promise<void> {
  const user = await approveRegistration(requireParam(req, 'id'));
  await registrationApproved(user);
  await recordAuditLog({
    user: req.user ?? null,
    action: 'REGISTRATION_APPROVED',
    entityType: 'User',
    entityId: user.id,
    description: `Approved ${user.role.toLowerCase()} registration for ${user.name} (${user.email})${user.student ? `, PRN ${user.student.prn}` : ''}.`,
  });
  res.status(200).json({ message: `${user.name}'s account is approved. They can sign in now.` });
}

export async function reject(req: Request, res: Response): Promise<void> {
  const parsed = rejectSchema.safeParse(req.body ?? {});
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const user = await rejectRegistration(requireParam(req, 'id'));
  const reason = parsed.data.reason ? ` Reason: ${parsed.data.reason}` : '';
  await recordAuditLog({
    user: req.user ?? null,
    action: 'REGISTRATION_REJECTED',
    entityType: 'User',
    entityId: user.id,
    description: `Rejected ${user.role.toLowerCase()} registration for ${user.name} (${user.email})${user.student ? `, PRN ${user.student.prn}` : ''}.${reason}`,
  });
  res.status(200).json({ message: `${user.name}'s registration was rejected and removed.` });
}
