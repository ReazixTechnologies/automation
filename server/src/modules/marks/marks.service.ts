import { Prisma, type AssessmentType, type Teacher } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import type { SafeUser } from '../auth/auth.service';
import { requireTeacher } from '../attendance/attendance.live.service';
import { teacherSubjects } from '../attendance/attendance.teacher.service';
import { notifyMany } from '../notifications/notifications.service';
import { DEPARTMENT_LABELS, DIVISION_LABELS, YEAR_LABELS } from '../students/students.options';
import type { CreateAssessmentInput, ListAssessmentsQuery, SaveMarksInput, UpdateAssessmentInput } from './marks.schemas';

/**
 * Marks — assessments and scores.
 *
 * Scope:
 *   ADMIN   — every assessment; may create one for any active subject.
 *   TEACHER — only assessments they own, and only for subjects they actually
 *             teach (the same `teacherSubjects` rule Module 8 uses).
 *   STUDENT — only *published* assessments of their own class, and only their
 *             own mark (plus anonymous class average/highest).
 *
 * The class roster is exact: every ACTIVE student whose Module 2 record has
 * the assessment's department, year and division — plus anyone who already
 * has a mark in it (e.g. moved class afterwards), so no saved mark is hidden.
 */

export const ASSESSMENT_TYPE_LABELS: Record<AssessmentType, string> = {
  UNIT_TEST: 'Unit Test',
  MID_SEM: 'Mid-Semester Exam',
  END_SEM: 'End-Semester Exam',
  ASSIGNMENT: 'Assignment',
  PRACTICAL: 'Practical',
  ORAL: 'Oral / Viva',
  OTHER: 'Other',
};

const toOptions = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));

const round2 = (n: number) => Math.round(n * 100) / 100;

function toDateOnly(value: string | undefined): Date | null {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

const ASSESSMENT_INCLUDE = {
  subject: { select: { id: true, name: true, code: true, semester: true } },
  teacher: { select: { id: true, user: { select: { name: true } } } },
} satisfies Prisma.AssessmentInclude;

type AssessmentRow = Prisma.AssessmentGetPayload<{ include: typeof ASSESSMENT_INCLUDE }>;

interface Stats {
  entered: number;
  absent: number;
  average: number | null;
  highest: number | null;
  lowest: number | null;
}

function computeStats(marks: Array<{ marksObtained: number | null; isAbsent: boolean }>): Stats {
  const scored = marks.filter((m) => !m.isAbsent && m.marksObtained !== null).map((m) => m.marksObtained as number);
  return {
    entered: marks.length,
    absent: marks.filter((m) => m.isAbsent).length,
    average: scored.length ? round2(scored.reduce((a, b) => a + b, 0) / scored.length) : null,
    highest: scored.length ? Math.max(...scored) : null,
    lowest: scored.length ? Math.min(...scored) : null,
  };
}

function toDTO(a: AssessmentRow, stats?: Stats, rosterSize?: number) {
  return {
    id: a.id,
    title: a.title,
    type: a.type,
    typeLabel: ASSESSMENT_TYPE_LABELS[a.type],
    maxMarks: a.maxMarks,
    examDate: a.examDate ? a.examDate.toISOString().slice(0, 10) : null,
    department: a.department,
    departmentLabel: DEPARTMENT_LABELS[a.department],
    year: a.year,
    yearLabel: YEAR_LABELS[a.year],
    division: a.division,
    divisionLabel: DIVISION_LABELS[a.division],
    isPublished: a.isPublished,
    publishedAt: a.publishedAt?.toISOString() ?? null,
    subject: a.subject,
    createdBy: a.teacher ? { teacherId: a.teacher.id, name: a.teacher.user.name } : null,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
    ...(stats ? { stats } : {}),
    ...(rosterSize !== undefined ? { rosterSize } : {}),
  };
}

/** Null for an admin (sees everything); the teacher profile otherwise. */
async function scopeFor(user: SafeUser): Promise<Teacher | null> {
  return user.role === 'ADMIN' ? null : requireTeacher(user);
}

async function loadOwned(user: SafeUser, id: string): Promise<{ assessment: AssessmentRow; teacher: Teacher | null }> {
  const teacher = await scopeFor(user);
  const assessment = await prisma.assessment.findUnique({ where: { id }, include: ASSESSMENT_INCLUDE });
  // Another teacher's assessment is indistinguishable from a missing one.
  if (!assessment || (teacher && assessment.teacherId !== teacher.id)) {
    throw ApiError.notFound('Assessment not found.');
  }
  return { assessment, teacher };
}

function rosterWhere(a: Pick<AssessmentRow, 'id' | 'department' | 'year' | 'division'>): Prisma.StudentWhereInput {
  return {
    OR: [
      { department: a.department, year: a.year, division: a.division, enrollmentStatus: 'ACTIVE' },
      { marks: { some: { assessmentId: a.id } } },
    ],
  };
}

const byRollNumber = (a: { rollNumber: string }, b: { rollNumber: string }) =>
  a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true });

