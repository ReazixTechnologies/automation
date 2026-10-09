import { Prisma, type DayOfWeek, type Teacher } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/apiError';
import type { SafeUser } from '../auth/auth.service';
import {
  checkStudentEligibility,
  classMappingProblem,
  eligiblePopulation,
  type EligiblePopulation,
  MAPPING_INCOMPLETE_MESSAGE,
} from './attendance.eligibility';
import { buildQrToken, generateQrNonce, parseQrToken, qrMacMatches } from './attendance.qr';
import { inBackground, sessionCompleted } from '../notifications/notifications.events';

/**
 * Module 5 — Dynamic QR Attendance: the teacher/student workflow.
 *
 * Every time-based decision (session expiry, QR expiry, "is this class
 * today") uses this server's clock — the browser's timers only drive the
 * display. Sessions past `expiresAt` are flipped to EXPIRED lazily, whenever
 * they are next read, so no background job is needed and a session can
 * never accept a scan after its deadline even if nobody has looked at it.
 */

const SESSION_MS = env.attendanceSessionMinutes * 60 * 1000;
const QR_ROTATION_MS = env.attendanceQrRotationSeconds * 1000;
// A QR with less than this left is replaced instead of being handed out again,
// so the teacher's screen never displays a code that is about to die.
const QR_MIN_REMAINING_MS = 1000;
const RECENT_RECORD_LIMIT = 10;

// ---------------------------------------------------------------------------
// Clock
// ---------------------------------------------------------------------------

interface InstituteToday {
  dayOfWeek: DayOfWeek;
  /** The institute's calendar date as UTC midnight — the same convention the admin date filter queries with. */
  date: Date;
}

const zonedDateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: env.attendanceTimeZone,
  weekday: 'long',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const zonedClockFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: env.attendanceTimeZone,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/**
 * The real instants at which the institute's current calendar day starts and
 * ends — e.g. 00:00 IST is 18:30 UTC the previous day. Used for "today"
 * counts so a session at 01:00 IST is not filed under yesterday.
 */
export function instituteDayBounds(now = new Date()): { start: Date; end: Date } {
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = Object.fromEntries(
    zonedClockFormat.formatToParts(now).map((part) => [part.type, part.value]),
  );
  const wallClockAsUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  const offsetMs = wallClockAsUtc - Math.floor(now.getTime() / 1000) * 1000;
  const start = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) - offsetMs);
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
}

export function instituteToday(now = new Date()): InstituteToday {
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = Object.fromEntries(
    zonedDateFormat.formatToParts(now).map((part) => [part.type, part.value]),
  );
  return {
    dayOfWeek: (parts.weekday ?? '').toUpperCase() as DayOfWeek,
    date: new Date(`${parts.year}-${parts.month}-${parts.day}T00:00:00.000Z`),
  };
}

// ---------------------------------------------------------------------------
// Errors — each carries a stable code the client maps to its own message.
// ---------------------------------------------------------------------------

function scanError(status: number, code: string, message: string): ApiError {
  return new ApiError(status, message, { code });
}

const INVALID_QR = () => scanError(400, 'INVALID_QR', 'This is not a valid SmartAttend attendance QR code.');
const QR_EXPIRED = () =>
  scanError(410, 'QR_EXPIRED', 'This QR code has expired. Scan the code currently shown on your teacher’s screen.');
const SESSION_CLOSED = () => scanError(410, 'SESSION_CLOSED', 'This attendance session has been closed by the teacher.');
const SESSION_EXPIRED = () => scanError(410, 'SESSION_EXPIRED', 'This attendance session has expired.');
const ALREADY_MARKED = () => scanError(409, 'ALREADY_MARKED', 'Attendance has already been marked for this session.');

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Flips every OPEN session past its deadline to EXPIRED and drops its QR nonce. */
export async function expireStaleSessions(where: Prisma.AttendanceSessionWhereInput = {}): Promise<void> {
  // RETURNING only the rows this request actually flipped, so exactly one
  // caller reports each expiry (Module 9) even when several poll at once.
  const expired = await prisma.attendanceSession.updateManyAndReturn({
    where: { ...where, status: 'OPEN', expiresAt: { lte: new Date() } },
    data: { status: 'EXPIRED', qrNonce: null, qrIssuedAt: null, qrExpiresAt: null },
    select: { id: true },
  });
  for (const { id } of expired) inBackground(sessionCompleted(id, 'EXPIRED'));
}

