import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import type {
  CreateSubjectInput,
  ListSubjectsQuery,
  UpdateSubjectInput,
  UpdateSubjectStatusInput,
} from './subjects.schemas';

type SubjectWithRelations = Prisma.AcademicSubjectGetPayload<{
  include: { department: true; course: true };
}>;

export interface SubjectDTO {
  id: string;
  name: string;
  code: string;
  department: { id: string; name: string; code: string };
  course: { id: string; name: string; code: string };
  semester: number;
  credits: number;
  subjectType: SubjectWithRelations['subjectType'];
  courseCategory: string | null;
  teachingScheme: string | null;
  status: SubjectWithRelations['status'];
  source: string | null;
  sourceUrl: string | null;
  sourceVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

function toDTO(subject: SubjectWithRelations): SubjectDTO {
  return {
    id: subject.id,
    name: subject.name,
    code: subject.code,
    department: { id: subject.department.id, name: subject.department.name, code: subject.department.code },
    course: { id: subject.course.id, name: subject.course.name, code: subject.course.code },
    semester: subject.semester,
    credits: subject.credits,
    subjectType: subject.subjectType,
    courseCategory: subject.courseCategory,
    teachingScheme: subject.teachingScheme,
    status: subject.status,
    source: subject.source,
    sourceUrl: subject.sourceUrl,
    sourceVerifiedAt: subject.sourceVerifiedAt ? subject.sourceVerifiedAt.toISOString() : null,
    createdAt: subject.createdAt.toISOString(),
    updatedAt: subject.updatedAt.toISOString(),
  };
}

/** Confirms the course exists, belongs to the given department, and returns nothing on success. */
async function assertCourseInDepartment(courseId: string, departmentId: string): Promise<void> {
  const course = await prisma.academicCourse.findUnique({ where: { id: courseId } });
  if (!course) {
    throw ApiError.badRequest('Selected course does not exist.', { courseId: 'Selected course does not exist.' });
  }
  if (course.departmentId !== departmentId) {
    throw ApiError.badRequest('Selected course does not belong to the selected department.', {
      courseId: 'Selected course does not belong to the selected department.',
    });
  }
}

function mapKnownError(error: unknown): unknown {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return ApiError.conflict('A subject with this code already exists in this course.', {
      code: 'A subject with this code already exists in this course.',
    });
  }
  return error;
}

export interface SubjectListResult {
  subjects: SubjectDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export async function listSubjects(query: ListSubjectsQuery): Promise<SubjectListResult> {
  const where: Prisma.AcademicSubjectWhereInput = {};
  if (query.departmentId) where.departmentId = query.departmentId;
  if (query.courseId) where.courseId = query.courseId;
  if (query.semester) where.semester = query.semester;
  if (query.status) where.status = query.status;
  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { code: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const skip = (query.page - 1) * query.pageSize;
  const [total, subjects] = await Promise.all([
    prisma.academicSubject.count({ where }),
    prisma.academicSubject.findMany({
      where,
      orderBy: [{ semester: 'asc' }, { name: 'asc' }],
      skip,
      take: query.pageSize,
      include: { department: true, course: true },
    }),
  ]);

  return {
    subjects: subjects.map(toDTO),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

export async function listAllActiveSubjects(): Promise<SubjectDTO[]> {
  const subjects = await prisma.academicSubject.findMany({
    where: { status: 'ACTIVE' },
    orderBy: [{ semester: 'asc' }, { name: 'asc' }],
    include: { department: true, course: true },
  });
  return subjects.map(toDTO);
}

export async function getSubjectById(id: string): Promise<SubjectDTO> {
  const subject = await prisma.academicSubject.findUnique({
    where: { id },
    include: { department: true, course: true },
  });
  if (!subject) throw ApiError.notFound('Subject not found.');
  return toDTO(subject);
}

export async function createSubject(input: CreateSubjectInput): Promise<SubjectDTO> {
  await assertCourseInDepartment(input.courseId, input.departmentId);

  try {
    const subject = await prisma.academicSubject.create({
      data: {
        name: input.name,
        code: input.code,
        departmentId: input.departmentId,
        courseId: input.courseId,
        semester: input.semester,
        credits: input.credits,
        subjectType: input.subjectType,
        courseCategory: input.courseCategory || null,
        status: input.status,
      },
      include: { department: true, course: true },
    });
    return toDTO(subject);
  } catch (error) {
    throw mapKnownError(error);
  }
}

export async function updateSubject(id: string, input: UpdateSubjectInput): Promise<SubjectDTO> {
  const existing = await prisma.academicSubject.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Subject not found.');

  await assertCourseInDepartment(input.courseId, input.departmentId);

  try {
    const subject = await prisma.academicSubject.update({
      where: { id },
      data: {
        name: input.name,
        code: input.code,
        departmentId: input.departmentId,
        courseId: input.courseId,
        semester: input.semester,
        credits: input.credits,
        subjectType: input.subjectType,
        courseCategory: input.courseCategory || null,
        status: input.status,
      },
      include: { department: true, course: true },
    });
    return toDTO(subject);
  } catch (error) {
    throw mapKnownError(error);
  }
}

export async function updateSubjectStatus(id: string, input: UpdateSubjectStatusInput): Promise<SubjectDTO> {
  const existing = await prisma.academicSubject.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Subject not found.');

  const subject = await prisma.academicSubject.update({
    where: { id },
    data: { status: input.status },
    include: { department: true, course: true },
  });
  return toDTO(subject);
}
