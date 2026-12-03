import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import { COURSE_LABELS, DEPARTMENT_LABELS, DIVISION_LABELS, YEAR_LABELS } from '../students/students.options';

/**
 * Admin → Requests: self-registered accounts waiting for an administrator to
 * confirm they are genuine. Approving activates the login (and the linked
 * Student record); rejecting deletes the account so the email and PRN are
 * free again for the real person.
 */

const INCLUDE = { student: true } satisfies Prisma.UserInclude;
type PendingUser = Prisma.UserGetPayload<{ include: typeof INCLUDE }>;

export interface RegistrationRequestDTO {
  id: string;
  name: string;
  email: string;
  role: 'STUDENT' | 'TEACHER';
  submittedAt: string;
  student: {
    prn: string;
    rollNumber: string;
    mobile: string;
    department: string;
    course: string;
    year: string;
    division: string;
  } | null;
  /** Things worth a second look before approving, e.g. a mobile number another student already uses. */
  warnings: string[];
}

export async function listRegistrationRequests(role?: 'STUDENT' | 'TEACHER'): Promise<RegistrationRequestDTO[]> {
  const users = await prisma.user.findMany({
    where: { approvalStatus: 'PENDING', ...(role ? { role } : {}) },
    include: INCLUDE,
    orderBy: { createdAt: 'asc' },
  });

  // One query for every pending student's mobile number, not one per request.
  const mobiles = users.map((u) => u.student?.mobile).filter((m): m is string => Boolean(m));
  const sharedMobiles = mobiles.length
    ? await prisma.student.findMany({
        where: { mobile: { in: mobiles } },
        select: { mobile: true, userId: true, prn: true, user: { select: { name: true } } },
      })
    : [];

  return users.map((user) => toDTO(user, sharedMobiles));
}

function toDTO(
  user: PendingUser,
  sharedMobiles: { mobile: string; userId: string; prn: string; user: { name: string } }[],
): RegistrationRequestDTO {
  const s = user.student;
  const warnings: string[] = [];
  if (s) {
    for (const other of sharedMobiles) {
      if (other.mobile === s.mobile && other.userId !== user.id) {
        warnings.push(`Mobile number is also used by ${other.user.name} (PRN ${other.prn}).`);
      }
    }
  }
  if (user.role === 'STUDENT' && !s) warnings.push('No student details were submitted.');

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as 'STUDENT' | 'TEACHER',
    submittedAt: user.createdAt.toISOString(),
    student: s
      ? {
          prn: s.prn,
          rollNumber: s.rollNumber,
          mobile: s.mobile,
          department: DEPARTMENT_LABELS[s.department],
          course: COURSE_LABELS[s.course],
          year: YEAR_LABELS[s.year],
          division: DIVISION_LABELS[s.division],
        }
      : null,
    warnings,
  };
}

async function findPending(id: string): Promise<PendingUser> {
  const user = await prisma.user.findUnique({ where: { id }, include: INCLUDE });
  if (!user || user.approvalStatus !== 'PENDING') {
    throw ApiError.notFound('This request no longer exists or was already handled.');
  }
  return user;
}

export async function approveRegistration(id: string): Promise<PendingUser> {
  const user = await findPending(id);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { approvalStatus: 'APPROVED', isActive: true } });
    if (user.student) {
      await tx.student.update({ where: { id: user.student.id }, data: { enrollmentStatus: 'ACTIVE' } });
    }
  });
  return user;
}

export async function rejectRegistration(id: string): Promise<PendingUser> {
  const user = await findPending(id);
  // Cascades to the Student record. Nothing else can reference a pending
  // account: it has never been able to sign in.
  await prisma.$transaction([
    prisma.notification.deleteMany({ where: { dedupeKey: `registration-approval:${id}` } }),
    prisma.user.delete({ where: { id } }),
  ]);
  return user;
}

export async function countPendingRegistrations(): Promise<number> {
  return prisma.user.count({ where: { approvalStatus: 'PENDING' } });
}
