import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import type {
  CreateDivisionInput,
  ListDivisionsQuery,
  UpdateDivisionInput,
  UpdateDivisionStatusInput,
} from './divisions.schemas';

type DivisionWithRelations = Prisma.AcademicDivisionGetPayload<{
  include: { course: { include: { department: true } }; academicSession: true };
}>;

export interface DivisionDTO {
  id: string;
  name: string;
  course: { id: string; name: string; code: string; department: { id: string; name: string } };
  yearOfStudy: DivisionWithRelations['yearOfStudy'];
  academicSession: { id: string; label: string };
  capacity: number | null;
  status: DivisionWithRelations['status'];
  createdAt: string;
  updatedAt: string;
}

function toDTO(division: DivisionWithRelations): DivisionDTO {
  return {
    id: division.id,
    name: division.name,
    course: {
      id: division.course.id,
      name: division.course.name,
      code: division.course.code,
      department: { id: division.course.department.id, name: division.course.department.name },
    },
    yearOfStudy: division.yearOfStudy,
    academicSession: { id: division.academicSession.id, label: division.academicSession.label },
    capacity: division.capacity,
    status: division.status,
    createdAt: division.createdAt.toISOString(),
    updatedAt: division.updatedAt.toISOString(),
  };
}

async function assertReferencesExist(courseId: string, academicSessionId: string): Promise<void> {
  const [course, session] = await Promise.all([
    prisma.academicCourse.findUnique({ where: { id: courseId } }),
    prisma.academicSession.findUnique({ where: { id: academicSessionId } }),
  ]);
  if (!course) {
    throw ApiError.badRequest('Selected course does not exist.', { courseId: 'Selected course does not exist.' });
  }
  if (!session) {
    throw ApiError.badRequest('Selected academic year does not exist.', {
      academicSessionId: 'Selected academic year does not exist.',
    });
  }
}

function mapKnownError(error: unknown): unknown {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return ApiError.conflict('This division already exists for the selected course, year and academic year.', {
      name: 'This division already exists for the selected course, year and academic year.',
    });
  }
  return error;
}

const DIVISION_INCLUDE = { course: { include: { department: true } }, academicSession: true } as const;

export interface DivisionListResult {
  divisions: DivisionDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export async function listDivisions(query: ListDivisionsQuery): Promise<DivisionListResult> {
  const where: Prisma.AcademicDivisionWhereInput = {};
  if (query.courseId) where.courseId = query.courseId;
  if (query.yearOfStudy) where.yearOfStudy = query.yearOfStudy;
  if (query.academicSessionId) where.academicSessionId = query.academicSessionId;
  if (query.status) where.status = query.status;
  if (query.search) where.name = { contains: query.search, mode: 'insensitive' };

  const skip = (query.page - 1) * query.pageSize;
  const [total, divisions] = await Promise.all([
    prisma.academicDivision.count({ where }),
    prisma.academicDivision.findMany({
      where,
      orderBy: [{ yearOfStudy: 'asc' }, { name: 'asc' }],
      skip,
      take: query.pageSize,
      include: DIVISION_INCLUDE,
    }),
  ]);

  return {
    divisions: divisions.map(toDTO),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getDivisionById(id: string): Promise<DivisionDTO> {
  const division = await prisma.academicDivision.findUnique({ where: { id }, include: DIVISION_INCLUDE });
  if (!division) throw ApiError.notFound('Division not found.');
  return toDTO(division);
}

export async function createDivision(input: CreateDivisionInput): Promise<DivisionDTO> {
  await assertReferencesExist(input.courseId, input.academicSessionId);

  try {
    const division = await prisma.academicDivision.create({
      data: {
        name: input.name,
        courseId: input.courseId,
        yearOfStudy: input.yearOfStudy,
        academicSessionId: input.academicSessionId,
        capacity: input.capacity ?? null,
        status: input.status,
      },
      include: DIVISION_INCLUDE,
    });
    return toDTO(division);
  } catch (error) {
    throw mapKnownError(error);
  }
}

export async function updateDivision(id: string, input: UpdateDivisionInput): Promise<DivisionDTO> {
  const existing = await prisma.academicDivision.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Division not found.');

  await assertReferencesExist(input.courseId, input.academicSessionId);

  try {
    const division = await prisma.academicDivision.update({
      where: { id },
      data: {
        name: input.name,
        courseId: input.courseId,
        yearOfStudy: input.yearOfStudy,
        academicSessionId: input.academicSessionId,
        capacity: input.capacity ?? null,
        status: input.status,
      },
      include: DIVISION_INCLUDE,
    });
    return toDTO(division);
  } catch (error) {
    throw mapKnownError(error);
  }
}

export async function updateDivisionStatus(id: string, input: UpdateDivisionStatusInput): Promise<DivisionDTO> {
  const existing = await prisma.academicDivision.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Division not found.');

  const division = await prisma.academicDivision.update({
    where: { id },
    data: { status: input.status },
    include: DIVISION_INCLUDE,
  });
  return toDTO(division);
}
