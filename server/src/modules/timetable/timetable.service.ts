import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import type { SafeUser } from '../auth/auth.service';
import type {
  CreateTimetableInput,
  ListTimetableQuery,
  UpdateTimetableInput,
  UpdateTimetableStatusInput,
} from './timetable.schemas';

const TIMETABLE_INCLUDE = {
  department: true,
  course: true,
  division: true,
  subject: true,
  teacher: { include: { user: true } },
  academicSession: true,
} satisfies Prisma.TimetableInclude;

type TimetableWithRelations = Prisma.TimetableGetPayload<{ include: typeof TIMETABLE_INCLUDE }>;

export interface TimetableDTO {
  id: string;
  department: { id: string; name: string; code: string };
  course: { id: string; name: string; code: string };
  yearOfStudy: TimetableWithRelations['yearOfStudy'];
  semester: number;
  division: { id: string; name: string } | null;
  subject: { id: string; name: string; code: string };
  teacher: { id: string; name: string } | null;
  academicSession: { id: string; label: string };
  dayOfWeek: TimetableWithRelations['dayOfWeek'];
  startTime: string;
  endTime: string;
  classroom: string | null;
  status: TimetableWithRelations['status'];
  createdAt: string;
  updatedAt: string;
}

function toDTO(entry: TimetableWithRelations): TimetableDTO {
  return {
    id: entry.id,
    department: { id: entry.department.id, name: entry.department.name, code: entry.department.code },
    course: { id: entry.course.id, name: entry.course.name, code: entry.course.code },
    yearOfStudy: entry.yearOfStudy,
    semester: entry.semester,
    division: entry.division ? { id: entry.division.id, name: entry.division.name } : null,
    subject: { id: entry.subject.id, name: entry.subject.name, code: entry.subject.code },
    teacher: entry.teacher ? { id: entry.teacher.id, name: entry.teacher.user.name } : null,
    academicSession: { id: entry.academicSession.id, label: entry.academicSession.label },
    dayOfWeek: entry.dayOfWeek,
    startTime: entry.startTime,
    endTime: entry.endTime,
    classroom: entry.classroom,
    status: entry.status,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}

function fieldError(field: string, message: string): ApiError {
  return ApiError.badRequest(message, { [field]: message });
}

interface ReferenceCheckInput {
  departmentId: string;
  courseId: string;
  subjectId: string;
  semester: number;
  yearOfStudy: string;
  divisionId?: string;
  teacherId?: string;
}

/** Confirms every referenced entity exists and is actually related the way the form claims — spec §37/§38. */
async function assertReferencesExist(input: ReferenceCheckInput): Promise<void> {
  const [department, course, subject] = await Promise.all([
    prisma.academicDepartment.findUnique({ where: { id: input.departmentId } }),
    prisma.academicCourse.findUnique({ where: { id: input.courseId } }),
    prisma.academicSubject.findUnique({ where: { id: input.subjectId } }),
  ]);

  if (!department) throw fieldError('departmentId', 'Selected department does not exist.');
  if (!course) throw fieldError('courseId', 'Selected course does not exist.');
  if (!subject) throw fieldError('subjectId', 'Selected subject does not exist.');

  if (course.departmentId !== input.departmentId) {
    throw fieldError('courseId', 'Selected course does not belong to the selected department.');
  }
  if (subject.departmentId !== input.departmentId || subject.courseId !== input.courseId) {
    throw fieldError('subjectId', 'Selected subject does not belong to the selected department and course.');
  }
  if (subject.semester !== input.semester) {
    throw fieldError('semester', 'Semester does not match the selected subject.');
  }

  if (input.divisionId) {
    const division = await prisma.academicDivision.findUnique({ where: { id: input.divisionId } });
    if (!division) throw fieldError('divisionId', 'Selected division does not exist.');
    if (division.courseId !== input.courseId) {
      throw fieldError('divisionId', 'Selected division does not belong to the selected course.');
    }
    if (division.yearOfStudy !== input.yearOfStudy) {
      throw fieldError('divisionId', 'Selected division does not belong to the selected year.');
    }
  }

  if (input.teacherId) {
    const teacher = await prisma.teacher.findUnique({ where: { id: input.teacherId } });
    if (!teacher) throw fieldError('teacherId', 'Selected faculty member does not exist.');
    if (teacher.departmentId !== input.departmentId) {
      throw fieldError('teacherId', 'Selected faculty member does not belong to the selected department.');
    }
  }
}

async function assertAcademicSessionExists(academicSessionId: string): Promise<void> {
  const session = await prisma.academicSession.findUnique({ where: { id: academicSessionId } });
  if (!session) throw fieldError('academicSessionId', 'Selected academic year does not exist.');
}

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':');
  return Number(hours) * 60 + Number(minutes);
}

