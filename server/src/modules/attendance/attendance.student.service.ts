import type { AttendanceStatus, Prisma } from '@prisma/client';
import { ATTENDED_STATUSES, finishTally, isCompleted } from './attendance.calc';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import type { SafeUser } from '../auth/auth.service';
import { COURSE_LABELS, DEPARTMENT_LABELS, DIVISION_LABELS, YEAR_LABELS } from '../students/students.options';
import {
  expectedSessionsFilter,
  MAPPING_INCOMPLETE_MESSAGE,
  STUDENT_TOTALS_UNKNOWN_MESSAGE,
} from './attendance.eligibility';

/**
 * Module 7 — Student Attendance Dashboard.
 *
 * Every function here resolves the student from the signed-in user
 * (`Student.userId === req.user.id`) and only ever queries that student's
 * own records — there is no student id parameter to tamper with.
 *
 * Calculation policy (documented in README → Module 7):
 *   - Only *completed* sessions (CLOSED or EXPIRED) count toward totals. An
 *     OPEN session is "in progress" — never an absence.
 *   - Attended = a PRESENT or LATE record. EXCUSED removes the class from the
 *     denominator. Anything else (ABSENT, or an unknown status) is not attended.
 *   - The denominator (classes the student was expected at) comes from
 *     `expectedSessionsFilter` — the same ATTENDANCE_ROSTER_POLICY Module 6
 *     uses. Under the default `strict` policy it cannot be established, so
 *     totals, absences and percentages are null ("Not available") and only
 *     the attended counts are shown.
 *   - Counting is per session id, so a duplicate row could never inflate a
 *     total (the database already forbids duplicates).
 */

const RECENT_LIMIT = 8;
const TREND_WEEKS = 12;
const ATTENDED = ATTENDED_STATUSES;

async function requireStudent(user: SafeUser) {
  const student = await prisma.student.findUnique({ where: { userId: user.id } });
  if (!student) throw new ApiError(422, MAPPING_INCOMPLETE_MESSAGE, { code: 'ACADEMIC_MAPPING_INCOMPLETE' });
  return student;
}

const RECORD_SELECT = {
  id: true,
  status: true,
  markedAt: true,
  method: true,
  session: {
    select: {
      id: true,
      status: true,
      date: true,
      startTime: true,
      endTime: true,
      subject: { select: { id: true, name: true, code: true } },
      teacher: { select: { user: { select: { name: true } } } },
    },
  },
} satisfies Prisma.AttendanceRecordSelect;

type RecordRow = Prisma.AttendanceRecordGetPayload<{ select: typeof RECORD_SELECT }>;

function toRecordDTO(record: RecordRow) {
  return {
    id: record.id,
    status: record.status,
    method: record.method,
    markedAt: record.markedAt.toISOString(),
    date: record.session.date.toISOString(),
    classStartTime: record.session.startTime,
    classEndTime: record.session.endTime,
    sessionStatus: record.session.status,
    subject: record.session.subject,
    teacherName: record.session.teacher?.user.name ?? null,
  };
}

export type StudentRecordDTO = ReturnType<typeof toRecordDTO>;