// ---------------------------------------------------------------------------
// Teacher / Admin
// ---------------------------------------------------------------------------

export async function getMarksOptions(user: SafeUser) {
  const teacher = await scopeFor(user);
  const subjects = teacher
    ? (await teacherSubjects(teacher)).map((s) => ({ id: s.id, name: s.name, code: s.code, semester: s.semester }))
    : await prisma.academicSubject.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true, name: true, code: true, semester: true },
        orderBy: [{ semester: 'asc' }, { name: 'asc' }],
      });

  return {
    subjects,
    departments: toOptions(DEPARTMENT_LABELS),
    years: toOptions(YEAR_LABELS),
    divisions: toOptions(DIVISION_LABELS),
    types: toOptions(ASSESSMENT_TYPE_LABELS),
  };
}

export async function listAssessments(user: SafeUser, query: ListAssessmentsQuery) {
  const teacher = await scopeFor(user);
  const where: Prisma.AssessmentWhereInput = {
    ...(teacher ? { teacherId: teacher.id } : {}),
    ...(query.subjectId ? { subjectId: query.subjectId } : {}),
    ...(query.department ? { department: query.department } : {}),
    ...(query.year ? { year: query.year } : {}),
    ...(query.division ? { division: query.division } : {}),
    ...(query.type ? { type: query.type } : {}),
    ...(query.published ? { isPublished: query.published === 'true' } : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.assessment.count({ where }),
    prisma.assessment.findMany({
      where,
      include: { ...ASSESSMENT_INCLUDE, marks: { select: { marksObtained: true, isAbsent: true } } },
      orderBy: [{ examDate: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  // One grouped count for every class on this page, instead of a query per row.
  const classes = await prisma.student.groupBy({
    by: ['department', 'year', 'division'],
    where: {
      enrollmentStatus: 'ACTIVE',
      OR: rows.map((r) => ({ department: r.department, year: r.year, division: r.division })),
    },
    _count: { _all: true },
  });
  const classSize = new Map(classes.map((c) => [`${c.department}|${c.year}|${c.division}`, c._count._all]));

  return {
    assessments: rows.map((r) => toDTO(r, computeStats(r.marks), classSize.get(`${r.department}|${r.year}|${r.division}`) ?? 0)),
    pagination: { page: query.page, pageSize: query.pageSize, total, totalPages: Math.max(1, Math.ceil(total / query.pageSize)) },
  };
}

function uniqueTitleConflict(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw ApiError.conflict('An assessment with this title already exists for this subject and class.', {
      title: 'Choose a different title for this subject and class.',
    });
  }
  throw error;
}

export async function createAssessment(user: SafeUser, input: CreateAssessmentInput) {
  const teacher = await scopeFor(user);
  if (teacher) {
    const subjects = await teacherSubjects(teacher);
    if (!subjects.some((s) => s.id === input.subjectId)) {
      throw ApiError.badRequest('You can only create assessments for subjects you teach.', { subjectId: 'Select one of your subjects.' });
    }
  } else {
    const subject = await prisma.academicSubject.findUnique({ where: { id: input.subjectId }, select: { id: true } });
    if (!subject) throw ApiError.badRequest('Subject not found.', { subjectId: 'Select a valid subject.' });
  }

  try {
    const created = await prisma.assessment.create({
      data: {
        subjectId: input.subjectId,
        teacherId: teacher?.id ?? null,
        department: input.department,
        year: input.year,
        division: input.division,
        title: input.title,
        type: input.type,
        maxMarks: input.maxMarks,
        examDate: toDateOnly(input.examDate || undefined),
      },
      include: ASSESSMENT_INCLUDE,
    });
    return toDTO(created);
  } catch (error) {
    uniqueTitleConflict(error);
  }
}

export async function getAssessment(user: SafeUser, id: string) {
  const { assessment } = await loadOwned(user, id);
  const [students, marks] = await Promise.all([
    prisma.student.findMany({
      where: rosterWhere(assessment),
      select: { id: true, prn: true, rollNumber: true, enrollmentStatus: true, user: { select: { name: true } } },
    }),
    prisma.mark.findMany({ where: { assessmentId: id } }),
  ]);
  const markByStudent = new Map(marks.map((m) => [m.studentId, m]));

  const rows = students.sort(byRollNumber).map((s) => {
    const mark = markByStudent.get(s.id);
    return {
      studentId: s.id,
      name: s.user.name,
      prn: s.prn,
      rollNumber: s.rollNumber,
      enrollmentStatus: s.enrollmentStatus,
      marksObtained: mark?.marksObtained ?? null,
      isAbsent: mark?.isAbsent ?? false,
      remarks: mark?.remarks ?? '',
      hasEntry: Boolean(mark),
    };
  });

  return { assessment: toDTO(assessment, computeStats(marks), rows.length), students: rows };
}

export async function updateAssessment(user: SafeUser, id: string, input: UpdateAssessmentInput) {
  await loadOwned(user, id);
  const highest = await prisma.mark.aggregate({ where: { assessmentId: id }, _max: { marksObtained: true } });
  if (highest._max.marksObtained !== null && input.maxMarks < highest._max.marksObtained) {
    throw ApiError.badRequest(`Maximum marks cannot be lower than a mark already entered (${highest._max.marksObtained}).`, {
      maxMarks: `Must be at least ${highest._max.marksObtained}.`,
    });
  }
  try {
    const updated = await prisma.assessment.update({
      where: { id },
      data: { title: input.title, type: input.type, maxMarks: input.maxMarks, examDate: toDateOnly(input.examDate || undefined) },
      include: ASSESSMENT_INCLUDE,
    });
    return toDTO(updated);
  } catch (error) {
    uniqueTitleConflict(error);
  }
}

export async function saveMarks(user: SafeUser, id: string, input: SaveMarksInput) {
  const { assessment } = await loadOwned(user, id);

  const ids = [...new Set(input.entries.map((e) => e.studentId))];
  const allowed = await prisma.student.findMany({ where: { id: { in: ids }, AND: [rosterWhere(assessment)] }, select: { id: true } });
  const allowedIds = new Set(allowed.map((s) => s.id));
  const outsider = ids.find((sid) => !allowedIds.has(sid));
  if (outsider) throw ApiError.badRequest('One or more students are not in this class.');

  for (const e of input.entries) {
    if (e.marksObtained !== null && e.marksObtained > assessment.maxMarks) {
      throw ApiError.badRequest(`Marks cannot be more than the maximum (${assessment.maxMarks}).`);
    }
  }

  const toClear = input.entries.filter((e) => !e.isAbsent && e.marksObtained === null).map((e) => e.studentId);
  const toSave = input.entries.filter((e) => e.isAbsent || e.marksObtained !== null);

  await prisma.$transaction([
    prisma.mark.deleteMany({ where: { assessmentId: id, studentId: { in: toClear } } }),
    ...toSave.map((e) => {
      const data = {
        marksObtained: e.isAbsent ? null : round2(e.marksObtained as number),
        isAbsent: e.isAbsent,
        remarks: e.remarks ? e.remarks : null,
      };
      return prisma.mark.upsert({
        where: { assessmentId_studentId: { assessmentId: id, studentId: e.studentId } },
        create: { assessmentId: id, studentId: e.studentId, ...data },
        update: data,
      });
    }),
  ]);

  return { saved: toSave.length, cleared: toClear.length, assessment };
}

export async function setPublished(user: SafeUser, id: string, published: boolean) {
  const { assessment } = await loadOwned(user, id);
  if (published && !assessment.isPublished) {
    const count = await prisma.mark.count({ where: { assessmentId: id } });
    if (count === 0) throw ApiError.badRequest('Enter at least one mark before publishing.');
  }
  const updated = await prisma.assessment.update({
    where: { id },
    data: { isPublished: published, publishedAt: published ? (assessment.publishedAt ?? new Date()) : null },
    include: ASSESSMENT_INCLUDE,
  });

  if (published && !assessment.isPublished) {
    const recipients = await prisma.mark.findMany({
      where: { assessmentId: id },
      select: { student: { select: { userId: true } } },
    });
    await notifyMany(
      recipients.map((r) => ({
        recipientId: r.student.userId,
        type: 'ACADEMIC' as const,
        category: 'academicUpdates' as const,
        title: 'Marks published',
        message: `Your marks for ${assessment.title} — ${assessment.subject.name} (${assessment.subject.code}) are now available.`,
        linkPath: '/student/marks',
        related: { type: 'Assessment', id },
        dedupeKey: `marks-published:${id}:${updated.publishedAt?.getTime()}`,
        expiresInDays: 90,
      })),
    );
  }

  return toDTO(updated);
}

export async function deleteAssessment(user: SafeUser, id: string) {
  const { assessment } = await loadOwned(user, id);
  await prisma.assessment.delete({ where: { id } });
  return assessment;
}

// ---------------------------------------------------------------------------
// Student
// ---------------------------------------------------------------------------

export async function getMyMarks(user: SafeUser) {
  const student = await prisma.student.findUnique({ where: { userId: user.id } });
  if (!student) throw ApiError.forbidden('Your account is not linked to a student record. Please contact the administrator.');

  const assessments = await prisma.assessment.findMany({
    where: {
      isPublished: true,
      OR: [
        { department: student.department, year: student.year, division: student.division },
        { marks: { some: { studentId: student.id } } },
      ],
    },
    include: { ...ASSESSMENT_INCLUDE, marks: { select: { studentId: true, marksObtained: true, isAbsent: true, remarks: true } } },
    orderBy: [{ examDate: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
  });

  const bySubject = new Map<
    string,
    { subject: AssessmentRow['subject']; assessments: Array<Record<string, unknown>>; obtained: number; max: number }
  >();

  for (const a of assessments) {
    const mine = a.marks.find((m) => m.studentId === student.id);
    const stats = computeStats(a.marks);
    const group = bySubject.get(a.subject.id) ?? { subject: a.subject, assessments: [], obtained: 0, max: 0 };
    group.assessments.push({
      id: a.id,
      title: a.title,
      type: a.type,
      typeLabel: ASSESSMENT_TYPE_LABELS[a.type],
      maxMarks: a.maxMarks,
      examDate: a.examDate ? a.examDate.toISOString().slice(0, 10) : null,
      publishedAt: a.publishedAt?.toISOString() ?? null,
      status: !mine ? 'NOT_ENTERED' : mine.isAbsent ? 'ABSENT' : 'SCORED',
      marksObtained: mine?.marksObtained ?? null,
      percentage: mine?.marksObtained != null ? round2((mine.marksObtained / a.maxMarks) * 100) : null,
      remarks: mine?.remarks ?? null,
      classAverage: stats.average,
      classHighest: stats.highest,
    });
    // Absent counts against the student (0 of max); a mark not yet entered doesn't count.
    if (mine) {
      group.obtained += mine.marksObtained ?? 0;
      group.max += a.maxMarks;
    }
    bySubject.set(a.subject.id, group);
  }

  const subjects = [...bySubject.values()]
    .map((g) => ({
      subject: g.subject,
      assessments: g.assessments,
      totalObtained: round2(g.obtained),
      totalMax: g.max,
      percentage: g.max > 0 ? round2((g.obtained / g.max) * 100) : null,
    }))
    .sort((a, b) => a.subject.semester - b.subject.semester || a.subject.name.localeCompare(b.subject.name));

  const obtained = subjects.reduce((s, g) => s + g.totalObtained, 0);
  const max = subjects.reduce((s, g) => s + g.totalMax, 0);

  return {
    overall: {
      totalObtained: round2(obtained),
      totalMax: max,
      percentage: max > 0 ? round2((obtained / max) * 100) : null,
      assessmentCount: assessments.length,
    },
    subjects,
  };
}
