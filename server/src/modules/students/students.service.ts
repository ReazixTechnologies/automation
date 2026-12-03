import { AcademicYear, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import { generateTemporaryPassword, hashPassword } from '../../utils/password';
import type {
  CreateStudentInput,
  ListStudentsQuery,
  UpdateStudentInput,
  UpdateStudentStatusInput,
} from './students.schemas';

type StudentWithUser = Prisma.StudentGetPayload<{ include: { user: true } }>;

/** The only shape of a student record that ever leaves the server. */
export interface StudentDTO {
  id: string;
  user: { id: string; name: string; email: string; role: 'STUDENT' };
  prn: string;
  rollNumber: string;
  department: StudentWithUser['department'];
  course: StudentWithUser['course'];
  year: StudentWithUser['year'];
  division: StudentWithUser['division'];
  mobile: string;
  profilePhoto: string | null;
  dateOfBirth: string | null;
  address: string | null;
  enrollmentStatus: StudentWithUser['enrollmentStatus'];
  createdAt: string;
  updatedAt: string;
}

export function toStudentDTO(student: StudentWithUser): StudentDTO {
  return {
    id: student.id,
    user: {
      id: student.user.id,
      name: student.user.name,
      email: student.user.email,
      role: 'STUDENT',
    },
    prn: student.prn,
    rollNumber: student.rollNumber,
    department: student.department,
    course: student.course,
    year: student.year,
    division: student.division,
    mobile: student.mobile,
    profilePhoto: student.profilePhoto,
    dateOfBirth: student.dateOfBirth ? student.dateOfBirth.toISOString() : null,
    address: student.address,
    enrollmentStatus: student.enrollmentStatus,
    createdAt: student.createdAt.toISOString(),
    updatedAt: student.updatedAt.toISOString(),
  };
}

/**
 * Turns a Prisma unique-constraint violation into the field-level message the
 * form should show. Any other error is passed through unchanged so the global
 * error handler reports it as a generic failure rather than leaking detail.
 */
export function mapKnownStudentError(error: unknown): unknown {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    const target = Array.isArray(error.meta?.target)
      ? (error.meta.target as string[])
      : [String(error.meta?.target ?? '')];

    if (target.some((column) => column.includes('email'))) {
      return ApiError.conflict('An account with this email already exists.', {
        email: 'An account with this email already exists.',
      });
    }
    if (target.some((column) => column.includes('prn'))) {
      return ApiError.conflict('PRN already exists.', { prn: 'PRN already exists.' });
    }
    if (target.some((column) => column.includes('rollNumber') || column.includes('rollNumberPerClass'))) {
      return ApiError.conflict('Roll number already exists for this department, year and division.', {
        rollNumber: 'Roll number already exists for this department, year and division.',
      });
    }
  }
  return error;
}

