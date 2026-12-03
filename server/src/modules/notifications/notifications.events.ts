import { randomUUID } from 'node:crypto';
import type { AcademicYear, DayOfWeek } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import type { SafeUser } from '../auth/auth.service';
import { ATTENDED_STATUSES, COMPLETED_SESSION_STATUSES, finishTally } from '../attendance/attendance.calc';
import { sessionRosterWhere } from '../attendance/attendance.eligibility';
import { notify, notifyMany, type NotifyInput } from './notifications.service';

/**
 * Module 9 — the business events that create notifications. Each is called
 * by the server *after* the real action has committed, with a dedupe key
 * derived from that action, so a retry, a double click or a second poller can
 * never produce a second copy. None of them throws (notifyMany swallows
 * failures). No message ever contains a QR token, password or hash.
 */

const DAY_LABEL: Record<DayOfWeek, string> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
};

function istTime(date: Date): string {
  return date.toLocaleTimeString('en-IN', { timeZone: env.attendanceTimeZone, hour: '2-digit', minute: '2-digit' });
}

function weekKey(date = new Date()): string {
  const local = new Date(date.toLocaleDateString('en-CA', { timeZone: env.attendanceTimeZone }) + 'T00:00:00Z');
  local.setUTCDate(local.getUTCDate() - ((local.getUTCDay() + 6) % 7));
  return local.toISOString().slice(0, 10);
}

/** Runs a notification side effect without making the caller wait or fail. */
export function inBackground(task: Promise<unknown>): void {
  task.catch((error) => console.error('[smartattend] Notification event failed:', (error as Error)?.message));
}

// ---------------------------------------------------------------------------
// Students — attendance
// ---------------------------------------------------------------------------

/** After an attendance record has been committed (never for a rejected scan). */
export function attendanceRecorded(input: {
  studentUserId: string;
  recordId: string;
  subject: { name: string; code: string };
  markedAt: string;
}) {
  return notify({
    recipientId: input.studentUserId,
    type: 'ATTENDANCE',
    category: 'attendanceConfirmations',
    title: 'Attendance Recorded',
    message: `Your attendance for ${input.subject.name} (${input.subject.code}) was recorded at ${istTime(new Date(input.markedAt))}.`,
    linkPath: '/student/attendance/history',
    related: { type: 'AttendanceRecord', id: input.recordId },
    dedupeKey: `attendance-recorded:${input.recordId}`,
    expiresInDays: 180,
  });
}

/**
 * When a session completes, warn the students of that class whose attendance
 * in the subject is now below the configured threshold. Only possible when
 * the roster is known (ATTENDANCE_ROSTER_POLICY=year-wide); under the default
 * strict policy no percentage exists, so nobody is warned. Cooldown: at most
 * one warning per student × subject × band per week.
 */
async function lowAttendanceAfterSession(session: { subjectId: string; timetable: { divisionId: string | null; yearOfStudy: AcademicYear } | null }) {
  const roster = sessionRosterWhere(session.timetable);
  if (!roster || !session.timetable) return;
  const year = session.timetable.yearOfStudy;

  const expectedWhere = {
    subjectId: session.subjectId,
    status: { in: [...COMPLETED_SESSION_STATUSES] },
    timetable: { divisionId: null, yearOfStudy: year },
  };
  const [subject, expected, students, records] = await Promise.all([
    prisma.academicSubject.findUniqueOrThrow({ where: { id: session.subjectId }, select: { name: true, code: true } }),
    prisma.attendanceSession.count({ where: expectedWhere }),
    prisma.student.findMany({ where: roster, select: { id: true, userId: true } }),
    prisma.attendanceRecord.findMany({ where: { session: expectedWhere }, select: { studentId: true, sessionId: true, status: true } }),
  ]);

  const attended = new Map<string, Set<string>>();
  const excused = new Map<string, Set<string>>();
  for (const r of records) {
    const bucket = ATTENDED_STATUSES.has(r.status) ? attended : r.status === 'EXCUSED' ? excused : null;
    if (!bucket) continue;
    const set = bucket.get(r.studentId) ?? new Set<string>();
    set.add(r.sessionId);
    bucket.set(r.studentId, set);
  }

  const week = weekKey();
  const inputs: NotifyInput[] = [];
  for (const student of students) {
    const tally = finishTally(attended.get(student.id)?.size ?? 0, expected, excused.get(student.id)?.size ?? 0);
    if (tally.standing !== 'LOW' && tally.standing !== 'ATTENTION') continue;
    inputs.push({
      recipientId: student.userId,
      type: 'ATTENDANCE',
      category: 'lowAttendanceWarnings',
      title: `Low attendance in ${subject.name}`,
      message: `Your attendance in ${subject.name} (${subject.code}) is ${tally.percentage}% (${tally.attended} of ${tally.eligible} classes), below the configured ${env.attendanceGoodThreshold}% threshold. This is dashboard guidance, not an official decision — contact your faculty if a record looks incorrect.`,
      linkPath: '/student',
      related: { type: 'AcademicSubject', id: session.subjectId },
      dedupeKey: `low-attendance:${session.subjectId}:${tally.standing}:${week}`,
      expiresInDays: 30,
    });
  }
  await notifyMany(inputs);
}