async function findTeacher(user: SafeUser): Promise<Teacher | null> {
  if (user.role !== 'TEACHER') return null;
  return prisma.teacher.findUnique({ where: { userId: user.id } });
}

export async function requireTeacher(user: SafeUser): Promise<Teacher> {
  const teacher = await findTeacher(user);
  if (!teacher) {
    throw ApiError.forbidden('Your account is not linked to a faculty profile. Please contact the administrator.');
  }
  return teacher;
}

const SESSION_INCLUDE = {
  subject: true,
  teacher: { include: { user: true } },
  division: true,
  timetable: { include: { course: true, academicSession: true } },
  _count: { select: { records: { where: { status: 'PRESENT' } } } },
} satisfies Prisma.AttendanceSessionInclude;

type SessionWithRelations = Prisma.AttendanceSessionGetPayload<{ include: typeof SESSION_INCLUDE }>;

export interface LiveSessionDTO {
  id: string;
  status: SessionWithRelations['status'];
  timetableId: string | null;
  subject: { id: string; name: string; code: string };
  teacher: { id: string; name: string } | null;
  division: { id: string; name: string } | null;
  course: { id: string; name: string; code: string } | null;
  academicSession: { id: string; label: string } | null;
  semester: number | null;
  classroom: string | null;
  date: string;
  classStartTime: string;
  classEndTime: string;
  startedAt: string;
  expiresAt: string | null;
  closedAt: string | null;
  /** Counted from real PRESENT attendance records. */
  presentCount: number;
  /** When the newest record was saved — lets a client skip refetching an unchanged table. */
  lastMarkedAt: string | null;
  /** Whether the class's real roster is known; percentages/"not yet marked" only when it is. */
  eligibility: EligiblePopulation;
  recentRecords: Array<{ id: string; studentName: string; prn: string; markedAt: string; status: string }>;
  qrRotationSeconds: number;
  serverNow: string;
}

async function toLiveSessionDTO(session: SessionWithRelations): Promise<LiveSessionDTO> {
  const recent = await prisma.attendanceRecord.findMany({
    where: { sessionId: session.id, status: 'PRESENT' },
    orderBy: { markedAt: 'desc' },
    take: RECENT_RECORD_LIMIT,
    include: { student: { include: { user: true } } },
  });

  const timetable = session.timetable;
  return {
    id: session.id,
    status: session.status,
    timetableId: session.timetableId,
    subject: { id: session.subject.id, name: session.subject.name, code: session.subject.code },
    teacher: session.teacher ? { id: session.teacher.id, name: session.teacher.user.name } : null,
    division: session.division ? { id: session.division.id, name: session.division.name } : null,
    course: timetable ? { id: timetable.course.id, name: timetable.course.name, code: timetable.course.code } : null,
    academicSession: timetable
      ? { id: timetable.academicSession.id, label: timetable.academicSession.label }
      : null,
    semester: timetable?.semester ?? null,
    classroom: timetable?.classroom ?? null,
    date: session.date.toISOString(),
    classStartTime: session.startTime,
    classEndTime: session.endTime,
    startedAt: session.startedAt.toISOString(),
    expiresAt: session.expiresAt?.toISOString() ?? null,
    closedAt: session.closedAt?.toISOString() ?? null,
    presentCount: session._count.records,
    lastMarkedAt: recent[0]?.markedAt.toISOString() ?? null,
    eligibility: await eligiblePopulation(timetable),
    recentRecords: recent.map((record) => ({
      id: record.id,
      studentName: record.student.user.name,
      prn: record.student.prn,
      markedAt: record.markedAt.toISOString(),
      status: record.status,
    })),
    qrRotationSeconds: env.attendanceQrRotationSeconds,
    serverNow: new Date().toISOString(),
  };
}

/**
 * Loads a session the caller may operate on: its owning teacher, or any
 * admin. Another teacher gets a 404 — the same "don't confirm it exists"
 * convention the timetable endpoints use.
 */
