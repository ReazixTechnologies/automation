import { prisma } from '../lib/prisma';
import type { SafeUser } from '../modules/auth/auth.service';

export interface RecordAuditLogInput {
  /** The signed-in user who performed the action; null only for a system-initiated event. */
  user: SafeUser | null;
  /** A short machine-readable code, e.g. "STUDENT_CREATED", "LOGIN". */
  action: string;
  entityType?: string;
  entityId?: string;
  description: string;
}

/**
 * Writes one row to `audit_logs`. Deliberately fire-and-forget from the
 * caller's perspective in effect (awaited, but every failure is swallowed) —
 * a broken audit write must never fail the real mutation it's describing.
 */
export async function recordAuditLog(input: RecordAuditLogInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.user?.id ?? null,
        userName: input.user?.name ?? 'System',
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        description: input.description,
      },
    });
  } catch {
    // Never let audit logging break the operation it's recording.
  }
}