/** Monday of the week containing an institute calendar date (stored at UTC midnight). */
function weekStart(date: Date): string {
  const day = (date.getUTCDay() + 6) % 7;
  const monday = new Date(date.getTime() - day * 86_400_000);
  return monday.toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Summary (dashboard)
// ---------------------------------------------------------------------------

export async function getStudentSummary(user: SafeUser) {
  const student = await requireStudent(user);
  const expectedWhere = expectedSessionsFilter(student);

  const [records, expectedSessions, academicYear] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: { studentId: student.id },
      orderBy: { markedAt: 'desc' },
      select: RECORD_SELECT,
    }),
    expectedWhere
      ? prisma.attendanceSession.findMany({
          where: expectedWhere,
          select: { id: true, date: true, subject: { select: { id: true, name: true, code: true } } },
        })
      : Promise.resolve(null),
    prisma.academicSession.findFirst({ where: { status: 'ACTIVE' }, select: { label: true } }),
  ]);

  const expectedIds = expectedSessions ? new Set(expectedSessions.map((s) => s.id)) : null;
  // A record counts toward totals only for a completed session — and, when the
  // denominator is known, only for a session inside it (numerator ⊆ denominator).
  const counted = records.filter(
    (r) => isCompleted(r.session.status) && (expectedIds === null || expectedIds.has(r.session.id)),
  );

  type Bucket = { subject: { id: string; name: string; code: string }; attended: Set<string>; excused: Set<string>; expected: Set<string>; last: Date | null };
  const subjects = new Map<string, Bucket>();
  const bucket = (subject: Bucket['subject']) => {
    let entry = subjects.get(subject.id);
    if (!entry) {
      entry = { subject, attended: new Set(), excused: new Set(), expected: new Set(), last: null };
      subjects.set(subject.id, entry);
    }
    return entry;
  };

  for (const session of expectedSessions ?? []) bucket(session.subject).expected.add(session.id);
  for (const record of counted) {
    const entry = bucket(record.session.subject);
    if (ATTENDED.has(record.status)) entry.attended.add(record.session.id);
    if (record.status === 'EXCUSED') entry.excused.add(record.session.id);
    if (!entry.last || record.markedAt > entry.last) entry.last = record.markedAt;
  }

  const known = expectedIds !== null;
  const subjectRows = [...subjects.values()]
    .map((entry) => ({
      subject: entry.subject,
      lastMarkedAt: entry.last?.toISOString() ?? null,
      ...finishTally(entry.attended.size, known ? entry.expected.size : null, entry.excused.size),
    }))
    .sort((a, b) => a.subject.name.localeCompare(b.subject.name));

  const overall = finishTally(
    subjectRows.reduce((sum, row) => sum + row.attended, 0),
    known ? expectedIds.size : null,
    subjectRows.reduce((sum, row) => sum + row.excused, 0),
  );

  // Weekly trend over the most recent weeks that have any data.
  const weeks = new Map<string, { attended: Set<string>; expected: Set<string>; excused: Set<string> }>();
  const week = (key: string) => {
    let entry = weeks.get(key);
    if (!entry) {
      entry = { attended: new Set(), expected: new Set(), excused: new Set() };
      weeks.set(key, entry);
    }
    return entry;
  };
  for (const session of expectedSessions ?? []) week(weekStart(session.date)).expected.add(session.id);
  for (const record of counted) {
    const entry = week(weekStart(record.session.date));
    if (ATTENDED.has(record.status)) entry.attended.add(record.session.id);
    if (record.status === 'EXCUSED') entry.excused.add(record.session.id);
  }
  const trend = [...weeks.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-TREND_WEEKS)
    .map(([start, entry]) => {
      const tally = finishTally(entry.attended.size, known ? entry.expected.size : null, entry.excused.size);
      return { weekStart: start, attended: tally.attended, eligible: tally.eligible, percentage: tally.percentage };
    });

  return {
    student: {
      name: user.name,
      prn: student.prn,
      rollNumber: student.rollNumber,
      department: DEPARTMENT_LABELS[student.department],
      course: COURSE_LABELS[student.course],
      year: YEAR_LABELS[student.year],
      division: DIVISION_LABELS[student.division],
      academicYear: academicYear?.label ?? null,
      enrollmentStatus: student.enrollmentStatus,
    },
    policy: {
      rosterPolicy: env.attendanceRosterPolicy,
      totalsAvailable: known,
      totalsUnavailableReason: known ? null : STUDENT_TOTALS_UNKNOWN_MESSAGE,
      goodThreshold: env.attendanceGoodThreshold,
      warningThreshold: env.attendanceWarningThreshold,
      minSessionsForStatus: env.attendanceMinSessionsForStatus,
    },
    overall: { ...overall, subjectsTracked: subjectRows.length },
    inProgress: records.filter((r) => r.session.status === 'OPEN').length,
    subjects: subjectRows,
    trend,
    recent: records.slice(0, RECENT_LIMIT).map(toRecordDTO),
    hasAnyData: records.length > 0 || (expectedSessions?.length ?? 0) > 0,
  };
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

