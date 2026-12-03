import type { AcademicYear, AttendanceStatus, Prisma, Teacher } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import type { SafeUser } from '../auth/auth.service';
import { COURSE_LABELS, DEPARTMENT_LABELS, DIVISION_LABELS, YEAR_LABELS } from '../students/students.options';
import {
  ATTENDED_STATUSES,
  COMPLETED_SESSION_STATUSES,
  finishTally,
  isCompleted,
  isLowAttendance,
  type Tally,
} from './attendance.calc';
import { ELIGIBILITY_UNKNOWN_MESSAGE, sessionRosterWhere } from './attendance.eligibility';
import { expireStaleSessions, requireTeacher } from './attendance.live.service';
import { listAttendanceSessions } from './attendance.service';
import type { ListAttendanceSessionsQuery } from './attendance.schemas';

/**
 * Module 8 — Teacher Dashboard & Reports.
 *
 * Scope: a teacher sees only (a) their own attendance sessions and the
 * records in them, and (b) the subjects they actually teach (timetable
 * entries, faculty-subject assignments, or sessions they ran). The teacher is
 * always resolved from the auth cookie (`Teacher.userId`); no teacher id is
 * ever read from the request.
 *
 * Students in scope: anyone with a record in one of the teacher's sessions,
 * plus — only under ATTENDANCE_ROSTER_POLICY=year-wide — the roster of the
 * teacher's sessions (`sessionRosterWhere`). Absences and percentages use the
 * shared policy in attendance.calc.ts; under `strict` they are null.
 */

const EXPORT_ROW_LIMIT = 10_000;
const LOW_PREVIEW_LIMIT = 5;
const RECENT_SESSION_LIMIT = 5;

// ---------------------------------------------------------------------------
// Range + scope helpers
// ---------------------------------------------------------------------------

export interface DateRange {
  from?: string;
  to?: string;
}

/** Inclusive institute-date range on `AttendanceSession.date` (stored at UTC midnight). */
function sessionDateFilter(range: DateRange): Prisma.DateTimeFilter | undefined {
  if (!range.from && !range.to) return undefined;
  return {
    ...(range.from ? { gte: new Date(`${range.from}T00:00:00.000Z`) } : {}),
    ...(range.to ? { lt: new Date(new Date(`${range.to}T00:00:00.000Z`).getTime() + 86_400_000) } : {}),
  };
}

