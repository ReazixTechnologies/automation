import type { AcademicYear, AttendanceStatus, Prisma } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { ATTENDED_STATUSES, COMPLETED_SESSION_STATUSES } from '../attendance/attendance.calc';
import { sessionRosterWhere } from '../attendance/attendance.eligibility';
import { expireStaleSessions, instituteDayBounds, instituteToday } from '../attendance/attendance.live.service';
import { buildLowAttendanceRows, loadAttendanceData } from '../attendance/attendance.teacher.service';

export interface DashboardStats {
  totalStudents: number;
  activeStudents: number;
  totalFaculty: number;
  activeFaculty: number;
  totalDepartments: number;
  totalSubjects: number;
  totalCourses: number;
  activeAcademicYear: { id: string; label: string } | null;
  totalTimetableEntries: number;
  activeTimetableEntries: number;
  totalAttendanceSessions: number;
  todayAttendanceRecords: number;
  totalUsers: number;
  activeUsers: number;
}

/** Every number here is a real COUNT query — nothing hardcoded (spec §"Dashboard Data"). */
export async function getDashboardStats(): Promise<DashboardStats> {
  // Module 10: "today" is the institute's calendar day (ATTENDANCE_TIME_ZONE),
  // not the UTC day — between 00:00 and 05:30 IST those differ.
  const { start: todayStart, end: todayEnd } = instituteDayBounds();

  const [
    totalStudents,
    activeStudents,
    totalFaculty,
    activeFaculty,
    totalDepartments,
    totalSubjects,
    totalCourses,
    activeAcademicYear,
    totalTimetableEntries,
    activeTimetableEntries,
    totalAttendanceSessions,
    todayAttendanceRecords,
    totalUsers,
    activeUsers,
  ] = await Promise.all([
    prisma.student.count(),
    prisma.student.count({ where: { enrollmentStatus: 'ACTIVE' } }),
    prisma.teacher.count(),
    prisma.teacher.count({ where: { status: 'ACTIVE' } }),
    prisma.academicDepartment.count({ where: { status: 'ACTIVE' } }),
    prisma.academicSubject.count({ where: { status: 'ACTIVE' } }),
    prisma.academicCourse.count({ where: { status: 'ACTIVE' } }),
    prisma.academicSession.findFirst({ where: { status: 'ACTIVE' }, select: { id: true, label: true } }),
    prisma.timetable.count(),
    prisma.timetable.count({ where: { status: 'ACTIVE' } }),
    prisma.attendanceSession.count(),
    prisma.attendanceRecord.count({ where: { markedAt: { gte: todayStart, lt: todayEnd } } }),
    prisma.user.count(),
    prisma.user.count({ where: { isActive: true } }),
  ]);

  return {
    totalStudents,
    activeStudents,
    totalFaculty,
    activeFaculty,
    totalDepartments,
    totalSubjects,
    totalCourses,
    activeAcademicYear,
    totalTimetableEntries,
    activeTimetableEntries,
    totalAttendanceSessions,
    todayAttendanceRecords,
    totalUsers,
    activeUsers,
  };
}

// ---------------------------------------------------------------------------
// Module 10 — filtered overview
// ---------------------------------------------------------------------------

export interface OverviewFilters {
  from: string;
  to: string;
  subjectId?: string;
}

const ALL_STATUSES: AttendanceStatus[] = ['PRESENT', 'LATE', 'EXCUSED', 'ABSENT'];
const LOW_PREVIEW_LIMIT = 8;

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const pct = (attended: number, eligible: number | null) =>
  eligible && eligible > 0 ? Math.round((attended / eligible) * 10000) / 100 : null;

/**
 * Attendance totals over completed sessions matching `where`.
 *
 *   attendedMarks — PRESENT/LATE records in those sessions (exact, always).
 *   eligibleMarks — Σ roster size − excused, over the sessions whose roster
 *                   is known (ATTENDANCE_ROSTER_POLICY=year-wide); null when
 *                   no session has a known roster. The percentage uses the
 *                   attended marks *of those same sessions* as numerator.
 *
 * Active sessions are never included, and a missing record is never counted
 * as an absence unless the roster says the student was expected.
 */
