import type { Role, User } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import { hashPassword, verifyPassword } from '../../utils/password';
import { mapKnownStudentError } from '../students/students.service';
import type { ChangePasswordInput, LoginInput, RegisterInput, UpdateProfileInput } from './auth.schemas';

/** The only shape of a user that ever leaves the server. Never includes passwordHash. */
export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export function toSafeUser(user: User): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
  };
}

export interface RegisterResult {
  user: SafeUser;
  /** True when the account still needs administrator approval before sign-in. */
  requiresApproval: boolean;
}

export async function registerUser(input: RegisterInput): Promise<RegisterResult> {
  // Every self-registered account starts PENDING and inactive: an
  // administrator confirms it is genuine from Admin → Requests before the
  // first sign-in.
  const passwordHash = await hashPassword(input.password);

  try {
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          role: input.role,
          isActive: false,
          approvalStatus: 'PENDING',
        },
      });

      if (input.role === 'STUDENT') {
        // The schema guarantees these are present for a STUDENT.
        await tx.student.create({
          data: {
            userId: created.id,
            prn: input.prn!,
            rollNumber: input.rollNumber!,
            mobile: input.mobile!,
            department: input.department!,
            course: input.course!,
            year: input.year!,
            division: input.division!,
            // Kept out of attendance rosters until approved.
            enrollmentStatus: 'INACTIVE',
          },
        });
      }

      return created;
    });

    return { user: toSafeUser(user), requiresApproval: true };
  } catch (error) {
    // P2002 = unique constraint violation: email, PRN or roll number taken.
    throw mapKnownStudentError(error);
  }
}

export async function authenticateUser(input: LoginInput): Promise<SafeUser> {
  const identifier = input.identifier.trim().toLowerCase();

  // An identifier with "@" is an email; anything else is the account's
  // optional username (stored lowercase, so sign-in is case-insensitive).
  const user = identifier.includes('@')
    ? await prisma.user.findUnique({ where: { email: identifier } })
    : await prisma.user.findUnique({ where: { username: identifier } });

  // Same message for "no such account" and "wrong password" so the endpoint
  // cannot be used to discover which emails/usernames are registered.
  const invalidCredentials = ApiError.unauthorized('Invalid email, username or password.');

  if (!user) {
    // Burn a comparable amount of time so response timing does not reveal
    // whether the account exists.
    await verifyPassword(input.password, '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva');
    throw invalidCredentials;
  }

  const passwordMatches = await verifyPassword(input.password, user.passwordHash);
  if (!passwordMatches) throw invalidCredentials;

  if (user.approvalStatus === 'PENDING') {
    throw ApiError.forbidden(
      'Your registration is awaiting administrator approval. You can sign in once it is approved.',
    );
  }
  if (!user.isActive) {
    throw ApiError.forbidden('This account has been deactivated. Please contact the administrator.');
  }

  return toSafeUser(user);
}

export async function findActiveUserById(userId: string): Promise<SafeUser | null> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive) return null;
  return toSafeUser(user);
}

/**
 * The admin panel's "Profile" page. Deliberately name-only — email stays
 * read-only, the same rule Module 2/3 apply to a student/faculty's own
 * email, since it's also the sign-in identifier.
 */
export async function updateOwnProfile(userId: string, input: UpdateProfileInput): Promise<SafeUser> {
  const user = await prisma.user.update({ where: { id: userId }, data: { name: input.name } });
  return toSafeUser(user);
}

export async function changeOwnPassword(userId: string, input: ChangePasswordInput): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw ApiError.unauthorized();

  const currentMatches = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!currentMatches) {
    throw ApiError.badRequest('Current password is incorrect.', { currentPassword: 'Current password is incorrect.' });
  }

  const passwordHash = await hashPassword(input.newPassword);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
}