// ---------------------------------------------------------------------------
// Teachers — session lifecycle
// ---------------------------------------------------------------------------

/**
 * A session just completed. `how`: EXPIRED (deadline passed — the teacher may
 * not have been watching), or CLOSED by someone other than the teacher (an
 * admin). A teacher closing their own session isn't told what they just did.
 */
export async function sessionCompleted(sessionId: string, how: 'EXPIRED' | 'CLOSED', actor?: SafeUser | null) {
  const session = await prisma.attendanceSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      subjectId: true,
      startTime: true,
      subject: { select: { name: true, code: true } },
      teacher: { select: { userId: true } },
      timetable: { select: { divisionId: true, yearOfStudy: true } },
      _count: { select: { records: { where: { status: { in: [...ATTENDED_STATUSES] } } } } },
    },
  });
  if (!session) return;

  const teacherUserId = session.teacher?.userId;
  if (teacherUserId && (how === 'EXPIRED' || (actor && actor.id !== teacherUserId))) {
    const present = session._count.records;
    await notify({
      recipientId: teacherUserId,
      type: 'SESSION',
      category: 'sessionUpdates',
      title: how === 'EXPIRED' ? 'Attendance session expired' : 'Attendance session closed by an administrator',
      message: `${session.subject.name} (${session.startTime} class) ${how === 'EXPIRED' ? 'reached its time limit' : `was closed by ${actor?.name ?? 'an administrator'}`} with ${present} ${present === 1 ? 'student' : 'students'} present.`,
      linkPath: `/teacher/attendance/session/${session.id}`,
      related: { type: 'AttendanceSession', id: session.id },
      dedupeKey: `session-ended:${session.id}`,
      expiresInDays: 90,
    });
  }

  await lowAttendanceAfterSession(session);
}

// ---------------------------------------------------------------------------
// Timetable changes — teachers and the students who see the entry
// ---------------------------------------------------------------------------

interface TimetableSnapshot {
  id: string;
  updatedAt: string;
  status: 'ACTIVE' | 'INACTIVE';
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  yearOfStudy: AcademicYear;
  subject: { name: string; code: string };
  teacher: { id: string } | null;
  division: { id: string } | null;
}

/**
 * Who is affected is decided by the same rules that decide who *sees* the
 * entry (Module 4): its teacher, and — for an active-or-just-deactivated
 * FIRST-year entry with no division — every first-year student, since it is on
 * each of their "My Timetable" pages. Division-specific entries reach no
 * student (students aren't linked to divisions), so none are guessed.
 */
