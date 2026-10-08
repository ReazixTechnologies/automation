import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import type {
  CreateDepartmentInput,
  ListDepartmentsQuery,
  UpdateDepartmentInput,
  UpdateDepartmentStatusInput,
} from './departments.schemas';

type DepartmentWithCounts = Prisma.AcademicDepartmentGetPayload<{
  include: { _count: { select: { courses: true; teachers: true } } };
}>;

export interface DepartmentDTO {
  id: string;
  name: string;
  code: string;
  description: string | null;
  establishedYear: number | null;
  intake: number | null;
  headOfDepartment: string | null;
  status: DepartmentWithCounts['status'];
  courseCount: number;
  facultyCount: number;
  source: string | null;
  sourceUrl: string | null;
  sourceVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function toDTO(department: DepartmentWithCounts): DepartmentDTO {
  return {
    id: department.id,
    name: department.name,
    code: department.code,
    description: department.description,
    establishedYear: department.establishedYear,
    intake: department.intake,
    headOfDepartment: department.headOfDepartment,
    status: department.status,
    courseCount: department._count.courses,
    facultyCount: department._count.teachers,
    source: department.source,
    sourceUrl: department.sourceUrl,
    sourceVerifiedAt: department.sourceVerifiedAt ? department.sourceVerifiedAt.toISOString() : null,
    createdAt: department.createdAt.toISOString(),
    updatedAt: department.updatedAt.toISOString(),
  };
}

function mapKnownError(error: unknown): unknown {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return ApiError.conflict('A department with this code already exists.', {
      code: 'A department with this code already exists.',
    });
  }
  return error;
}

export interface DepartmentListResult {
  departments: DepartmentDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export async function listDepartments(query: ListDepartmentsQuery): Promise<DepartmentListResult> {
  const where: Prisma.AcademicDepartmentWhereInput = {};
  if (query.status) where.status = query.status;
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { code: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const skip = (query.page - 1) * query.pageSize;
  const [total, departments] = await Promise.all([
    prisma.academicDepartment.count({ where }),
    prisma.academicDepartment.findMany({
      where,
      orderBy: { name: 'asc' },
      skip,
      take: query.pageSize,
      include: { _count: { select: { courses: true, teachers: true } } },
    }),
  ]);

  return {
    departments: departments.map(toDTO),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function getDepartmentById(id: string): Promise<DepartmentDTO> {
  const department = await prisma.academicDepartment.findUnique({
    where: { id },
    include: { _count: { select: { courses: true, teachers: true } } },
  });
  if (!department) throw ApiError.notFound('Department not found.');
  return toDTO(department);
}

export async function createDepartment(input: CreateDepartmentInput): Promise<DepartmentDTO> {
  try {
    const department = await prisma.academicDepartment.create({
      data: {
        name: input.name,
        code: input.code,
        description: input.description || null,
        establishedYear: input.establishedYear ?? null,
        intake: input.intake ?? null,
        headOfDepartment: input.headOfDepartment || null,
        status: input.status,
      },
      include: { _count: { select: { courses: true, teachers: true } } },
    });
    return toDTO(department);
  } catch (error) {
    throw mapKnownError(error);
  }
}

export async function updateDepartment(id: string, input: UpdateDepartmentInput): Promise<DepartmentDTO> {
  const existing = await prisma.academicDepartment.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Department not found.');

  try {
    const department = await prisma.academicDepartment.update({
      where: { id },
      data: {
        name: input.name,
        code: input.code,
        description: input.description || null,
        establishedYear: input.establishedYear ?? null,
        intake: input.intake ?? null,
        headOfDepartment: input.headOfDepartment || null,
        status: input.status,
      },
      include: { _count: { select: { courses: true, teachers: true } } },
    });
    return toDTO(department);
  } catch (error) {
    throw mapKnownError(error);
  }
}

export async function updateDepartmentStatus(
  id: string,
  input: UpdateDepartmentStatusInput,
): Promise<DepartmentDTO> {
  const existing = await prisma.academicDepartment.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Department not found.');

  const department = await prisma.academicDepartment.update({
    where: { id },
    data: { status: input.status },
    include: { _count: { select: { courses: true, teachers: true } } },
  });
  return toDTO(department);
}

/** Every active department, for populating dropdowns in Course/Subject/Faculty forms. */
export async function listAllActiveDepartments(): Promise<DepartmentDTO[]> {
  const departments = await prisma.academicDepartment.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { name: 'asc' },
    include: { _count: { select: { courses: true, teachers: true } } },
  });
  return departments.map(toDTO);
}