async function aggregate(where: Prisma.AttendanceSessionWhereInput) {
  const sessions = await prisma.attendanceSession.findMany({
    where: { ...where, status: { in: [...COMPLETED_SESSION_STATUSES] } },
    select: { id: true, date: true, subjectId: true, timetable: { select: { divisionId: true, yearOfStudy: true } } },
  });
  const counts = sessions.length
    ? await prisma.attendanceRecord.groupBy({
        by: ['sessionId', 'status'],
        where: { sessionId: { in: sessions.map((s) => s.id) } },
        _count: { _all: true },
      })
    : [];

  const rosterSize = new Map<AcademicYear, number>();
  for (const s of sessions) {
    const roster = sessionRosterWhere(s.timetable);
    if (roster && s.timetable && !rosterSize.has(s.timetable.yearOfStudy)) {
      rosterSize.set(s.timetable.yearOfStudy, await prisma.student.count({ where: roster }));
    }
  }

  const bySession = new Map<string, Record<AttendanceStatus, number>>();
  for (const row of counts) {
    const entry = bySession.get(row.sessionId) ?? { PRESENT: 0, LATE: 0, EXCUSED: 0, ABSENT: 0 };
    entry[row.status] += row._count._all;
    bySession.set(row.sessionId, entry);
  }

  type Bucket = { completedSessions: number; attendedMarks: number; knownAttended: number; eligibleMarks: number; known: boolean };
  const empty = (): Bucket => ({ completedSessions: 0, attendedMarks: 0, knownAttended: 0, eligibleMarks: 0, known: false });
  const total = empty();
  const byDay = new Map<string, Bucket>();
  const bySubject = new Map<string, Bucket>();
  const statusCounts: Record<AttendanceStatus, number> = { PRESENT: 0, LATE: 0, EXCUSED: 0, ABSENT: 0 };

  for (const s of sessions) {
    const c = bySession.get(s.id) ?? { PRESENT: 0, LATE: 0, EXCUSED: 0, ABSENT: 0 };
    for (const status of ALL_STATUSES) statusCounts[status] += c[status];
    const attended = [...ATTENDED_STATUSES].reduce((sum, st) => sum + c[st], 0);
    const size = s.timetable && sessionRosterWhere(s.timetable) ? rosterSize.get(s.timetable.yearOfStudy) : undefined;
    const day = s.date.toISOString().slice(0, 10);
    for (const bucket of [total, byDay.get(day) ?? byDay.set(day, empty()).get(day)!, bySubject.get(s.subjectId) ?? bySubject.set(s.subjectId, empty()).get(s.subjectId)!]) {
      bucket.completedSessions += 1;
      bucket.attendedMarks += attended;
      if (size !== undefined) {
        bucket.known = true;
        bucket.knownAttended += attended;
        bucket.eligibleMarks += Math.max(0, size - c.EXCUSED);
      }
    }
  }

  const finish = (b: Bucket) => ({
    completedSessions: b.completedSessions,
    attendedMarks: b.attendedMarks,
    eligibleMarks: b.known ? b.eligibleMarks : null,
    percentage: b.known ? pct(b.knownAttended, b.eligibleMarks) : null,
  });
  return { total: finish(total), byDay, bySubject, finish, statusCounts, recordCount: counts.reduce((a, r) => a + r._count._all, 0) };
}