interface ConflictCheckInput {
  teacherId?: string | null;
  divisionId?: string | null;
  classroom?: string | null;
  dayOfWeek: Prisma.TimetableWhereInput['dayOfWeek'];
  startTime: string;
  endTime: string;
}

/**
 * Conflict detection (spec §18/§19/§52): a class cannot overlap another
 * ACTIVE class for the same faculty, division or classroom on the same day.
 * Only checked against fields that are actually set — a schedule with no
 * faculty/division/classroom assigned yet has nothing to conflict on.
 */
async function assertNoConflicts(input: ConflictCheckInput, excludeId?: string): Promise<void> {
  const orConditions: Prisma.TimetableWhereInput[] = [];
  if (input.teacherId) orConditions.push({ teacherId: input.teacherId });
  if (input.divisionId) orConditions.push({ divisionId: input.divisionId });
  if (input.classroom) orConditions.push({ classroom: input.classroom });
  if (orConditions.length === 0) return;

  const candidates = await prisma.timetable.findMany({
    where: {
      dayOfWeek: input.dayOfWeek,
      status: 'ACTIVE',
      ...(excludeId ? { id: { not: excludeId } } : {}),
      OR: orConditions,
    },
  });

  const newStart = timeToMinutes(input.startTime);
  const newEnd = timeToMinutes(input.endTime);

  for (const candidate of candidates) {
    const overlaps = timeToMinutes(candidate.startTime) < newEnd && timeToMinutes(candidate.endTime) > newStart;
    if (!overlaps) continue;

    if (input.teacherId && candidate.teacherId === input.teacherId) {
      throw ApiError.conflict('Schedule conflict detected. Faculty is already assigned during this time.');
    }
    if (input.divisionId && candidate.divisionId === input.divisionId) {
      throw ApiError.conflict('Schedule conflict detected. This division already has a class during this time.');
    }
    if (input.classroom && candidate.classroom === input.classroom) {
      throw ApiError.conflict('Schedule conflict detected. This classroom is already occupied during this time.');
    }
  }
}

export interface TimetableListResult {
  timetable: TimetableDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  /** Only meaningful for TEACHER/STUDENT — false when we couldn't resolve who they are academically. */
  matched?: boolean;
}

function emptyResult(query: ListTimetableQuery): TimetableListResult {
  return {
    timetable: [],
    pagination: { page: query.page, pageSize: query.pageSize, total: 0, totalPages: 1 },
    matched: false,
  };
}

/**
 * A single endpoint scoped by caller role (spec §35/§36):
 *   - ADMIN: every filter in the query is honoured.
 *   - TEACHER: forced to their own Teacher.id, ignoring any other scoping filter.
 *   - STUDENT: forced to their resolvable academic grouping — currently just
 *     "is this a first-year student", since Module 3's only course
 *     (`FYBTECH`) is explicitly "Common to All Branches" per the official
 *     course-structure document, and Module 3 has seeded zero divisions (see
 *     README → "Official data policy"), so only division-agnostic entries
 *     can be shown. A student outside that (or with no linked Student row —
 *     e.g. Module 1's demo teacher/student accounts) gets `matched: false`.
 */
export async function listTimetable(query: ListTimetableQuery, requestingUser: SafeUser): Promise<TimetableListResult> {
  const where: Prisma.TimetableWhereInput = {};

  if (requestingUser.role === 'ADMIN') {
    if (query.academicSessionId) where.academicSessionId = query.academicSessionId;
    if (query.departmentId) where.departmentId = query.departmentId;
    if (query.courseId) where.courseId = query.courseId;
    if (query.yearOfStudy) where.yearOfStudy = query.yearOfStudy;
    if (query.semester) where.semester = query.semester;
    if (query.divisionId) where.divisionId = query.divisionId;
    if (query.subjectId) where.subjectId = query.subjectId;
    if (query.teacherId) where.teacherId = query.teacherId;
    if (query.day) where.dayOfWeek = query.day;
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { subject: { name: { contains: query.search, mode: 'insensitive' } } },
        { subject: { code: { contains: query.search, mode: 'insensitive' } } },
        { teacher: { user: { name: { contains: query.search, mode: 'insensitive' } } } },
        { course: { name: { contains: query.search, mode: 'insensitive' } } },
        { division: { name: { contains: query.search, mode: 'insensitive' } } },
        { classroom: { contains: query.search, mode: 'insensitive' } },
      ];
    }
  } else if (requestingUser.role === 'TEACHER') {
    const teacher = await prisma.teacher.findUnique({ where: { userId: requestingUser.id } });
    if (!teacher) return emptyResult(query);

    where.teacherId = teacher.id;
    where.status = 'ACTIVE';
    if (query.day) where.dayOfWeek = query.day;
  } else {
    const student = await prisma.student.findUnique({ where: { userId: requestingUser.id } });
    if (!student || student.year !== 'FIRST') return emptyResult(query);

    where.yearOfStudy = 'FIRST';
    where.divisionId = null;
    where.status = 'ACTIVE';
    if (query.day) where.dayOfWeek = query.day;
  }

  const skip = (query.page - 1) * query.pageSize;
  const [total, entries] = await Promise.all([
    prisma.timetable.count({ where }),
    prisma.timetable.findMany({
      where,
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      skip,
      take: query.pageSize,
      include: TIMETABLE_INCLUDE,
    }),
  ]);

  const result: TimetableListResult = {
    timetable: entries.map(toDTO),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
  if (requestingUser.role !== 'ADMIN') result.matched = true;
  return result;
}