async function loadAuthorizedSession(sessionId: string, user: SafeUser): Promise<SessionWithRelations> {
  await expireStaleSessions({ id: sessionId });
  const session = await prisma.attendanceSession.findUnique({ where: { id: sessionId }, include: SESSION_INCLUDE });
  if (!session) throw ApiError.notFound('Attendance session not found.');

  if (user.role === 'TEACHER') {
    const teacher = await requireTeacher(user);
    if (session.teacherId !== teacher.id) throw ApiError.notFound('Attendance session not found.');
  } else if (user.role !== 'ADMIN') {
    throw ApiError.notFound('Attendance session not found.');
  }

  return session;
}

// ---------------------------------------------------------------------------
// Teacher — eligible classes
// ---------------------------------------------------------------------------

const TIMETABLE_INCLUDE = {
  subject: true,
  course: true,
  division: true,
  academicSession: true,
} satisfies Prisma.TimetableInclude;

type TimetableWithRelations = Prisma.TimetableGetPayload<{ include: typeof TIMETABLE_INCLUDE }>;

/** Reasons this entry can never have attendance taken, regardless of the day. */
function timetableBlockers(entry: TimetableWithRelations): string[] {
  const blockers: string[] = [];
  if (entry.status !== 'ACTIVE') blockers.push('This timetable entry is inactive.');
  if (entry.subject.status !== 'ACTIVE') blockers.push('The subject for this class is inactive.');
  if (entry.academicSession.status !== 'ACTIVE') blockers.push('This class belongs to an inactive academic year.');
  if (entry.division && entry.division.status !== 'ACTIVE') blockers.push('The division for this class is inactive.');
  const mappingProblem = classMappingProblem(entry);
  if (mappingProblem) blockers.push(mappingProblem);
  return blockers;
}

export interface EligibleTimetableDTO {
  id: string;
  subject: { id: string; name: string; code: string };
  course: { id: string; name: string; code: string };
  semester: number;
  yearOfStudy: TimetableWithRelations['yearOfStudy'];
  division: { id: string; name: string } | null;
  academicSession: { id: string; label: string };
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  classroom: string | null;
  isToday: boolean;
  /** Empty when attendance can be started (today) for this entry. */
  blockers: string[];
  activeSession: { id: string; expiresAt: string | null } | null;
}

export interface EligibleTimetablesResult {
  /** False when the signed-in teacher has no linked faculty profile. */
  teacherLinked: boolean;
  today: DayOfWeek;
  entries: EligibleTimetableDTO[];
}

