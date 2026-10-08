import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import type {
  CreateFacultyAssignmentInput,
  ListFacultyAssignmentsQuery,
  UpdateFacultyAssignmentInput,
  UpdateFacultyAssignmentStatusInput,
} from './faculty-assignments.schemas';

const ASSIGNMENT_INCLUDE = {
  teacher: { include: { user: true, department: true } },
  subject: { include: { department: true, course: true } },
  academicSession: true,
} as const;

type AssignmentWithRelations = Prisma.FacultySubjectAssignmentGetPayload<{ include: typeof ASSIGNMENT_INCLUDE }>;

export interface FacultyAssignmentDTO {
  id: string;
  teacher: { id: string; name: string; department: { id: string; name: string } };
  subject: { id: string; name: string; code: string; semester: number; course: { id: string; name: string } };
  academicSession: { id: string; label: string };
  status: AssignmentWithRelations['status'];
  createdAt: string;
  updatedAt: string;
}

function toDTO(assignment: AssignmentWithRelations): FacultyAssignmentDTO {
  return {
    id: assignment.id,
    teacher: {
      id: assignment.teacher.id,
      name: assignment.teacher.user.name,
      department: { id: assignment.teacher.department.id, name: assignment.teacher.department.name },
    },
    subject: {
      id: assignment.subject.id,
      name: assignment.subject.name,
      code: assignment.subject.code,
      semester: assignment.subject.semester,
      course: { id: assignment.subject.course.id, name: assignment.subject.course.name },
    },
    academicSession: { id: assignment.academicSession.id, label: assignment.academicSession.label },
    status: assignment.status,
    createdAt: assignment.createdAt.toISOString(),
    updatedAt: assignment.updatedAt.toISOString(),
  };
}

async function assertReferencesExist(teacherId: string, subjectId: string, academicSessionId: string): Promise<void> {
  const [teacher, subject, session] = await Promise.all([
    prisma.teacher.findUnique({ where: { id: teacherId } }),
    prisma.academicSubject.findUnique({ where: { id: subjectId } }),
    prisma.academicSession.findUnique({ where: { id: academicSessionId } }),
  ]);

  if (!teacher) {
    throw ApiError.badRequest('Selected faculty member does not exist.', {
      teacherId: 'Selected faculty member does not exist.',
    });
  }
  if (!subject) {
    throw ApiError.badRequest('Selected subject does not exist.', { subjectId: 'Selected subject does not exist.' });
  }
  if (!session) {
    throw ApiError.badRequest('Selected academic year does not exist.', {
      academicSessionId: 'Selected academic year does not exist.',
    });
  }
}

function mapKnownError(error: unknown): unknown {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return ApiError.conflict('This faculty member is already assigned to this subject for this academic year.', {
      subjectId: 'This faculty member is already assigned to this subject for this academic year.',
    });
  }
  return error;
}

export interface FacultyAssignmentListResult {
  assignments: FacultyAssignmentDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export async function listFacultyAssignments(query: ListFacultyAssignmentsQuery): Promise<FacultyAssignmentListResult> {
  const where: Prisma.FacultySubjectAssignmentWhereInput = {};
  if (query.teacherId) where.teacherId = query.teacherId;
  if (query.subjectId) where.subjectId = query.subjectId;
  if (query.status) where.status = query.status;
  if (query.departmentId) where.teacher = { departmentId: query.departmentId };
  if (query.search) {
    where.OR = [
      { teacher: { user: { name: { contains: query.search, mode: 'insensitive' } } } },
      { subject: { name: { contains: query.search, mode: 'insensitive' } } },
      { subject: { code: { contains: query.search, mode: 'insensitive' } } },
    ];
  }

  const skip = (query.page - 1) * query.pageSize;
  const [total, assignments] = await Promise.all([
    prisma.facultySubjectAssignment.count({ where }),
    prisma.facultySubjectAssignment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.pageSize,
      include: ASSIGNMENT_INCLUDE,
    }),
  ]);

  return {
    assignments: assignments.map(toDTO),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function createFacultyAssignment(input: CreateFacultyAssignmentInput): Promise<FacultyAssignmentDTO> {
  await assertReferencesExist(input.teacherId, input.subjectId, input.academicSessionId);

  try {
    const assignment = await prisma.facultySubjectAssignment.create({
      data: {
        teacherId: input.teacherId,
        subjectId: input.subjectId,
        academicSessionId: input.academicSessionId,
        status: input.status,
      },
      include: ASSIGNMENT_INCLUDE,
    });
    return toDTO(assignment);
  } catch (error) {
    throw mapKnownError(error);
  }
}

export async function updateFacultyAssignment(
  id: string,
  input: UpdateFacultyAssignmentInput,
): Promise<FacultyAssignmentDTO> {
  const existing = await prisma.facultySubjectAssignment.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Assignment not found.');

  await assertReferencesExist(input.teacherId, input.subjectId, input.academicSessionId);

  try {
    const assignment = await prisma.facultySubjectAssignment.update({
      where: { id },
      data: {
        teacherId: input.teacherId,
        subjectId: input.subjectId,
        academicSessionId: input.academicSessionId,
        status: input.status,
      },
      include: ASSIGNMENT_INCLUDE,
    });
    return toDTO(assignment);
  } catch (error) {
    throw mapKnownError(error);
  }
}

export async function updateFacultyAssignmentStatus(
  id: string,
  input: UpdateFacultyAssignmentStatusInput,
): Promise<FacultyAssignmentDTO> {
  const existing = await prisma.facultySubjectAssignment.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Assignment not found.');

  const assignment = await prisma.facultySubjectAssignment.update({
    where: { id },
    data: { status: input.status },
    include: ASSIGNMENT_INCLUDE,
  });
  return toDTO(assignment);
}