export interface StudentListResult {
  students: StudentDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export async function listStudents(query: ListStudentsQuery): Promise<StudentListResult> {
  const where: Prisma.StudentWhereInput = { user: { approvalStatus: 'APPROVED' } };

  if (query.department) where.department = query.department;
  if (query.year) where.year = query.year;
  if (query.division) where.division = query.division;
  if (query.status) where.enrollmentStatus = query.status;

  if (query.search) {
    // Search runs in the database so the client never has to page through
    // every student just to filter client-side.
    where.OR = [
      { user: { name: { contains: query.search, mode: 'insensitive' } } },
      { user: { email: { contains: query.search, mode: 'insensitive' } } },
      { prn: { contains: query.search, mode: 'insensitive' } },
      { rollNumber: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const orderBy: Prisma.StudentOrderByWithRelationInput =
    query.sortBy === 'name'
      ? { user: { name: query.sortDir } }
      : { [query.sortBy]: query.sortDir };

  const skip = (query.page - 1) * query.pageSize;

  const [total, students] = await Promise.all([
    prisma.student.count({ where }),
    prisma.student.findMany({
      where,
      orderBy,
      skip,
      take: query.pageSize,
      include: { user: true },
    }),
  ]);

  return {
    students: students.map(toStudentDTO),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export interface StudentStats {
  total: number;
  active: number;
  inactive: number;
  byYear: Record<AcademicYear, number>;
}

const APPROVED = { user: { approvalStatus: 'APPROVED' as const } };

export async function getStudentStats(): Promise<StudentStats> {
  const [total, active, inactive, byYearRows] = await Promise.all([
    prisma.student.count({ where: APPROVED }),
    prisma.student.count({ where: { ...APPROVED, enrollmentStatus: 'ACTIVE' } }),
    prisma.student.count({ where: { ...APPROVED, enrollmentStatus: 'INACTIVE' } }),
    prisma.student.groupBy({ by: ['year'], where: APPROVED, _count: { _all: true } }),
  ]);

  const byYear: Record<AcademicYear, number> = { FIRST: 0, SECOND: 0, THIRD: 0, FOURTH: 0 };
  for (const row of byYearRows) byYear[row.year] = row._count._all;

  return { total, active, inactive, byYear };
}

export async function getStudentById(id: string): Promise<StudentDTO> {
  const student = await prisma.student.findUnique({ where: { id }, include: { user: true } });
  if (!student) throw ApiError.notFound('Student not found.');
  return toStudentDTO(student);
}

export interface CreateStudentResult {
  student: StudentDTO;
  /** Shown to the admin exactly once — never persisted in the clear, never returned again. */
  temporaryPassword: string;
}

export async function createStudent(input: CreateStudentInput): Promise<CreateStudentResult> {
  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  try {
    const student = await prisma.$transaction(async (tx) => {
      // Role is hardcoded to STUDENT here — there is no field in
      // CreateStudentInput that could carry anything else through from the
      // request body, so the backend enforces this by construction.
      const user = await tx.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          role: 'STUDENT',
          isActive: input.enrollmentStatus === 'ACTIVE',
        },
      });

      return tx.student.create({
        data: {
          userId: user.id,
          prn: input.prn,
          rollNumber: input.rollNumber,
          department: input.department,
          course: input.course,
          year: input.year,
          division: input.division,
          mobile: input.mobile,
          profilePhoto: input.profilePhoto || null,
          dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
          address: input.address || null,
          enrollmentStatus: input.enrollmentStatus,
        },
        include: { user: true },
      });
    });

    // TODO(Module 9 — Notifications): once outbound email exists, send the
    // temporary password to the student directly instead of routing it
    // through the admin's screen.
    return { student: toStudentDTO(student), temporaryPassword };
  } catch (error) {
    throw mapKnownStudentError(error);
  }
}

export async function updateStudent(id: string, input: UpdateStudentInput): Promise<StudentDTO> {
  const existing = await prisma.student.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Student not found.');

  try {
    const student = await prisma.$transaction(async (tx) => {
      // Keeping enrollmentStatus and the login's isActive flag in lock-step
      // means a withdrawn/inactive student cannot still sign in to SmartAttend.
      await tx.user.update({
        where: { id: existing.userId },
        data: { name: input.name, email: input.email, isActive: input.enrollmentStatus === 'ACTIVE' },
      });

      return tx.student.update({
        where: { id },
        data: {
          prn: input.prn,
          rollNumber: input.rollNumber,
          department: input.department,
          course: input.course,
          year: input.year,
          division: input.division,
          mobile: input.mobile,
          profilePhoto: input.profilePhoto || null,
          dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
          address: input.address || null,
          enrollmentStatus: input.enrollmentStatus,
        },
        include: { user: true },
      });
    });

    return toStudentDTO(student);
  } catch (error) {
    throw mapKnownStudentError(error);
  }
}

export async function updateStudentStatus(
  id: string,
  input: UpdateStudentStatusInput,
): Promise<StudentDTO> {
  const existing = await prisma.student.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Student not found.');

  const student = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: existing.userId },
      data: { isActive: input.enrollmentStatus === 'ACTIVE' },
    });

    return tx.student.update({
      where: { id },
      data: { enrollmentStatus: input.enrollmentStatus },
      include: { user: true },
    });
  });

  return toStudentDTO(student);
}