export async function getDashboardOverview(filters: OverviewFilters) {
  // Bring statuses up to date first (the same lazy expiry every other read uses).
  await expireStaleSessions();
  const today = instituteToday().date.toISOString().slice(0, 10);
  const dateFilter = { gte: new Date(`${filters.from}T00:00:00Z`), lt: new Date(`${addDays(filters.to, 1)}T00:00:00Z`) };
  const subjectWhere = filters.subjectId ? { subjectId: filters.subjectId } : {};

  const [
    students,
    activeStudents,
    faculty,
    activeFaculty,
    facultyWithSignIn,
    subjects,
    activeSubjects,
    departments,
    courses,
    academicYears,
    activeYear,
    divisions,
    activeDivisions,
    activeTimetable,
    activeSessions,
    subject,
    todayAgg,
    periodAgg,
  ] = await Promise.all([
    prisma.student.count(),
    prisma.student.count({ where: { enrollmentStatus: 'ACTIVE' } }),
    prisma.teacher.count(),
    prisma.teacher.count({ where: { status: 'ACTIVE' } }),
    prisma.teacher.count({ where: { status: 'ACTIVE', user: { isActive: true } } }),
    prisma.academicSubject.count(),
    prisma.academicSubject.count({ where: { status: 'ACTIVE' } }),
    prisma.academicDepartment.count({ where: { status: 'ACTIVE' } }),
    prisma.academicCourse.count({ where: { status: 'ACTIVE' } }),
    prisma.academicSession.count(),
    prisma.academicSession.findFirst({ where: { status: 'ACTIVE' }, select: { label: true } }),
    prisma.academicDivision.count(),
    prisma.academicDivision.count({ where: { status: 'ACTIVE' } }),
    prisma.timetable.count({ where: { status: 'ACTIVE' } }),
    prisma.attendanceSession.count({ where: { status: 'OPEN' } }),
    filters.subjectId ? prisma.academicSubject.findUnique({ where: { id: filters.subjectId }, select: { id: true, name: true, code: true } }) : null,
    aggregate({ date: new Date(`${today}T00:00:00Z`), ...subjectWhere }),
    aggregate({ date: dateFilter, ...subjectWhere }),
  ]);

  // Every day of the range, so "no completed session" is visibly different from 0%.
  const daily: Array<{ date: string; completedSessions: number; attendedMarks: number; eligibleMarks: number | null; percentage: number | null }> = [];
  for (let day = filters.from; day <= filters.to; day = addDays(day, 1)) {
    const bucket = periodAgg.byDay.get(day);
    daily.push(bucket ? { date: day, ...periodAgg.finish(bucket) } : { date: day, completedSessions: 0, attendedMarks: 0, eligibleMarks: null, percentage: null });
  }

  const subjectIds = [...periodAgg.bySubject.keys()];
  const subjectRows = subjectIds.length
    ? await prisma.academicSubject.findMany({ where: { id: { in: subjectIds } }, select: { id: true, name: true, code: true, semester: true } })
    : [];
  const subjectSummary = subjectRows
    .map((s) => ({ subject: s, ...periodAgg.finish(periodAgg.bySubject.get(s.id)!) }))
    .sort((a, b) => b.completedSessions - a.completedSessions || a.subject.name.localeCompare(b.subject.name));

  // Low attendance over the same period and subject, via the shared Module 8 logic.
  let lowAttendance:
    | { available: true; total: number; preview: Awaited<ReturnType<typeof buildLowAttendanceRows>> }
    | { available: false; reason: string };
  if (env.attendanceRosterPolicy !== 'year-wide') {
    lowAttendance = {
      available: false,
      reason:
        'Low-attendance analysis is not available: it needs to know which students each class expects, and students are not linked to divisions yet.',
    };
  } else {
    const data = await loadAttendanceData({}, { from: filters.from, to: filters.to }, filters.subjectId);
    if (data.rosterWheres.length === 0) {
      lowAttendance = { available: false, reason: 'Low-attendance analysis will appear when sufficient completed attendance records are available.' };
    } else {
      const rows = await buildLowAttendanceRows(data, subjectRows);
      lowAttendance = { available: true, total: rows.length, preview: rows.slice(0, LOW_PREVIEW_LIMIT) };
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    timeZone: env.attendanceTimeZone,
    filters: { ...filters, subject: subject ?? null },
    policy: {
      rosterPolicy: env.attendanceRosterPolicy,
      goodThreshold: env.attendanceGoodThreshold,
      warningThreshold: env.attendanceWarningThreshold,
      minSessionsForStatus: env.attendanceMinSessionsForStatus,
    },
    inventory: {
      students: { total: students, active: activeStudents },
      faculty: { total: faculty, active: activeFaculty, withSignIn: facultyWithSignIn },
      subjects: { total: subjects, active: activeSubjects },
      departments,
      courses,
      academicYears: { total: academicYears, active: activeYear?.label ?? null },
      divisions: { total: divisions, active: activeDivisions },
      activeTimetableEntries: activeTimetable,
    },
    today: { date: today, activeSessions, ...todayAgg.total, records: todayAgg.recordCount },
    period: { ...periodAgg.total, records: periodAgg.recordCount, statusCounts: periodAgg.statusCounts, daily, subjects: subjectSummary },
    lowAttendance,
  };
}