export async function getTimetableById(id: string, requestingUser: SafeUser): Promise<TimetableDTO> {
  const entry = await prisma.timetable.findUnique({ where: { id }, include: TIMETABLE_INCLUDE });
  if (!entry) throw ApiError.notFound('Timetable entry not found.');

  if (requestingUser.role === 'TEACHER') {
    const teacher = await prisma.teacher.findUnique({ where: { userId: requestingUser.id } });
    if (!teacher || entry.teacherId !== teacher.id) throw ApiError.notFound('Timetable entry not found.');
  } else if (requestingUser.role === 'STUDENT') {
    const student = await prisma.student.findUnique({ where: { userId: requestingUser.id } });
    if (!student || student.year !== 'FIRST' || entry.yearOfStudy !== 'FIRST' || entry.divisionId !== null) {
      throw ApiError.notFound('Timetable entry not found.');
    }
  }

  return toDTO(entry);
}

function toWriteData(input: CreateTimetableInput | UpdateTimetableInput) {
  return {
    departmentId: input.departmentId,
    courseId: input.courseId,
    yearOfStudy: input.yearOfStudy,
    semester: input.semester,
    divisionId: input.divisionId || null,
    subjectId: input.subjectId,
    teacherId: input.teacherId || null,
    academicSessionId: input.academicSessionId,
    dayOfWeek: input.dayOfWeek,
    startTime: input.startTime,
    endTime: input.endTime,
    classroom: input.classroom || null,
    status: input.status,
  };
}

export async function createTimetable(input: CreateTimetableInput): Promise<TimetableDTO> {
  await assertAcademicSessionExists(input.academicSessionId);
  await assertReferencesExist(input);
  await assertNoConflicts({
    teacherId: input.teacherId || null,
    divisionId: input.divisionId || null,
    classroom: input.classroom || null,
    dayOfWeek: input.dayOfWeek,
    startTime: input.startTime,
    endTime: input.endTime,
  });

  const entry = await prisma.timetable.create({ data: toWriteData(input), include: TIMETABLE_INCLUDE });
  return toDTO(entry);
}

export async function updateTimetable(id: string, input: UpdateTimetableInput): Promise<TimetableDTO> {
  const existing = await prisma.timetable.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Timetable entry not found.');

  await assertAcademicSessionExists(input.academicSessionId);
  await assertReferencesExist(input);
  await assertNoConflicts(
    {
      teacherId: input.teacherId || null,
      divisionId: input.divisionId || null,
      classroom: input.classroom || null,
      dayOfWeek: input.dayOfWeek,
      startTime: input.startTime,
      endTime: input.endTime,
    },
    id, // exclude self — spec §53
  );

  const entry = await prisma.timetable.update({ where: { id }, data: toWriteData(input), include: TIMETABLE_INCLUDE });
  return toDTO(entry);
}

export async function updateTimetableStatus(id: string, input: UpdateTimetableStatusInput): Promise<TimetableDTO> {
  const existing = await prisma.timetable.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Timetable entry not found.');

  // Reactivating a previously-deactivated entry could newly collide with
  // something scheduled while it was inactive, so it gets the same check a
  // fresh create/update would.
  if (input.status === 'ACTIVE' && existing.status !== 'ACTIVE') {
    await assertNoConflicts(
      {
        teacherId: existing.teacherId,
        divisionId: existing.divisionId,
        classroom: existing.classroom,
        dayOfWeek: existing.dayOfWeek,
        startTime: existing.startTime,
        endTime: existing.endTime,
      },
      id,
    );
  }

  const entry = await prisma.timetable.update({
    where: { id },
    data: { status: input.status },
    include: TIMETABLE_INCLUDE,
  });
  return toDTO(entry);
}
