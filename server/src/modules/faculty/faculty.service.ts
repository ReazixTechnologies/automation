import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import { generateTemporaryPassword, hashPassword } from '../../utils/password';
import type {
  CreateFacultyInput,
  ListFacultyQuery,
  UpdateFacultyInput,
  UpdateFacultyStatusInput,
} from './faculty.schemas';

type TeacherWithRelations = Prisma.TeacherGetPayload<{ include: { user: true; department: true } }>;

/** The only shape of a faculty record that ever leaves the server. */
export interface FacultyDTO {
  id: string;
  user: { id: string; name: string; email: string; role: 'TEACHER' };
  employeeId: string;
  department: { id: string; name: string; code: string };
  designation: string;
  qualification: string;
  specialization: string | null;
  experience: string | null;
  mobile: string | null;
  profilePhoto: string | null;
  status: TeacherWithRelations['status'];
  source: string | null;
  sourceUrl: string | null;
  sourceVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function toFacultyDTO(teacher: TeacherWithRelations): FacultyDTO {
  return {
    id: teacher.id,
    user: { id: teacher.user.id, name: teacher.user.name, email: teacher.user.email, role: 'TEACHER' },
    employeeId: teacher.employeeId,
    department: { id: teacher.department.id, name: teacher.department.name, code: teacher.department.code },
    designation: teacher.designation,
    qualification: teacher.qualification,
    specialization: teacher.specialization,
    experience: teacher.experience,
    mobile: teacher.mobile,
    profilePhoto: teacher.profilePhoto,
    status: teacher.status,
    source: teacher.source,
    sourceUrl: teacher.sourceUrl,
    sourceVerifiedAt: teacher.sourceVerifiedAt ? teacher.sourceVerifiedAt.toISOString() : null,
    createdAt: teacher.createdAt.toISOString(),
    updatedAt: teacher.updatedAt.toISOString(),
  };
}

function mapKnownFacultyError(error: unknown): unknown {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    const target = Array.isArray(error.meta?.target) ? (error.meta.target as string[]) : [String(error.meta?.target ?? '')];

    if (target.some((column) => column.includes('email'))) {
      return ApiError.conflict('An account with this email already exists.', {
        email: 'An account with this email already exists.',
      });
    }
    if (target.some((column) => column.includes('employeeId'))) {
      return ApiError.conflict('Employee ID already exists.', { employeeId: 'Employee ID already exists.' });
    }
  }
  return error;
}

async function assertDepartmentExists(departmentId: string): Promise<void> {
  const department = await prisma.academicDepartment.findUnique({ where: { id: departmentId } });
  if (!department) {
    throw ApiError.badRequest('Selected department does not exist.', {
      departmentId: 'Selected department does not exist.',
    });
  }
}