export async function timetableChanged(change: 'created' | 'updated' | 'deactivated' | 'reactivated', entry: TimetableSnapshot, previousTeacherId?: string | null) {
  const what = `${entry.subject.name} (${entry.subject.code}) on ${DAY_LABEL[entry.dayOfWeek]} ${entry.startTime}–${entry.endTime}`;
  const verb = { created: 'was added to', updated: 'was changed in', deactivated: 'was removed from', reactivated: 'was restored to' }[change];
  const dedupe = `timetable:${entry.id}:${entry.updatedAt}`;

  const teacherIds = [...new Set([entry.teacher?.id, previousTeacherId].filter((v): v is string => Boolean(v)))];
  const teachers = teacherIds.length ? await prisma.teacher.findMany({ where: { id: { in: teacherIds } }, select: { id: true, userId: true } }) : [];

  const inputs: NotifyInput[] = teachers.map((t) => ({
    recipientId: t.userId,
    type: 'ACADEMIC',
    category: 'timetableChanges',
    title: 'Timetable updated',
    message:
      previousTeacherId === t.id && entry.teacher?.id !== t.id
        ? `${what} is no longer assigned to you.`
        : `${what} ${verb} your timetable.`,
    linkPath: '/teacher/timetable',
    related: { type: 'Timetable', id: entry.id },
    dedupeKey: dedupe,
    expiresInDays: 60,
  }));

  if (entry.yearOfStudy === 'FIRST' && entry.division === null) {
    const students = await prisma.student.findMany({
      where: { year: 'FIRST', enrollmentStatus: 'ACTIVE', user: { isActive: true } },
      select: { userId: true },
    });
    for (const s of students) {
      inputs.push({
        recipientId: s.userId,
        type: 'ACADEMIC',
        category: 'timetableChanges',
        title: 'Timetable updated',
        message: `${what} ${verb} your timetable.`,
        linkPath: '/student/timetable',
        related: { type: 'Timetable', id: entry.id },
        dedupeKey: dedupe,
        expiresInDays: 60,
      });
    }
  }
  await notifyMany(inputs);
}

// ---------------------------------------------------------------------------
// Security (mandatory) and administrator alerts
// ---------------------------------------------------------------------------

export function passwordResetByAdmin(targetUserId: string, admin: SafeUser) {
  return notify({
    recipientId: targetUserId,
    type: 'SECURITY',
    category: 'mandatory',
    title: 'Your password was reset',
    message: `An administrator (${admin.name}) reset your sign-in password. If you did not expect this, contact the department office.`,
    dedupeKey: `password-reset:${randomUUID()}`,
  });
}

export function passwordChangedBySelf(user: SafeUser) {
  return notify({
    recipientId: user.id,
    type: 'SECURITY',
    category: 'mandatory',
    title: 'Your password was changed',
    message: 'Your SmartAttend password was just changed. If this wasn’t you, contact the department office immediately.',
    dedupeKey: `password-changed:${randomUUID()}`,
  });
}

/** A new teacher account needs approval — an action only administrators can take. */
export async function registrationAwaitingApproval(newUser: { id: string; name: string; role: string }) {
  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { id: true } });
  const roleLabel = newUser.role === 'TEACHER' ? 'teacher' : 'student';
  return notifyMany(
    admins.map((a) => ({
      recipientId: a.id,
      type: 'SYSTEM' as const,
      category: 'mandatory' as const,
      title: 'New registration awaiting approval',
      message: `${newUser.name} registered as a ${roleLabel}. Review the details and approve or reject it in Requests.`,
      linkPath: '/admin/requests',
      related: { type: 'User', id: newUser.id },
      dedupeKey: `registration-approval:${newUser.id}`,
    })),
  );
}

/** An administrator approved a self-registered account. */
export async function registrationApproved(user: { id: string }) {
  return notifyMany([
    {
      recipientId: user.id,
      type: 'SYSTEM' as const,
      category: 'mandatory' as const,
      title: 'Registration approved',
      message: 'Welcome to SmartAttend Pro! Your account was verified by an administrator.',
      dedupeKey: `registration-approved:${user.id}`,
    },
  ]);
}

/** The active academic year changed — tell the *other* administrators. */
export async function activeAcademicYearChanged(academicSession: { id: string; label: string }, actor: SafeUser | null) {
  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN', isActive: true, ...(actor ? { id: { not: actor.id } } : {}) },
    select: { id: true },
  });
  return notifyMany(
    admins.map((a) => ({
      recipientId: a.id,
      type: 'ACADEMIC' as const,
      category: 'academicUpdates' as const,
      title: 'Active academic year changed',
      message: `${actor?.name ?? 'An administrator'} set ${academicSession.label} as the active academic year.`,
      linkPath: '/admin/academic-years',
      related: { type: 'AcademicSession', id: academicSession.id },
      dedupeKey: `academic-year-active:${academicSession.id}:${randomUUID()}`,
    })),
  );
}