export interface StudentHistoryQuery {
  from?: string;
  to?: string;
  subjectId?: string;
  status?: AttendanceStatus;
  search?: string;
  page: number;
  pageSize: number;
}

function dayStart(value: string): Date | null {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function getStudentHistory(user: SafeUser, query: StudentHistoryQuery) {
  const student = await requireStudent(user);

  const sessionWhere: Prisma.AttendanceSessionWhereInput = {};
  if (query.subjectId) sessionWhere.subjectId = query.subjectId;
  const from = query.from ? dayStart(query.from) : null;
  const to = query.to ? dayStart(query.to) : null;
  if (from || to) {
    sessionWhere.date = {
      ...(from ? { gte: from } : {}),
      ...(to ? { lt: new Date(to.getTime() + 86_400_000) } : {}),
    };
  }
  if (query.search) {
    sessionWhere.OR = [
      { subject: { name: { contains: query.search, mode: 'insensitive' } } },
      { subject: { code: { contains: query.search, mode: 'insensitive' } } },
      { teacher: { user: { name: { contains: query.search, mode: 'insensitive' } } } },
    ];
  }

  const where: Prisma.AttendanceRecordWhereInput = {
    studentId: student.id,
    ...(query.status ? { status: query.status } : {}),
    ...(Object.keys(sessionWhere).length > 0 ? { session: sessionWhere } : {}),
  };

  const [total, records] = await Promise.all([
    prisma.attendanceRecord.count({ where }),
    prisma.attendanceRecord.findMany({
      where,
      orderBy: [{ markedAt: 'desc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: RECORD_SELECT,
    }),
  ]);

  return {
    records: records.map(toRecordDTO),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

// ---------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------

export async function getStudentCalendar(user: SafeUser, month: string) {
  const student = await requireStudent(user);
  const start = new Date(`${month}-01T00:00:00.000Z`);
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  const expectedWhere = expectedSessionsFilter(student);

  const [records, expectedSessions] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: { studentId: student.id, session: { date: { gte: start, lt: end } } },
      orderBy: { markedAt: 'asc' },
      select: RECORD_SELECT,
    }),
    expectedWhere
      ? prisma.attendanceSession.findMany({
          where: { AND: [expectedWhere, { date: { gte: start, lt: end } }] },
          orderBy: { startedAt: 'asc' },
          select: {
            id: true,
            date: true,
            startTime: true,
            endTime: true,
            subject: { select: { id: true, name: true, code: true } },
          },
        })
      : Promise.resolve(null),
  ]);

  type Day = {
    date: string;
    records: StudentRecordDTO[];
    /** Completed expected classes with no attended/excused record — null when that can't be established. */
    missed: Array<{ sessionId: string; subject: { id: string; name: string; code: string }; classStartTime: string; classEndTime: string }> | null;
  };
  const days = new Map<string, Day>();
  const day = (date: Date) => {
    const key = date.toISOString().slice(0, 10);
    let entry = days.get(key);
    if (!entry) {
      entry = { date: key, records: [], missed: expectedSessions ? [] : null };
      days.set(key, entry);
    }
    return entry;
  };

  const accounted = new Set<string>();
  for (const record of records) {
    day(record.session.date).records.push(toRecordDTO(record));
    // Any record (including an explicit ABSENT) already describes that class.
    accounted.add(record.session.id);
  }
  for (const session of expectedSessions ?? []) {
    if (accounted.has(session.id)) continue;
    day(session.date).missed?.push({
      sessionId: session.id,
      subject: session.subject,
      classStartTime: session.startTime,
      classEndTime: session.endTime,
    });
  }

  return {
    month,
    totalsAvailable: expectedSessions !== null,
    days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
}
