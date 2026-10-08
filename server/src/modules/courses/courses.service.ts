import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import type { CreateCourseInput, ListCoursesQuery, UpdateCourseInput, UpdateCourseStatusInput } from './courses.schemas';

type CourseWithDepartment = Prisma.AcademicCourseGetPayload<{ include: { department: true } }>;

export interface CourseDTO {
  id: string;
  name: string;
  code: string;
  department: { id: string; name: string; code: string };
  durationYears: number;
  status: CourseWithDepartment['status'];
  source: string | null;
  sourceUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

function toDTO(course: CourseWithDepartment): CourseDTO {
  return {
    id: course.id,
    name: course.name,
    code: course.code,
    department: { id: course.department.id, name: course.department.name, code: course.department.code },
    durationYears: course.durationYears,
    status: course.status,
    source: course.source,
    sourceUrl: course.sourceUrl,
    createdAt: course.createdAt.toISOString(),
    updatedAt: course.updatedAt.toISOString(),
  };
}

async function assertDepartmentExists(departmentId: string): Promise<void> {
  const department = await prisma.academicDepartment.findUnique({ where: { id: departmentId } });
  if (!department) {
    throw ApiError.badRequest('Selected department does not exist.', {
      departmentId: 'Selected department does not exist.',
    });
  }
}

function mapKnownError(error: unknown): unknown {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return ApiError.conflict('A course with this code already exists in this department.', {
      code: 'A course with this code already exists in this department.',
    });
  }
  return error;
}

export interface CourseListResult {
  courses: CourseDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export async function listCourses(query: ListCoursesQuery): Promise<CourseListResult> {
  const where: Prisma.AcademicCourseWhereInput = {};
  if (query.departmentId) where.departmentId = query.departmentId;
  if (query.status) where.status = query.status;
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { code: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const skip = (query.page - 1) * query.pageSize;
  const [total, courses] = await Promise.all([
    prisma.academicCourse.count({ where }),
    prisma.academicCourse.findMany({
      where,
      orderBy: { name: 'asc' },
      skip,
      take: query.pageSize,
      include: { department: true },
    }),
  ]);

  return {
    courses: courses.map(toDTO),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function listAllActiveCourses(): Promise<CourseDTO[]> {
  const courses = await prisma.academicCourse.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { name: 'asc' },
    include: { department: true },
  });
  return courses.map(toDTO);
}

export async function getCourseById(id: string): Promise<CourseDTO> {
  const course = await prisma.academicCourse.findUnique({ where: { id }, include: { department: true } });
  if (!course) throw ApiError.notFound('Course not found.');
  return toDTO(course);
}

export async function createCourse(input: CreateCourseInput): Promise<CourseDTO> {
  await assertDepartmentExists(input.departmentId);

  try {
    const course = await prisma.academicCourse.create({
      data: {
        name: input.name,
        code: input.code,
        departmentId: input.departmentId,
        durationYears: input.durationYears,
        status: input.status,
      },
      include: { department: true },
    });
    return toDTO(course);
  } catch (error) {
    throw mapKnownError(error);
  }
}

export async function updateCourse(id: string, input: UpdateCourseInput): Promise<CourseDTO> {
  const existing = await prisma.academicCourse.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Course not found.');

  await assertDepartmentExists(input.departmentId);

  try {
    const course = await prisma.academicCourse.update({
      where: { id },
      data: {
        name: input.name,
        code: input.code,
        departmentId: input.departmentId,
        durationYears: input.durationYears,
        status: input.status,
      },
      include: { department: true },
    });
    return toDTO(course);
  } catch (error) {
    throw mapKnownError(error);
  }
}

export async function updateCourseStatus(id: string, input: UpdateCourseStatusInput): Promise<CourseDTO> {
  const existing = await prisma.academicCourse.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Course not found.');

  const course = await prisma.academicCourse.update({
    where: { id },
    data: { status: input.status },
    include: { department: true },
  });
  return toDTO(course);
}