export async function listEligibleTimetables(user: SafeUser): Promise<EligibleTimetablesResult> {
  const today = instituteToday();
  const teacher = await findTeacher(user);
  if (!teacher) return { teacherLinked: false, today: today.dayOfWeek, entries: [] };

  await expireStaleSessions({ teacherId: teacher.id });

  const [entries, openSessions] = await Promise.all([
    prisma.timetable.findMany({
      where: { teacherId: teacher.id, status: 'ACTIVE' },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      include: TIMETABLE_INCLUDE,
    }),
    prisma.attendanceSession.findMany({ where: { teacherId: teacher.id, status: 'OPEN' } }),
  ]);

  return {
    teacherLinked: true,
    today: today.dayOfWeek,
    entries: entries.map((entry) => {
      const open = openSessions.find((session) => session.timetableId === entry.id);
      return {
        id: entry.id,
        subject: { id: entry.subject.id, name: entry.subject.name, code: entry.subject.code },
        course: { id: entry.course.id, name: entry.course.name, code: entry.course.code },
        semester: entry.semester,
        yearOfStudy: entry.yearOfStudy,
        division: entry.division ? { id: entry.division.id, name: entry.division.name } : null,
        academicSession: { id: entry.academicSession.id, label: entry.academicSession.label },
        dayOfWeek: entry.dayOfWeek,
        startTime: entry.startTime,
        endTime: entry.endTime,
        classroom: entry.classroom,
        isToday: entry.dayOfWeek === today.dayOfWeek,
        blockers: timetableBlockers(entry),
        activeSession: open ? { id: open.id, expiresAt: open.expiresAt?.toISOString() ?? null } : null,
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// Teacher — start / view / rotate QR / close
// ---------------------------------------------------------------------------

export interface StartSessionResult {
  session: LiveSessionDTO;
  /** True when an already-open session for this class was returned instead of creating a new one. */
  resumed: boolean;
}

export async function startAttendanceSession(timetableId: string, user: SafeUser): Promise<StartSessionResult> {
  const teacher = await requireTeacher(user);

  const entry = await prisma.timetable.findUnique({ where: { id: timetableId }, include: TIMETABLE_INCLUDE });
  // Someone else's class is indistinguishable from a missing one.
  if (!entry || entry.teacherId !== teacher.id) throw ApiError.notFound('Timetable entry not found.');

  const blockers = timetableBlockers(entry);
  const [firstBlocker] = blockers;
  if (firstBlocker) throw ApiError.conflict(firstBlocker);

  const now = new Date();
  const today = instituteToday(now);
  if (entry.dayOfWeek !== today.dayOfWeek) {
    throw ApiError.conflict('Attendance can only be started on the day this class is scheduled.');
  }

  let expiredDuringStart: string[] = [];
  const { sessionId, resumed } = await prisma.$transaction(async (tx) => {
    // Serialises concurrent "start" clicks for the same teacher, so a double
    // click or two open tabs can never create two sessions.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`attendance-start:${teacher.id}`}))`;

    const expired = await tx.attendanceSession.updateManyAndReturn({
      where: { teacherId: teacher.id, status: 'OPEN', expiresAt: { lte: now } },
      data: { status: 'EXPIRED', qrNonce: null, qrIssuedAt: null, qrExpiresAt: null },
      select: { id: true },
    });
    expiredDuringStart = expired.map((e) => e.id);

    const open = await tx.attendanceSession.findFirst({
      where: { teacherId: teacher.id, status: 'OPEN' },
      include: { subject: true },
    });
    if (open) {
      if (open.timetableId === entry.id) return { sessionId: open.id, resumed: true };
      throw ApiError.conflict(
        `You already have an active attendance session for ${open.subject.name}. Close it before starting another.`,
      );
    }

    const created = await tx.attendanceSession.create({
      data: {
        timetableId: entry.id,
        subjectId: entry.subjectId,
        teacherId: teacher.id,
        divisionId: entry.divisionId,
        date: today.date,
        startTime: entry.startTime,
        endTime: entry.endTime,
        status: 'OPEN',
        startedAt: now,
        expiresAt: new Date(now.getTime() + SESSION_MS),
        qrNonce: generateQrNonce(),
        qrIssuedAt: now,
        qrExpiresAt: new Date(now.getTime() + Math.min(QR_ROTATION_MS, SESSION_MS)),
      },
    });
    return { sessionId: created.id, resumed: false };
  });
  // Only after the transaction committed.
  for (const id of expiredDuringStart) inBackground(sessionCompleted(id, 'EXPIRED'));

  const session = await prisma.attendanceSession.findUniqueOrThrow({ where: { id: sessionId }, include: SESSION_INCLUDE });
  return { session: await toLiveSessionDTO(session), resumed };
}

export async function getAttendanceSession(sessionId: string, user: SafeUser): Promise<LiveSessionDTO> {
  return toLiveSessionDTO(await loadAuthorizedSession(sessionId, user));
}

export interface QrStateDTO {
  status: SessionWithRelations['status'];
  /** Null once the session is no longer OPEN — there is nothing valid to display. */
  token: string | null;
  qrIssuedAt: string | null;
  qrExpiresAt: string | null;
  sessionExpiresAt: string | null;
  rotationSeconds: number;
  serverNow: string;
}

function qrState(session: {
  id: string;
  status: SessionWithRelations['status'];
  qrNonce: string | null;
  qrIssuedAt: Date | null;
  qrExpiresAt: Date | null;
  expiresAt: Date | null;
}): QrStateDTO {
  const live = session.status === 'OPEN' && session.qrNonce !== null;
  return {
    status: session.status,
    token: live && session.qrNonce ? buildQrToken(session.id, session.qrNonce) : null,
    qrIssuedAt: live ? (session.qrIssuedAt?.toISOString() ?? null) : null,
    qrExpiresAt: live ? (session.qrExpiresAt?.toISOString() ?? null) : null,
    sessionExpiresAt: session.expiresAt?.toISOString() ?? null,
    rotationSeconds: env.attendanceQrRotationSeconds,
    serverNow: new Date().toISOString(),
  };
}

/**
 * Returns the QR to display right now, rotating it first when the current
 * one has (nearly) expired. Owning teacher only — an admin can view and
 * close a session, but never needs to display its QR.
 *
 * Rotation is a compare-and-swap on the old nonce, so two tabs polling at
 * the same instant rotate once and both receive the same new token rather
 * than invalidating each other's QR.
 */
export async function getCurrentQr(sessionId: string, user: SafeUser): Promise<QrStateDTO> {
  const teacher = await requireTeacher(user);
  await expireStaleSessions({ id: sessionId });

  const session = await prisma.attendanceSession.findUnique({ where: { id: sessionId } });
  if (!session || session.teacherId !== teacher.id) throw ApiError.notFound('Attendance session not found.');
  if (session.status !== 'OPEN' || !session.expiresAt) return qrState(session);

  const now = Date.now();
  if (session.qrNonce && session.qrExpiresAt && session.qrExpiresAt.getTime() - now > QR_MIN_REMAINING_MS) {
    return qrState(session);
  }

  const issuedAt = new Date(now);
  const { count } = await prisma.attendanceSession.updateMany({
    where: { id: session.id, status: 'OPEN', qrNonce: session.qrNonce },
    data: {
      qrNonce: generateQrNonce(),
      qrIssuedAt: issuedAt,
      qrExpiresAt: new Date(Math.min(now + QR_ROTATION_MS, session.expiresAt.getTime())),
    },
  });
  if (count === 0) {
    // Lost the race to another tab (or the session just closed) — show whatever won.
    const current = await prisma.attendanceSession.findUniqueOrThrow({ where: { id: session.id } });
    return qrState(current);
  }

  const rotated = await prisma.attendanceSession.findUniqueOrThrow({ where: { id: session.id } });
  return qrState(rotated);
}

export interface CloseSessionResult {
  session: LiveSessionDTO;
  /** False when the session had already closed or expired before this request. */
  closedNow: boolean;
}

export async function closeAttendanceSession(sessionId: string, user: SafeUser): Promise<CloseSessionResult> {
  // Authorization (owner or admin) and lazy expiry both happen here.
  await loadAuthorizedSession(sessionId, user);

  const { count } = await prisma.attendanceSession.updateMany({
    where: { id: sessionId, status: 'OPEN' },
    data: { status: 'CLOSED', closedAt: new Date(), qrNonce: null, qrIssuedAt: null, qrExpiresAt: null },
  });

  const session = await prisma.attendanceSession.findUniqueOrThrow({ where: { id: sessionId }, include: SESSION_INCLUDE });
  return { session: await toLiveSessionDTO(session), closedNow: count === 1 };
}

// ---------------------------------------------------------------------------
// Student — scan
// ---------------------------------------------------------------------------

export interface ScanResultDTO {
  record: {
    id: string;
    status: 'PRESENT';
    markedAt: string;
  };
  student: { name: string; prn: string };
  subject: { name: string; code: string };
  sessionDate: string;
}

interface LockedSessionRow {
  status: 'OPEN' | 'CLOSED' | 'EXPIRED';
  qrNonce: string | null;
  qrExpiresAt: Date | null;
  expiresAt: Date | null;
}

/**
 * Marks the signed-in student present. Everything about *who* and *which
 * session* comes from the auth cookie and the verified token — the request
 * body carries nothing but the token.
 */
export async function markAttendanceFromQr(rawToken: string, user: SafeUser): Promise<ScanResultDTO> {
  const parsed = parseQrToken(rawToken);
  if (!parsed) throw INVALID_QR();

  const student = await prisma.student.findUnique({ where: { userId: user.id } });
  if (!student) throw scanError(422, 'ACADEMIC_MAPPING_INCOMPLETE', MAPPING_INCOMPLETE_MESSAGE);

  const session = await prisma.attendanceSession.findUnique({
    where: { id: parsed.sessionId },
    include: { subject: true, timetable: true },
  });
  if (!session) throw INVALID_QR();

  const record = await prisma.$transaction(async (tx) => {
    // Re-read the session's live columns under a row lock. Closing or
    // rotating the QR updates this row, so it waits for this scan to finish
    // (and vice versa) — a scan can never slip in after a close commits.
    const [locked] = await tx.$queryRaw<LockedSessionRow[]>`
      SELECT "status", "qrNonce", "qrExpiresAt", "expiresAt"
      FROM "attendance_sessions" WHERE "id" = ${session.id} FOR SHARE`;
    if (!locked) throw INVALID_QR();

    const now = Date.now();
    if (locked.status === 'CLOSED') throw SESSION_CLOSED();
    if (locked.status === 'EXPIRED' || !locked.expiresAt || locked.expiresAt.getTime() <= now) throw SESSION_EXPIRED();
    if (!locked.qrNonce || !qrMacMatches(session.id, locked.qrNonce, parsed.mac)) throw QR_EXPIRED();
    if (!locked.qrExpiresAt || locked.qrExpiresAt.getTime() <= now) throw QR_EXPIRED();

    if (!session.timetable || session.timetable.status !== 'ACTIVE') {
      throw scanError(409, 'CLASS_UNAVAILABLE', 'This class is no longer active in the timetable.');
    }
    const eligibility = checkStudentEligibility(student, session.timetable);
    if (!eligibility.eligible) {
      throw scanError(eligibility.code === 'NOT_ELIGIBLE' ? 403 : 422, eligibility.code, eligibility.message);
    }

    const existing = await tx.attendanceRecord.findUnique({
      where: { sessionId_studentId: { sessionId: session.id, studentId: student.id } },
    });
    if (existing) throw ALREADY_MARKED();

    // Two simultaneous scans by the same student can both pass the check
    // above; the unique (sessionId, studentId) constraint lets exactly one
    // insert win (ON CONFLICT DO NOTHING), and the loser gets ALREADY_MARKED.
    const [created] = await tx.attendanceRecord.createManyAndReturn({
      data: { sessionId: session.id, studentId: student.id, status: 'PRESENT', method: 'QR' },
      skipDuplicates: true,
    });
    if (!created) throw ALREADY_MARKED();
    return created;
  });

  return {
    record: { id: record.id, status: 'PRESENT', markedAt: record.markedAt.toISOString() },
    student: { name: user.name, prn: student.prn },
    subject: { name: session.subject.name, code: session.subject.code },
    sessionDate: session.date.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Module 6 — Live Attendance Monitoring
// ---------------------------------------------------------------------------

export interface SessionRecordsQuery {
  search?: string;
  sortBy: 'markedAt' | 'name';
  sortDir: 'asc' | 'desc';
  page: number;
  pageSize: number;
}

export interface SessionRecordDTO {
  id: string;
  studentName: string;
  prn: string;
  markedAt: string;
  status: string;
  method: string | null;
}

export interface SessionRecordsResult {
  records: SessionRecordDTO[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

/**
 * One session's attendance records, paginated — owning teacher or admin only.
 * Only this session's rows are ever queried; only name, PRN, time, status and
 * method are returned (no email, phone or other student details).
 */
export async function listSessionRecords(
  sessionId: string,
  user: SafeUser,
  query: SessionRecordsQuery,
): Promise<SessionRecordsResult> {
  await loadAuthorizedSession(sessionId, user);

  const where: Prisma.AttendanceRecordWhereInput = { sessionId };
  if (query.search) {
    where.OR = [
      { student: { user: { name: { contains: query.search, mode: 'insensitive' } } } },
      { student: { prn: { contains: query.search, mode: 'insensitive' } } },
    ];
  }
  const orderBy: Prisma.AttendanceRecordOrderByWithRelationInput[] =
    query.sortBy === 'name'
      ? [{ student: { user: { name: query.sortDir } } }, { markedAt: 'asc' }]
      : [{ markedAt: query.sortDir }, { id: 'asc' }];

  const [total, records] = await Promise.all([
    prisma.attendanceRecord.count({ where }),
    prisma.attendanceRecord.findMany({
      where,
      orderBy,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      select: {
        id: true,
        markedAt: true,
        status: true,
        method: true,
        student: { select: { prn: true, user: { select: { name: true } } } },
      },
    }),
  ]);

  return {
    records: records.map((record) => ({
      id: record.id,
      studentName: record.student.user.name,
      prn: record.student.prn,
      markedAt: record.markedAt.toISOString(),
      status: record.status,
      method: record.method,
    })),
    pagination: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    },
  };
}

/** Newest record time per session, in one grouped query (no N+1). */
export async function lastMarkedAtBySession(sessionIds: string[]): Promise<Map<string, Date>> {
  if (sessionIds.length === 0) return new Map();
  const rows = await prisma.attendanceRecord.groupBy({
    by: ['sessionId'],
    where: { sessionId: { in: sessionIds } },
    _max: { markedAt: true },
  });
  const result = new Map<string, Date>();
  for (const row of rows) if (row._max.markedAt) result.set(row.sessionId, row._max.markedAt);
  return result;
}

const ACTIVE_SESSION_LIMIT = 200;

export interface LiveOverviewDTO {
  summary: {
    activeSessions: number;
    closedToday: number;
    expiredToday: number;
    recordsToday: number;
    subjectsWithActiveSessions: number;
    teachersWithActiveSessions: number;
  };
  activeSessions: Array<{
    id: string;
    subject: { id: string; name: string; code: string };
    teacher: { id: string; name: string } | null;
    division: { id: string; name: string } | null;
    classroom: string | null;
    startedAt: string;
    expiresAt: string | null;
    presentCount: number;
    lastMarkedAt: string | null;
  }>;
  /** False only when no attendance session has ever been recorded. */
  hasAnyActivity: boolean;
  serverNow: string;
}

/**
 * Admin — institution-wide live picture, every number counted from real
 * rows. "Today" is the institute's calendar day (ATTENDANCE_TIME_ZONE).
 * No QR nonce or token is selected, so none can leak into the response.
 */
export async function getLiveOverview(): Promise<LiveOverviewDTO> {
  await expireStaleSessions();
  const { start, end } = instituteDayBounds();

  const [active, activeTotal, closedToday, expiredToday, recordsToday, anySession] = await Promise.all([
    prisma.attendanceSession.findMany({
      where: { status: 'OPEN' },
      orderBy: { startedAt: 'desc' },
      take: ACTIVE_SESSION_LIMIT,
      select: {
        id: true,
        startedAt: true,
        expiresAt: true,
        subject: { select: { id: true, name: true, code: true } },
        teacher: { select: { id: true, user: { select: { name: true } } } },
        division: { select: { id: true, name: true } },
        timetable: { select: { classroom: true } },
        _count: { select: { records: { where: { status: 'PRESENT' } } } },
      },
    }),
    prisma.attendanceSession.count({ where: { status: 'OPEN' } }),
    prisma.attendanceSession.count({ where: { status: 'CLOSED', closedAt: { gte: start, lt: end } } }),
    prisma.attendanceSession.count({ where: { status: 'EXPIRED', expiresAt: { gte: start, lt: end } } }),
    prisma.attendanceRecord.count({ where: { markedAt: { gte: start, lt: end } } }),
    prisma.attendanceSession.findFirst({ select: { id: true } }),
  ]);

  const [subjectRows, teacherRows, lastMarked] = await Promise.all([
    prisma.attendanceSession.groupBy({ by: ['subjectId'], where: { status: 'OPEN' } }),
    prisma.attendanceSession.groupBy({ by: ['teacherId'], where: { status: 'OPEN', teacherId: { not: null } } }),
    lastMarkedAtBySession(active.map((session) => session.id)),
  ]);

  return {
    summary: {
      activeSessions: activeTotal,
      closedToday,
      expiredToday,
      recordsToday,
      subjectsWithActiveSessions: subjectRows.length,
      teachersWithActiveSessions: teacherRows.length,
    },
    activeSessions: active.map((session) => ({
      id: session.id,
      subject: session.subject,
      teacher: session.teacher ? { id: session.teacher.id, name: session.teacher.user.name } : null,
      division: session.division,
      classroom: session.timetable?.classroom ?? null,
      startedAt: session.startedAt.toISOString(),
      expiresAt: session.expiresAt?.toISOString() ?? null,
      presentCount: session._count.records,
      lastMarkedAt: lastMarked.get(session.id)?.toISOString() ?? null,
    })),
    hasAnyActivity: anySession !== null,
    serverNow: new Date().toISOString(),
  };
}
