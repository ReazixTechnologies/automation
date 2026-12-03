import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import { generateTemporaryPassword, hashPassword } from '../../utils/password';
import type { SafeUser } from '../auth/auth.service';
import type { ListUsersQuery, UpdateUserStatusInput } from './users.schemas';

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  role: SafeUser['role'];
  isActive: boolean;
  /** Present only when this user has a linked Module 2/3 profile — lets the admin jump to it. */
  studentId: string | null;
  teacherId: string | null;
  createdAt: string;
  updatedAt: string;
}

type UserWithProfiles = Prisma.UserGetPayload<{
  include: { student: { select: { id: true } }; teacher: { select: { id: true } } };
}>;

function toDTO(user: UserWithProfiles): UserDTO {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    studentId: user.student?.id ?? null,
    teacherId: user.teacher?.id ?? null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

const USER_INCLUDE = { student: { select: { id: true } }, teacher: { select: { id: true } } } as const;

export interface UserListResult {
  users: UserDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export async function listUsers(query: ListUsersQuery): Promise<UserListResult> {
  const where: Prisma.UserWhereInput = {};
  if (query.role) where.role = query.role;
  if (query.status) where.isActive = query.status === 'ACTIVE';
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { email: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const skip = (query.page - 1) * query.pageSize;
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { [query.sortBy]: query.sortDir },
      skip,
      take: query.pageSize,
      include: USER_INCLUDE,
    }),
  ]);

  return {
    users: users.map(toDTO),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getUserById(id: string): Promise<UserDTO> {
  const user = await prisma.user.findUnique({ where: { id }, include: USER_INCLUDE });
  if (!user) throw ApiError.notFound('User not found.');
  return toDTO(user);
}

/**
 * Activate/deactivate a user account. Guards against an admin locking
 * themselves — or the institute — out: an admin can never deactivate their
 * own account through this endpoint, and the last active ADMIN cannot be
 * deactivated by anyone (spec §"Role Protection").
 *
 * Kept in lock-step with the linked Student/Teacher record, the same rule
 * Module 2/3 apply in the other direction, so the Users page and the
 * Students/Faculty pages never disagree about whether someone is active.
 */
export async function updateUserStatus(
  id: string,
  input: UpdateUserStatusInput,
  requestingUser: SafeUser,
): Promise<UserDTO> {
  const existing = await prisma.user.findUnique({ where: { id }, include: USER_INCLUDE });
  if (!existing) throw ApiError.notFound('User not found.');

  if (!input.isActive) {
    if (existing.id === requestingUser.id) {
      throw ApiError.badRequest('You cannot deactivate your own account.');
    }
    if (existing.role === 'ADMIN') {
      const activeAdmins = await prisma.user.count({ where: { role: 'ADMIN', isActive: true } });
      if (activeAdmins <= 1) {
        throw ApiError.badRequest('Cannot deactivate the last active administrator.');
      }
    }
  }

  const user = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id },
      data: { isActive: input.isActive, ...(input.isActive ? { approvalStatus: 'APPROVED' as const } : {}) },
    });
    if (existing.student) {
      await tx.student.update({
        where: { id: existing.student.id },
        data: { enrollmentStatus: input.isActive ? 'ACTIVE' : 'INACTIVE' },
      });
    }
    if (existing.teacher) {
      await tx.teacher.update({
        where: { id: existing.teacher.id },
        data: { status: input.isActive ? 'ACTIVE' : 'INACTIVE' },
      });
    }
    return updated;
  });

  return toDTO({ ...user, student: existing.student, teacher: existing.teacher });
}

export interface ResetPasswordResult {
  user: UserDTO;
  /** Shown to the admin exactly once — never persisted in the clear, never returned again. */
  temporaryPassword: string;
}

/** The "reset password workflow" spec asks for, built on the same temp-password mechanism Module 2/3 already use for new accounts. */
export async function resetUserPassword(id: string): Promise<ResetPasswordResult> {
  const existing = await prisma.user.findUnique({ where: { id }, include: USER_INCLUDE });
  if (!existing) throw ApiError.notFound('User not found.');

  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  const user = await prisma.user.update({ where: { id }, data: { passwordHash } });

  return { user: toDTO({ ...user, student: existing.student, teacher: existing.teacher }), temporaryPassword };
}