export interface FacultyListResult {
  faculty: FacultyDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export async function listFaculty(query: ListFacultyQuery): Promise<FacultyListResult> {
  const where: Prisma.TeacherWhereInput = {};

  if (query.departmentId) where.departmentId = query.departmentId;
  if (query.designation) where.designation = query.designation;
  if (query.status) where.status = query.status;

  if (query.search) {
    where.OR = [
      { user: { name: { contains: query.search, mode: 'insensitive' } } },
      { user: { email: { contains: query.search, mode: 'insensitive' } } },
      { employeeId: { contains: query.search, mode: 'insensitive' } },
      { department: { name: { contains: query.search, mode: 'insensitive' } } },
    ];
  }

  const orderBy: Prisma.TeacherOrderByWithRelationInput =
    query.sortBy === 'name' ? { user: { name: query.sortDir } } : { [query.sortBy]: query.sortDir };

  const skip = (query.page - 1) * query.pageSize;

  const [total, teachers] = await Promise.all([
    prisma.teacher.count({ where }),
    prisma.teacher.findMany({
      where,
      orderBy,
      skip,
      take: query.pageSize,
      include: { user: true, department: true },
    }),
  ]);

  return {
    faculty: teachers.map(toFacultyDTO),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getFacultyById(id: string): Promise<FacultyDTO> {
  const teacher = await prisma.teacher.findUnique({ where: { id }, include: { user: true, department: true } });
  if (!teacher) throw ApiError.notFound('Faculty member not found.');
  return toFacultyDTO(teacher);
}

export interface CreateFacultyResult {
  faculty: FacultyDTO;
  /** Shown to the admin exactly once — never persisted in the clear, never returned again. */
  temporaryPassword: string;
}

export async function createFaculty(input: CreateFacultyInput): Promise<CreateFacultyResult> {
  await assertDepartmentExists(input.departmentId);

  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  try {
    const teacher = await prisma.$transaction(async (tx) => {
      // Role is hardcoded to TEACHER here, and — unlike self-registration in
      // Module 1 — isActive starts true: an admin creating the account has
      // already vetted the person, so there is no separate approval step.
      const user = await tx.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          role: 'TEACHER',
          isActive: input.status === 'ACTIVE',
        },
      });

      return tx.teacher.create({
        data: {
          userId: user.id,
          employeeId: input.employeeId,
          departmentId: input.departmentId,
          designation: input.designation,
          qualification: input.qualification,
          specialization: input.specialization || null,
          experience: input.experience || null,
          mobile: input.mobile || null,
          profilePhoto: input.profilePhoto || null,
          status: input.status,
        },
        include: { user: true, department: true },
      });
    });

    return { faculty: toFacultyDTO(teacher), temporaryPassword };
  } catch (error) {
    throw mapKnownFacultyError(error);
  }
}

export async function updateFaculty(id: string, input: UpdateFacultyInput): Promise<FacultyDTO> {
  const existing = await prisma.teacher.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Faculty member not found.');

  await assertDepartmentExists(input.departmentId);

  try {
    const teacher = await prisma.$transaction(async (tx) => {
      // Keeping status and the login's isActive flag in lock-step means a
      // deactivated faculty member cannot still sign in — same rule Module 2
      // applies to students.
      await tx.user.update({
        where: { id: existing.userId },
        data: { name: input.name, isActive: input.status === 'ACTIVE' },
      });

      return tx.teacher.update({
        where: { id },
        data: {
          employeeId: input.employeeId,
          departmentId: input.departmentId,
          designation: input.designation,
          qualification: input.qualification,
          specialization: input.specialization || null,
          experience: input.experience || null,
          mobile: input.mobile || null,
          profilePhoto: input.profilePhoto || null,
          status: input.status,
        },
        include: { user: true, department: true },
      });
    });

    return toFacultyDTO(teacher);
  } catch (error) {
    throw mapKnownFacultyError(error);
  }
}

export async function updateFacultyStatus(id: string, input: UpdateFacultyStatusInput): Promise<FacultyDTO> {
  const existing = await prisma.teacher.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Faculty member not found.');

  const teacher = await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: existing.userId }, data: { isActive: input.status === 'ACTIVE' } });
    return tx.teacher.update({
      where: { id },
      data: { status: input.status },
      include: { user: true, department: true },
    });
  });

  return toFacultyDTO(teacher);
}

export interface FacultySubjectAssignmentSummary {
  id: string;
  subject: { id: string; name: string; code: string };
  academicSession: { id: string; label: string };
  status: 'ACTIVE' | 'INACTIVE';
}

/** Powers the "Subject Assignments" section of the faculty profile (spec §9). */
export async function getFacultyAssignments(teacherId: string): Promise<FacultySubjectAssignmentSummary[]> {
  const assignments = await prisma.facultySubjectAssignment.findMany({
    where: { teacherId },
    orderBy: { createdAt: 'desc' },
    include: { subject: true, academicSession: true },
  });

  return assignments.map((assignment) => ({
    id: assignment.id,
    subject: { id: assignment.subject.id, name: assignment.subject.name, code: assignment.subject.code },
    academicSession: { id: assignment.academicSession.id, label: assignment.academicSession.label },
    status: assignment.status,
  }));
}