function rangeLabel(range: DateRange): string {
  const fmt = (d: string) =>
    new Date(`${d}T00:00:00.000Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  if (range.from && range.to) return `${fmt(range.from)} – ${fmt(range.to)}`;
  if (range.from) return `From ${fmt(range.from)}`;
  if (range.to) return `Up to ${fmt(range.to)}`;
  return 'All dates';
}

export interface TeacherSubject {
  id: string;
  name: string;
  code: string;
  semester: number;
  course: { name: string; code: string };
  /** Division names from this teacher's timetable entries; "All divisions" for entries without one. */
  divisions: string[];
}

/** The subjects this teacher actually teaches — never inferred from department. */
export async function teacherSubjects(teacher: Teacher): Promise<TeacherSubject[]> {
  const [entries, assignments, sessionSubjects] = await Promise.all([
    prisma.timetable.findMany({
      where: { teacherId: teacher.id },
      select: { subjectId: true, division: { select: { name: true } } },
    }),
    prisma.facultySubjectAssignment.findMany({ where: { teacherId: teacher.id, status: 'ACTIVE' }, select: { subjectId: true } }),
    prisma.attendanceSession.groupBy({ by: ['subjectId'], where: { teacherId: teacher.id } }),
  ]);

  const divisions = new Map<string, Set<string>>();
  for (const entry of entries) {
    const set = divisions.get(entry.subjectId) ?? new Set<string>();
    set.add(entry.division ? `Division ${entry.division.name}` : 'All divisions');
    divisions.set(entry.subjectId, set);
  }
  const ids = new Set([...entries.map((e) => e.subjectId), ...assignments.map((a) => a.subjectId), ...sessionSubjects.map((s) => s.subjectId)]);
  if (ids.size === 0) return [];

  const subjects = await prisma.academicSubject.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, name: true, code: true, semester: true, course: { select: { name: true, code: true } } },
    orderBy: [{ semester: 'asc' }, { name: 'asc' }],
  });
  return subjects.map((s) => ({ ...s, divisions: [...(divisions.get(s.id) ?? [])].sort() }));
}

async function assertSubjectInScope(teacher: Teacher, subjectId: string | undefined): Promise<TeacherSubject[]> {
  const subjects = await teacherSubjects(teacher);
  if (subjectId && !subjects.some((s) => s.id === subjectId)) {
    // Another teacher's subject is indistinguishable from a missing one.
    throw ApiError.notFound('Subject not found in your classes.');
  }
  return subjects;
}

// ---------------------------------------------------------------------------
// Core tally over the teacher's completed sessions
// ---------------------------------------------------------------------------

export interface TeacherAttendanceData {
  subjectIds: string[];
  /** Completed sessions per subject, for "sessions conducted". */
  completedBySubject: Map<string, number>;
  /** studentId → subjectId → attended / excused session ids. */
  marks: Map<string, Map<string, { attended: Set<string>; excused: Set<string> }>>;
  /** year → subjectId → number of completed sessions that expect that year. */
  expected: Map<AcademicYear, Map<string, number>>;
  rosterWheres: Prisma.StudentWhereInput[];
  recordCount: number;
}

async function loadTeacherAttendance(teacher: Teacher, range: DateRange, subjectId?: string): Promise<TeacherAttendanceData> {
  return loadAttendanceData({ teacherId: teacher.id }, range, subjectId);
}

/**
 * Completed sessions in `scope` (a teacher's, or — for the admin dashboard,
 * Module 10 — the whole institution), with per-student marks and the
 * expected-session counts the shared policy needs. One implementation for
 * every role, so the figures can never disagree.
 */
export async function loadAttendanceData(
  scope: Prisma.AttendanceSessionWhereInput,
  range: DateRange,
  subjectId?: string,
): Promise<TeacherAttendanceData> {
  const sessions = await prisma.attendanceSession.findMany({
    where: {
      ...scope,
      status: { in: [...COMPLETED_SESSION_STATUSES] },
      ...(subjectId ? { subjectId } : {}),
      ...(sessionDateFilter(range) ? { date: sessionDateFilter(range) } : {}),
    },
    select: { id: true, subjectId: true, timetable: { select: { divisionId: true, yearOfStudy: true } } },
  });
  const records = sessions.length
    ? await prisma.attendanceRecord.findMany({
        where: { sessionId: { in: sessions.map((s) => s.id) } },
        select: { studentId: true, sessionId: true, status: true },
      })
    : [];

  const subjectOf = new Map(sessions.map((s) => [s.id, s.subjectId]));
  const completedBySubject = new Map<string, number>();
  const expected = new Map<AcademicYear, Map<string, number>>();
  const rosterYears = new Set<AcademicYear>();

  for (const session of sessions) {
    completedBySubject.set(session.subjectId, (completedBySubject.get(session.subjectId) ?? 0) + 1);
    // A session whose roster can't be established counts toward nobody's
    // denominator — exactly as Module 7's expectedSessionsFilter excludes it.
    const roster = sessionRosterWhere(session.timetable);
    if (!roster || !session.timetable) continue;
    const year = session.timetable.yearOfStudy;
    rosterYears.add(year);
    const perSubject = expected.get(year) ?? new Map<string, number>();
    perSubject.set(session.subjectId, (perSubject.get(session.subjectId) ?? 0) + 1);
    expected.set(year, perSubject);
  }

  const marks: TeacherAttendanceData['marks'] = new Map();
  for (const record of records) {
    const subject = subjectOf.get(record.sessionId);
    if (!subject) continue;
    const perStudent = marks.get(record.studentId) ?? new Map();
    const bucket = perStudent.get(subject) ?? { attended: new Set<string>(), excused: new Set<string>() };
    if (ATTENDED_STATUSES.has(record.status)) bucket.attended.add(record.sessionId);
    if (record.status === 'EXCUSED') bucket.excused.add(record.sessionId);
    perStudent.set(subject, bucket);
    marks.set(record.studentId, perStudent);
  }

  const subjectIds = [...completedBySubject.keys()];
  return {
    subjectIds,
    completedBySubject,
    marks,
    expected,
    rosterWheres: [...rosterYears].map((year) => sessionRosterWhere({ yearOfStudy: year, divisionId: null })).filter(
      (w): w is Prisma.StudentWhereInput => w !== null,
    ),
    recordCount: records.length,
  };
}

/**
 * A student's tally over the given subjects, using the shared policy. Whether
 * a denominator exists depends only on the roster policy and the student's
 * year — the same test Module 7 applies — so a teacher's figure for a student
 * always equals what that student sees on their own dashboard.
 */
function tallyFor(data: TeacherAttendanceData, studentId: string, year: AcademicYear, subjectIds: string[]): Tally {
  const rosterKnown = sessionRosterWhere({ yearOfStudy: year, divisionId: null }) !== null;
  let attended = 0;
  let excused = 0;
  let expected = 0;
  for (const subjectId of subjectIds) {
    const bucket = data.marks.get(studentId)?.get(subjectId);
    attended += bucket?.attended.size ?? 0;
    excused += bucket?.excused.size ?? 0;
    expected += data.expected.get(year)?.get(subjectId) ?? 0;
  }
  return finishTally(attended, rosterKnown ? expected : null, excused);
}

const STUDENT_SELECT = {
  id: true,
  prn: true,
  year: true,
  division: true,
  department: true,
  course: true,
  user: { select: { name: true } },
} satisfies Prisma.StudentSelect;

type ScopedStudent = Prisma.StudentGetPayload<{ select: typeof STUDENT_SELECT }>;

/** Students in this teacher's scope for the loaded data: anyone with a mark, plus known rosters. */
function scopedStudentsWhere(data: TeacherAttendanceData, search?: string): Prisma.StudentWhereInput {
  const where: Prisma.StudentWhereInput = { OR: [{ id: { in: [...data.marks.keys()] } }, ...data.rosterWheres] };
  if (!search) return where;
  return {
    AND: [
      where,
      { OR: [{ user: { name: { contains: search, mode: 'insensitive' } } }, { prn: { contains: search, mode: 'insensitive' } }] },
    ],
  };
}

function studentFacts(student: ScopedStudent) {
  return {
    id: student.id,
    name: student.user.name,
    prn: student.prn,
    department: DEPARTMENT_LABELS[student.department],
    course: COURSE_LABELS[student.course],
    year: YEAR_LABELS[student.year],
    division: DIVISION_LABELS[student.division],
  };
}

function policyInfo() {
  return {
    rosterPolicy: env.attendanceRosterPolicy,
    goodThreshold: env.attendanceGoodThreshold,
    warningThreshold: env.attendanceWarningThreshold,
    minSessionsForStatus: env.attendanceMinSessionsForStatus,
  };
}

// ---------------------------------------------------------------------------
// Options + dashboard
// ---------------------------------------------------------------------------

export async function getTeacherOptions(user: SafeUser) {
  const teacher = await requireTeacher(user);
  const [subjects, academicYear] = await Promise.all([
    teacherSubjects(teacher),
    prisma.academicSession.findFirst({ where: { status: 'ACTIVE' }, select: { label: true, startDate: true, endDate: true } }),
  ]);
  return {
    subjects,
    academicYear: academicYear
      ? {
          label: academicYear.label,
          startDate: academicYear.startDate?.toISOString().slice(0, 10) ?? null,
          endDate: academicYear.endDate?.toISOString().slice(0, 10) ?? null,
        }
      : null,
    // No semester calendar exists anywhere in the schema, so none is offered.
    semesterDatesAvailable: false,
    policy: policyInfo(),
  };
}

export async function getTeacherDashboard(user: SafeUser, range: DateRange) {
  const teacher = await requireTeacher(user);
  await expireStaleSessions({ teacherId: teacher.id });
  const dateFilter = sessionDateFilter(range);

  const [profile, subjects, academicYear, weeklyClasses, activeSessions, sessionsInRange, recordsInRange, recent, data] =
    await Promise.all([
      prisma.teacher.findUniqueOrThrow({
        where: { id: teacher.id },
        select: { designation: true, department: { select: { name: true } }, user: { select: { name: true } } },
      }),
      teacherSubjects(teacher),
      prisma.academicSession.findFirst({ where: { status: 'ACTIVE' }, select: { label: true } }),
      prisma.timetable.count({ where: { teacherId: teacher.id, status: 'ACTIVE' } }),
      prisma.attendanceSession.count({ where: { teacherId: teacher.id, status: 'OPEN' } }),
      prisma.attendanceSession.groupBy({
        by: ['subjectId', 'status'],
        where: { teacherId: teacher.id, ...(dateFilter ? { date: dateFilter } : {}) },
        _count: { _all: true },
      }),
      prisma.attendanceRecord.count({ where: { session: { teacherId: teacher.id, ...(dateFilter ? { date: dateFilter } : {}) } } }),
      listAttendanceSessions({ teacherId: teacher.id, ...range, sort: 'newest', page: 1, pageSize: RECENT_SESSION_LIMIT }),
      loadTeacherAttendance(teacher, range),
    ]);

  const conducted = new Map<string, number>();
  let completedSessions = 0;
  for (const row of sessionsInRange) {
    conducted.set(row.subjectId, (conducted.get(row.subjectId) ?? 0) + row._count._all);
    if (isCompleted(row.status)) completedSessions += row._count._all;
  }

  // Per-subject attendance rate = attended marks ÷ (completed sessions × roster), when rosters are known.
  const rosterSizes = new Map<AcademicYear, number>();
  for (const year of data.expected.keys()) {
    const where = sessionRosterWhere({ yearOfStudy: year, divisionId: null });
    if (where) rosterSizes.set(year, await prisma.student.count({ where }));
  }
  const subjectRows = subjects.map((subject) => {
    let attended = 0;
    for (const perStudent of data.marks.values()) attended += perStudent.get(subject.id)?.attended.size ?? 0;
    const completed = data.completedBySubject.get(subject.id) ?? 0;
    let expectedMarks: number | null = null;
    if (completed > 0 && env.attendanceRosterPolicy === 'year-wide') {
      expectedMarks = 0;
      for (const [year, perSubject] of data.expected) expectedMarks += (perSubject.get(subject.id) ?? 0) * (rosterSizes.get(year) ?? 0);
    }
    return {
      subject,
      sessionsConducted: conducted.get(subject.id) ?? 0,
      completedSessions: completed,
      attendanceMarks: attended,
      expectedMarks,
      percentage: expectedMarks ? Math.round((attended / expectedMarks) * 10000) / 100 : null,
    };
  });

  const studentsTracked =
    data.rosterWheres.length > 0
      ? await prisma.student.count({ where: scopedStudentsWhere(data) })
      : data.marks.size;

  const low = data.rosterWheres.length > 0 ? await buildLowAttendanceRows(data, subjects) : null;

  return {
    teacher: {
      name: profile.user.name,
      designation: profile.designation,
      department: profile.department.name,
      academicYear: academicYear?.label ?? null,
    },
    range,
    policy: policyInfo(),
    summary: {
      assignedSubjects: subjects.length,
      weeklyScheduledClasses: weeklyClasses,
      completedSessions,
      attendanceRecords: recordsInRange,
      activeSessions,
      studentsTracked,
      /** "roster" = students expected under year-wide; "marked" = students with at least one record. */
      studentsTrackedBasis: data.rosterWheres.length > 0 ? 'roster' : 'marked',
    },
    subjects: subjectRows,
    lowAttendance: low
      ? { available: true as const, total: low.length, preview: low.slice(0, LOW_PREVIEW_LIMIT) }
      : { available: false as const, reason: ELIGIBILITY_UNKNOWN_MESSAGE },
    recentSessions: recent.sessions,
  };
}

// ---------------------------------------------------------------------------
// Low attendance (per student × subject)
// ---------------------------------------------------------------------------

export async function buildLowAttendanceRows(
  data: TeacherAttendanceData,
  subjects: Array<Pick<TeacherSubject, 'id' | 'name' | 'code'>>,
  subjectId?: string,
) {
  const students = await prisma.student.findMany({ where: scopedStudentsWhere(data), select: STUDENT_SELECT });
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const rows: Array<{ student: ReturnType<typeof studentFacts>; subject: { id: string; name: string; code: string }; tally: Tally }> = [];
  for (const student of students) {
    for (const id of subjectId ? [subjectId] : data.subjectIds) {
      const tally = tallyFor(data, student.id, student.year, [id]);
      const subject = subjectById.get(id);
      if (subject && isLowAttendance(tally)) {
        rows.push({ student: studentFacts(student), subject: { id, name: subject.name, code: subject.code }, tally });
      }
    }
  }
  return rows.sort((a, b) => (a.tally.percentage ?? 0) - (b.tally.percentage ?? 0) || a.student.name.localeCompare(b.student.name));
}

// ---------------------------------------------------------------------------
// Reports — one engine for preview, Excel and PDF
// ---------------------------------------------------------------------------

export const REPORT_TYPES = ['subject', 'students', 'session', 'range', 'low', 'summary'] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export interface ReportParams extends DateRange {
  type: ReportType;
  subjectId?: string;
  sessionId?: string;
  status?: AttendanceStatus;
  search?: string;
}

export type CellValue = string | number | null;

export interface ReportColumn {
  key: string;
  header: string;
  /** Relative width hint for PDF/Excel. */
  width: number;
  align?: 'left' | 'right';
}

export interface ReportTable {
  type: ReportType;
  title: string;
  facultyName: string;
  /** "Label: value" lines describing the filters this report reflects. */
  filters: Array<[string, string]>;
  summary: Array<[string, string]>;
  notes: string[];
  columns: ReportColumn[];
  rows: Array<Record<string, CellValue>>;
  generatedAt: string;
  truncated: boolean;
}

const pct = (value: number | null) => (value === null ? 'Not available' : `${value}%`);
const count = (value: number | null) => (value === null ? 'Not available' : value);
const STANDING_LABEL = { GOOD: 'Good Standing', ATTENTION: 'Needs Attention', LOW: 'Low Attendance' } as const;
const standingLabel = (t: Tally) => (t.standing ? STANDING_LABEL[t.standing] : t.eligible === null ? 'Not available' : 'Not enough data');

function istStamp(date = new Date()): string {
  return date.toLocaleString('en-IN', { timeZone: env.attendanceTimeZone, dateStyle: 'medium', timeStyle: 'short' });
}
function istDate(iso: Date): string {
  return iso.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
function istTime(iso: Date): string {
  return iso.toLocaleTimeString('en-IN', { timeZone: env.attendanceTimeZone, hour: '2-digit', minute: '2-digit' });
}

function truncate<T>(rows: T[]): { rows: T[]; truncated: boolean } {
  return rows.length > EXPORT_ROW_LIMIT ? { rows: rows.slice(0, EXPORT_ROW_LIMIT), truncated: true } : { rows, truncated: false };
}

const POLICY_NOTE_STRICT =
  'Absences and percentages are shown as "Not available": class rosters (student divisions) are not linked in the system, so the number of students expected at each class cannot be established.';
const POLICY_NOTE_YEAR_WIDE =
  'Roster policy "year-wide": a class with no division is counted as expected for every active student of that year. Only completed (closed or expired) sessions count; classes in progress are excluded.';
const thresholdNote = () =>
  `Bands: ≥${env.attendanceGoodThreshold}% good, ${env.attendanceWarningThreshold}–${env.attendanceGoodThreshold}% needs attention, below ${env.attendanceWarningThreshold}% low, from ${env.attendanceMinSessionsForStatus} completed classes. Dashboard guidance thresholds — not official RCPIT rules.`;

export async function buildReport(user: SafeUser, params: ReportParams): Promise<ReportTable> {
  const teacher = await requireTeacher(user);
  const subjects = await assertSubjectInScope(teacher, params.subjectId);
  const profile = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { name: true } });
  const subject = params.subjectId ? subjects.find((s) => s.id === params.subjectId) : undefined;
  const range: DateRange = { from: params.from, to: params.to };

  const base = {
    type: params.type,
    facultyName: profile.name,
    generatedAt: istStamp(),
    notes: [env.attendanceRosterPolicy === 'year-wide' ? POLICY_NOTE_YEAR_WIDE : POLICY_NOTE_STRICT],
  };
  const subjectFilter: Array<[string, string]> = subject
    ? [['Subject', `${subject.name} (${subject.code})`], ['Division', subject.divisions.join(', ') || 'Not assigned']]
    : [['Subject', 'All your subjects']];

  switch (params.type) {
    case 'subject':
    case 'students': {
      if (params.type === 'subject' && !subject) throw ApiError.badRequest('Please choose a subject for this report.', { subjectId: 'Please choose a subject.' });
      const data = await loadTeacherAttendance(teacher, range, params.subjectId);
      const students = await prisma.student.findMany({
        where: scopedStudentsWhere(data, params.search),
        select: STUDENT_SELECT,
        orderBy: [{ user: { name: 'asc' } }],
        take: EXPORT_ROW_LIMIT + 1,
      });
      const rows = students.map((student) => {
        const tally = tallyFor(data, student.id, student.year, params.subjectId ? [params.subjectId] : data.subjectIds);
        const facts = studentFacts(student);
        return {
          studentId: facts.id,
          name: facts.name,
          prn: facts.prn,
          course: `${facts.course} · ${facts.year}`,
          division: `${facts.department} · ${facts.division}`,
          eligible: count(tally.eligible),
          present: tally.attended,
          absent: count(tally.absent),
          percentage: pct(tally.percentage),
          status: standingLabel(tally),
        };
      });
      const completed = [...data.completedBySubject.values()].reduce((a, b) => a + b, 0);
      const cut = truncate(rows);
      return {
        ...base,
        title: params.type === 'subject' ? 'Subject Attendance Report' : 'Student Attendance Report',
        filters: [...subjectFilter, ['Date range', rangeLabel(range)], ...(params.search ? [['Search', params.search] as [string, string]] : [])],
        summary: [
          ['Completed sessions', String(completed)],
          ['Students in report', String(rows.length)],
          ['Attendance marks (present)', String(rows.reduce((a, r) => a + r.present, 0))],
        ],
        notes: [...base.notes, thresholdNote()],
        columns: [
          { key: 'name', header: 'Student', width: 3 },
          { key: 'prn', header: 'PRN', width: 1.4 },
          { key: 'course', header: 'Course', width: 1.6 },
          { key: 'division', header: 'Branch / Division', width: 2.6 },
          { key: 'eligible', header: 'Eligible sessions', width: 1.2, align: 'right' },
          { key: 'present', header: 'Present', width: 1, align: 'right' },
          { key: 'absent', header: 'Absent', width: 1, align: 'right' },
          { key: 'percentage', header: 'Attendance', width: 1.2, align: 'right' },
          { key: 'status', header: 'Status', width: 1.5 },
        ],
        rows: cut.rows,
        truncated: cut.truncated,
      };
    }

    case 'session': {
      if (!params.sessionId) throw ApiError.badRequest('Please choose a session for this report.', { sessionId: 'Please choose a session.' });
      const session = await prisma.attendanceSession.findUnique({
        where: { id: params.sessionId },
        select: {
          id: true,
          teacherId: true,
          status: true,
          date: true,
          startTime: true,
          endTime: true,
          startedAt: true,
          subject: { select: { name: true, code: true } },
          division: { select: { name: true } },
          timetable: { select: { classroom: true } },
          records: {
            where: params.status ? { status: params.status } : undefined,
            orderBy: { markedAt: 'asc' },
            select: { status: true, markedAt: true, method: true, student: { select: STUDENT_SELECT } },
          },
        },
      });
      if (!session || session.teacherId !== teacher.id) throw ApiError.notFound('Attendance session not found.');
      const rows = session.records.map((r) => {
        const facts = studentFacts(r.student);
        return {
          studentId: facts.id,
          name: facts.name,
          prn: facts.prn,
          division: `${facts.department} · ${facts.division}`,
          time: istTime(r.markedAt),
          method: r.method ?? '—',
          status: r.status.charAt(0) + r.status.slice(1).toLowerCase(),
        };
      });
      return {
        ...base,
        title: 'Session Attendance Report',
        filters: [
          ['Subject', `${session.subject.name} (${session.subject.code})`],
          ['Division', session.division?.name ?? 'All divisions'],
          ['Classroom', session.timetable?.classroom ?? 'Not assigned'],
          ['Date', istDate(session.date)],
          ['Class time', `${session.startTime}–${session.endTime}`],
          ['Session status', session.status === 'OPEN' ? 'Active (in progress)' : session.status.charAt(0) + session.status.slice(1).toLowerCase()],
          ...(params.status ? [['Attendance status', params.status] as [string, string]] : []),
        ],
        summary: [['Students recorded', String(rows.length)]],
        columns: [
          { key: 'name', header: 'Student', width: 3 },
          { key: 'prn', header: 'PRN', width: 1.4 },
          { key: 'division', header: 'Branch / Division', width: 2.8 },
          { key: 'time', header: 'Marked at', width: 1.2 },
          { key: 'method', header: 'Method', width: 0.9 },
          { key: 'status', header: 'Status', width: 1 },
        ],
        rows,
        truncated: false,
      };
    }

    case 'range': {
      const dateFilter = sessionDateFilter(range);
      const where: Prisma.AttendanceRecordWhereInput = {
        session: { teacherId: teacher.id, ...(params.subjectId ? { subjectId: params.subjectId } : {}), ...(dateFilter ? { date: dateFilter } : {}) },
        ...(params.status ? { status: params.status } : {}),
        ...(params.search
          ? { OR: [{ student: { user: { name: { contains: params.search, mode: 'insensitive' } } } }, { student: { prn: { contains: params.search, mode: 'insensitive' } } }] }
          : {}),
      };
      const records = await prisma.attendanceRecord.findMany({
        where,
        orderBy: [{ session: { date: 'desc' } }, { markedAt: 'desc' }],
        take: EXPORT_ROW_LIMIT + 1,
        select: {
          status: true,
          markedAt: true,
          student: { select: STUDENT_SELECT },
          session: { select: { date: true, startTime: true, endTime: true, status: true, subject: { select: { name: true, code: true } } } },
        },
      });
      const rows = records.map((r) => {
        const facts = studentFacts(r.student);
        return {
          studentId: facts.id,
          date: istDate(r.session.date),
          subject: `${r.session.subject.name} (${r.session.subject.code})`,
          name: facts.name,
          prn: facts.prn,
          classTime: `${r.session.startTime}–${r.session.endTime}`,
          time: istTime(r.markedAt),
          status: r.status.charAt(0) + r.status.slice(1).toLowerCase() + (r.session.status === 'OPEN' ? ' (in progress)' : ''),
        };
      });
      const cut = truncate(rows);
      return {
        ...base,
        title: 'Date-Range Attendance Report',
        filters: [...subjectFilter, ['Date range', rangeLabel(range)], ...(params.status ? [['Attendance status', params.status] as [string, string]] : [])],
        summary: [['Attendance records', String(rows.length)]],
        columns: [
          { key: 'date', header: 'Date', width: 1.2 },
          { key: 'subject', header: 'Subject', width: 2.6 },
          { key: 'name', header: 'Student', width: 2.6 },
          { key: 'prn', header: 'PRN', width: 1.3 },
          { key: 'classTime', header: 'Class time', width: 1.2 },
          { key: 'time', header: 'Marked at', width: 1 },
          { key: 'status', header: 'Status', width: 1.2 },
        ],
        rows: cut.rows,
        truncated: cut.truncated,
      };
    }

    case 'low': {
      const data = await loadTeacherAttendance(teacher, range, params.subjectId);
      const available = data.rosterWheres.length > 0;
      const lowRows = available ? await buildLowAttendanceRows(data, subjects, params.subjectId) : [];
      const filtered = params.search
        ? lowRows.filter((r) => `${r.student.name} ${r.student.prn}`.toLowerCase().includes(params.search?.toLowerCase() ?? ''))
        : lowRows;
      const cut = truncate(
        filtered.map((r) => ({
          studentId: r.student.id,
          name: r.student.name,
          prn: r.student.prn,
          division: `${r.student.department} · ${r.student.division}`,
          subject: `${r.subject.name} (${r.subject.code})`,
          present: r.tally.attended,
          eligible: count(r.tally.eligible),
          percentage: pct(r.tally.percentage),
          status: standingLabel(r.tally),
        })),
      );
      return {
        ...base,
        title: 'Low-Attendance Report',
        filters: [...subjectFilter, ['Date range', rangeLabel(range)], ['Threshold', `Below ${env.attendanceGoodThreshold}% (configured)`]],
        summary: [['Students below threshold', available ? String(filtered.length) : 'Not available']],
        notes: [
          ...base.notes,
          thresholdNote(),
          ...(available ? [] : ['Attendance percentages cannot be calculated because eligible session information is incomplete.']),
        ],
        columns: [
          { key: 'name', header: 'Student', width: 2.6 },
          { key: 'prn', header: 'PRN', width: 1.3 },
          { key: 'division', header: 'Branch / Division', width: 2.4 },
          { key: 'subject', header: 'Subject', width: 2.6 },
          { key: 'present', header: 'Present', width: 0.9, align: 'right' },
          { key: 'eligible', header: 'Eligible sessions', width: 1.1, align: 'right' },
          { key: 'percentage', header: 'Attendance', width: 1.1, align: 'right' },
          { key: 'status', header: 'Status', width: 1.4 },
        ],
        rows: cut.rows,
        truncated: cut.truncated,
      };
    }

    case 'summary': {
      const dashboard = await getTeacherDashboard(user, range);
      const rows = dashboard.subjects
        .filter((row) => !params.subjectId || row.subject.id === params.subjectId)
        .map((row) => ({
          subject: `${row.subject.name} (${row.subject.code})`,
          course: `${row.subject.course.name} · Sem ${row.subject.semester}`,
          division: row.subject.divisions.join(', ') || 'Not assigned',
          conducted: row.sessionsConducted,
          completed: row.completedSessions,
          present: row.attendanceMarks,
          expected: count(row.expectedMarks),
          absent: row.expectedMarks === null ? 'Not available' : Math.max(0, row.expectedMarks - row.attendanceMarks),
          percentage: pct(row.percentage),
        }));
      return {
        ...base,
        title: 'Subject Summary Report',
        filters: [...subjectFilter, ['Date range', rangeLabel(range)]],
        summary: [
          ['Subjects', String(rows.length)],
          ['Completed sessions', String(dashboard.summary.completedSessions)],
          ['Attendance records', String(dashboard.summary.attendanceRecords)],
        ],
        columns: [
          { key: 'subject', header: 'Subject', width: 3 },
          { key: 'course', header: 'Course', width: 2.6 },
          { key: 'division', header: 'Division', width: 1.4 },
          { key: 'conducted', header: 'Sessions', width: 0.9, align: 'right' },
          { key: 'completed', header: 'Completed', width: 1, align: 'right' },
          { key: 'present', header: 'Present marks', width: 1.1, align: 'right' },
          { key: 'expected', header: 'Expected marks', width: 1.2, align: 'right' },
          { key: 'absent', header: 'Absent marks', width: 1.1, align: 'right' },
          { key: 'percentage', header: 'Attendance', width: 1.1, align: 'right' },
        ],
        rows,
        truncated: false,
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Session history + student details
// ---------------------------------------------------------------------------

export async function getTeacherSessionHistory(user: SafeUser, query: ListAttendanceSessionsQuery) {
  const teacher = await requireTeacher(user);
  if (query.subjectId) await assertSubjectInScope(teacher, query.subjectId);
  // The existing Module 5/6 list, with the teacher forced from the cookie.
  const result = await listAttendanceSessions({ ...query, teacherId: teacher.id, search: query.search });

  // Eligible count per session, only when the roster is known.
  const shapes = await prisma.attendanceSession.findMany({
    where: { id: { in: result.sessions.map((s) => s.id) } },
    select: { id: true, timetable: { select: { divisionId: true, yearOfStudy: true } } },
  });
  const rosterCounts = new Map<string, number | null>();
  const eligibleById = new Map<string, number | null>();
  for (const shape of shapes) {
    const roster = sessionRosterWhere(shape.timetable);
    const key = roster ? JSON.stringify(roster) : 'none';
    if (!rosterCounts.has(key)) rosterCounts.set(key, roster ? await prisma.student.count({ where: roster }) : null);
    eligibleById.set(shape.id, rosterCounts.get(key) ?? null);
  }
  return { ...result, sessions: result.sessions.map((s) => ({ ...s, eligibleCount: eligibleById.get(s.id) ?? null })) };
}

export async function getTeacherStudentDetail(user: SafeUser, studentId: string, range: DateRange) {
  const teacher = await requireTeacher(user);
  const student = await prisma.student.findUnique({ where: { id: studentId }, select: STUDENT_SELECT });
  if (!student) throw ApiError.notFound('Student not found in your classes.');

  // Authorization: a record in one of this teacher's sessions, or (year-wide)
  // membership of the roster of one of this teacher's sessions. The id in the
  // URL is never proof of access on its own.
  const hasRecord = await prisma.attendanceRecord.findFirst({ where: { studentId, session: { teacherId: teacher.id } }, select: { id: true } });
  let inRoster = false;
  if (!hasRecord) {
    const years = await prisma.attendanceSession.findMany({
      where: { teacherId: teacher.id, timetable: { divisionId: null } },
      distinct: ['timetableId'],
      select: { timetable: { select: { divisionId: true, yearOfStudy: true } } },
    });
    for (const { timetable } of years) {
      const roster = sessionRosterWhere(timetable);
      if (roster && (await prisma.student.count({ where: { AND: [{ id: studentId }, roster] } })) > 0) {
        inRoster = true;
        break;
      }
    }
  }
  if (!hasRecord && !inRoster) throw ApiError.notFound('Student not found in your classes.');

  const subjects = await teacherSubjects(teacher);
  const data = await loadTeacherAttendance(teacher, range);
  const dateFilter = sessionDateFilter(range);

  const [records, expectedSessions] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: { studentId, session: { teacherId: teacher.id, ...(dateFilter ? { date: dateFilter } : {}) } },
      orderBy: { markedAt: 'desc' },
      select: {
        id: true,
        status: true,
        markedAt: true,
        session: { select: { id: true, status: true, date: true, startTime: true, endTime: true, subject: { select: { id: true, name: true, code: true } } } },
      },
    }),
    // Missed classes only exist when the roster is known.
    sessionRosterWhere({ yearOfStudy: student.year, divisionId: null })
      ? prisma.attendanceSession.findMany({
          where: {
            teacherId: teacher.id,
            status: { in: [...COMPLETED_SESSION_STATUSES] },
            timetable: { divisionId: null, yearOfStudy: student.year },
            ...(dateFilter ? { date: dateFilter } : {}),
          },
          orderBy: { date: 'desc' },
          select: { id: true, status: true, date: true, startTime: true, endTime: true, subject: { select: { id: true, name: true, code: true } } },
        })
      : Promise.resolve(null),
  ]);

  const recorded = new Set(records.map((r) => r.session.id));
  const subjectRows = subjects
    .filter((s) => data.completedBySubject.has(s.id) || records.some((r) => r.session.subject.id === s.id))
    .map((s) => ({ subject: { id: s.id, name: s.name, code: s.code }, ...tallyFor(data, student.id, student.year, [s.id]) }));

  return {
    student: studentFacts(student),
    range,
    policy: policyInfo(),
    subjects: subjectRows,
    records: records.map((r) => ({
      id: r.id,
      status: r.status,
      markedAt: r.markedAt.toISOString(),
      sessionId: r.session.id,
      sessionStatus: r.session.status,
      date: r.session.date.toISOString(),
      classStartTime: r.session.startTime,
      classEndTime: r.session.endTime,
      subject: r.session.subject,
    })),
    missed: expectedSessions
      ? expectedSessions
          .filter((s) => !recorded.has(s.id))
          .map((s) => ({ sessionId: s.id, sessionStatus: s.status, date: s.date.toISOString(), classStartTime: s.startTime, classEndTime: s.endTime, subject: s.subject }))
      : null,
  };
}
