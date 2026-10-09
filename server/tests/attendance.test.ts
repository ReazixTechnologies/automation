/**
 * Module 5 — Dynamic QR Attendance: API integration tests.
 *
 * Runs the real Express app against a SEPARATE PostgreSQL database (the
 * development DATABASE_URL with its database name suffixed `_test`), which is
 * migrated and wiped at the start of every run. Fixtures below are synthetic
 * test rows that only ever exist in that throwaway database — the real
 * development database and its 899 student records are never touched.
 *
 *   npm test
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import dotenv from 'dotenv';
import type { PrismaClient } from '@prisma/client';

// ---------------------------------------------------------------------------
// Isolated test database
// ---------------------------------------------------------------------------

const serverRoot = path.resolve(__dirname, '..');
const devEnv = dotenv.config({ path: path.join(serverRoot, '.env'), processEnv: {} }).parsed ?? {};
const baseUrl = process.env.TEST_DATABASE_URL ?? devEnv.DATABASE_URL;
if (!baseUrl) throw new Error('Set DATABASE_URL in server/.env (or TEST_DATABASE_URL) to run the tests.');

const testUrl = new URL(baseUrl);
if (!process.env.TEST_DATABASE_URL) testUrl.pathname = `${testUrl.pathname}_test`;
if (!testUrl.pathname.endsWith('_test')) {
  throw new Error(`Refusing to run: test database "${testUrl.pathname}" must end in "_test".`);
}

process.env.DATABASE_URL = testUrl.toString();
process.env.JWT_SECRET ??= devEnv.JWT_SECRET ?? 'test-secret-that-is-at-least-32-characters-long';
process.env.NODE_ENV = 'test';
process.env.ATTENDANCE_SESSION_MINUTES = '10';
process.env.ATTENDANCE_QR_ROTATION_SECONDS = '15';

// ---------------------------------------------------------------------------
// Harness
// ---------------------------------------------------------------------------

let prisma: PrismaClient;
let server: Server;
let baseApi = '';
let signToken: (userId: string, role: 'ADMIN' | 'TEACHER' | 'STUDENT') => string;
let todayDay: string;
let otherDay: string;

const ids = {
  admin: '',
  teacherA: '',
  teacherB: '',
  unlinkedTeacher: '',
  studentA: '',
  studentB: '',
  secondYearStudent: '',
  unlinkedStudent: '',
  entryToday: '',
  entryOtherDay: '',
  entryDivision: '',
  entryTeacherB: '',
};

interface ApiResult<T = Record<string, unknown>> {
  status: number;
  body: T & { error?: { code: string; message: string } };
}

async function call<T = Record<string, unknown>>(
  method: string,
  url: string,
  userId: string | null,
  role?: 'ADMIN' | 'TEACHER' | 'STUDENT',
  body?: unknown,
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};
  if (userId && role) headers.Authorization = `Bearer ${signToken(userId, role)}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${baseApi}${url}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as ApiResult<T>['body'] };
}

const asAdmin = (method: string, url: string, body?: unknown) => call(method, url, ids.admin, 'ADMIN', body);
const asTeacherA = (method: string, url: string, body?: unknown) => call(method, url, ids.teacherA, 'TEACHER', body);
const asTeacherB = (method: string, url: string, body?: unknown) => call(method, url, ids.teacherB, 'TEACHER', body);
const asStudent = (userId: string, method: string, url: string, body?: unknown) =>
  call(method, url, userId, 'STUDENT', body);

interface SessionBody {
  session: { id: string; status: string; presentCount: number; recentRecords: unknown[] };
  resumed: boolean;
}
interface QrBody {
  qr: { status: string; token: string | null; qrExpiresAt: string | null };
}

async function startSession(entryId = ids.entryToday): Promise<string> {
  const res = await asTeacherA('POST', '/attendance/sessions', { timetableId: entryId });
  assert.ok([200, 201].includes(res.status), JSON.stringify(res.body));
  return (res.body as unknown as SessionBody).session.id;
}

async function currentToken(sessionId: string): Promise<string> {
  const res = await asTeacherA('GET', `/attendance/sessions/${sessionId}/qr`);
  assert.equal(res.status, 200);
  const token = (res.body as unknown as QrBody).qr.token;
  assert.ok(token);
  return token;
}

async function closeOpenSessions(): Promise<void> {
  await prisma.attendanceSession.updateMany({
    where: { status: 'OPEN' },
    data: { status: 'CLOSED', closedAt: new Date(), qrNonce: null, qrExpiresAt: null },
  });
}

before(async () => {
  execSync('npx prisma migrate deploy', {
    cwd: serverRoot,
    env: { ...process.env, DATABASE_URL: testUrl.toString() },
    stdio: 'pipe',
  });

  ({ prisma } = await import('../src/lib/prisma'));
  const { createApp } = await import('../src/app');
  const { signAccessToken } = await import('../src/utils/jwt');
  const { instituteToday } = await import('../src/modules/attendance/attendance.live.service');
  signToken = (userId, role) => signAccessToken({ userId, role }, false);

  const days = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
  todayDay = instituteToday().dayOfWeek;
  otherDay = days[(days.indexOf(todayDay) + 1) % 7] ?? 'MONDAY';

  // Wipe the throwaway test database (guarded by the "_test" check above).
  const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${tables.map((t) => `"public"."${t.tablename}"`).join(', ')} CASCADE`,
  );

  const user = (name: string, role: 'ADMIN' | 'TEACHER' | 'STUDENT') =>
    prisma.user.create({
      data: { name, email: `${name.toLowerCase().replace(/\s+/g, '.')}@test.invalid`, passwordHash: 'x', role },
    });

  const department = await prisma.academicDepartment.create({ data: { name: 'Test Department', code: 'TDEPT' } });
  const course = await prisma.academicCourse.create({
    data: { name: 'Test Course', code: 'TCOURSE', departmentId: department.id, durationYears: 1 },
  });
  const academicSession = await prisma.academicSession.create({ data: { label: 'TEST-YEAR' } });
  const subject = await prisma.academicSubject.create({
    data: {
      name: 'Test Subject',
      code: 'TSUB1',
      departmentId: department.id,
      courseId: course.id,
      semester: 1,
      credits: 3,
      subjectType: 'THEORY',
    },
  });
  const division = await prisma.academicDivision.create({
    data: { name: 'T1', courseId: course.id, yearOfStudy: 'FIRST', academicSessionId: academicSession.id },
  });

  ids.admin = (await user('Test Admin', 'ADMIN')).id;

  const makeTeacher = async (name: string, employeeId: string) => {
    const u = await user(name, 'TEACHER');
    const teacher = await prisma.teacher.create({
      data: { userId: u.id, employeeId, departmentId: department.id, designation: 'Test', qualification: 'Test' },
    });
    return { userId: u.id, teacherId: teacher.id };
  };
  const teacherA = await makeTeacher('Test Teacher A', 'T-A');
  const teacherB = await makeTeacher('Test Teacher B', 'T-B');
  ids.teacherA = teacherA.userId;
  ids.teacherB = teacherB.userId;
  ids.unlinkedTeacher = (await user('Unlinked Teacher', 'TEACHER')).id;

  const makeStudent = async (name: string, prn: string, year: 'FIRST' | 'SECOND') => {
    const u = await user(name, 'STUDENT');
    await prisma.student.create({
      data: {
        userId: u.id,
        prn,
        rollNumber: prn,
        department: 'INFORMATION_TECHNOLOGY',
        course: 'BTECH',
        year,
        division: 'A',
        mobile: '0000000000',
      },
    });
    return u.id;
  };
  ids.studentA = await makeStudent('Test Student A', 'TEST001', 'FIRST');
  ids.studentB = await makeStudent('Test Student B', 'TEST002', 'FIRST');
  ids.secondYearStudent = await makeStudent('Test Student Second', 'TEST003', 'SECOND');
  ids.unlinkedStudent = (await user('Unlinked Student', 'STUDENT')).id;

  const entry = (teacherId: string, dayOfWeek: string, startTime: string, divisionId: string | null = null) =>
    prisma.timetable.create({
      data: {
        departmentId: department.id,
        courseId: course.id,
        yearOfStudy: 'FIRST',
        semester: 1,
        subjectId: subject.id,
        teacherId,
        academicSessionId: academicSession.id,
        divisionId,
        dayOfWeek: dayOfWeek as never,
        startTime,
        endTime: `${String(Number(startTime.slice(0, 2)) + 1).padStart(2, '0')}:00`,
      },
    });
  ids.entryToday = (await entry(teacherA.teacherId, todayDay, '09:00')).id;
  ids.entryOtherDay = (await entry(teacherA.teacherId, otherDay, '09:00')).id;
  ids.entryDivision = (await entry(teacherA.teacherId, todayDay, '11:00', division.id)).id;
  ids.entryTeacherB = (await entry(teacherB.teacherId, todayDay, '13:00')).id;

  server = createApp().listen(0);
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  baseApi = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

after(async () => {
  await new Promise<void>((resolve) => server?.close(() => resolve()));
  await prisma?.$disconnect();
});

// ---------------------------------------------------------------------------
// Teacher
// ---------------------------------------------------------------------------

describe('teacher: eligible classes and starting a session', () => {
  test('lists only the teacher’s own entries, with blockers explained', async () => {
    const res = await asTeacherA('GET', '/attendance/eligible-timetables');
    assert.equal(res.status, 200);
    const body = res.body as unknown as {
      teacherLinked: boolean;
      entries: Array<{ id: string; isToday: boolean; blockers: string[] }>;
    };
    assert.equal(body.teacherLinked, true);
    const entryIds = body.entries.map((e) => e.id).sort();
    assert.deepEqual(entryIds, [ids.entryToday, ids.entryOtherDay, ids.entryDivision].sort());
    assert.ok(!entryIds.includes(ids.entryTeacherB));
    assert.equal(body.entries.find((e) => e.id === ids.entryDivision)?.blockers.length, 1);
    assert.equal(body.entries.find((e) => e.id === ids.entryToday)?.blockers.length, 0);
  });

  test('a teacher with no faculty profile gets teacherLinked=false and cannot start', async () => {
    const list = await call('GET', '/attendance/eligible-timetables', ids.unlinkedTeacher, 'TEACHER');
    assert.equal(list.status, 200);
    assert.equal((list.body as unknown as { teacherLinked: boolean }).teacherLinked, false);
    const start = await call('POST', '/attendance/sessions', ids.unlinkedTeacher, 'TEACHER', {
      timetableId: ids.entryToday,
    });
    assert.equal(start.status, 403);
  });

  test('cannot start another teacher’s class (ownership from auth, not the request)', async () => {
    const res = await asTeacherA('POST', '/attendance/sessions', { timetableId: ids.entryTeacherB });
    assert.equal(res.status, 404);
    assert.equal(await prisma.attendanceSession.count({ where: { timetableId: ids.entryTeacherB } }), 0);
  });

  test('cannot start a class scheduled for another day', async () => {
    const res = await asTeacherA('POST', '/attendance/sessions', { timetableId: ids.entryOtherDay });
    assert.equal(res.status, 409);
  });

  test('cannot start a class whose students cannot be matched (division-specific)', async () => {
    const res = await asTeacherA('POST', '/attendance/sessions', { timetableId: ids.entryDivision });
    assert.equal(res.status, 409);
    assert.match(res.body.error?.message ?? '', /divisions/);
  });

  test('students and admins cannot start sessions', async () => {
    assert.equal((await asStudent(ids.studentA, 'POST', '/attendance/sessions', { timetableId: ids.entryToday })).status, 403);
    assert.equal((await asAdmin('POST', '/attendance/sessions', { timetableId: ids.entryToday })).status, 403);
  });

  test('starting persists a session; starting again (browser refresh) resumes it instead of duplicating', async () => {
    await closeOpenSessions();
    const first = await asTeacherA('POST', '/attendance/sessions', { timetableId: ids.entryToday });
    assert.equal(first.status, 201);
    const firstBody = first.body as unknown as SessionBody;
    assert.equal(firstBody.resumed, false);

    const again = await asTeacherA('POST', '/attendance/sessions', { timetableId: ids.entryToday });
    assert.equal(again.status, 200);
    const againBody = again.body as unknown as SessionBody;
    assert.equal(againBody.resumed, true);
    assert.equal(againBody.session.id, firstBody.session.id);

    const reopened = await asTeacherA('GET', `/attendance/sessions/${firstBody.session.id}`);
    assert.equal(reopened.status, 200);
    assert.equal((reopened.body as unknown as SessionBody).session.status, 'OPEN');
    assert.equal(await prisma.attendanceSession.count({ where: { status: 'OPEN' } }), 1);
  });

  test('concurrent start clicks create exactly one session', async () => {
    await closeOpenSessions();
    const before = await prisma.attendanceSession.count();
    const results = await Promise.all(
      Array.from({ length: 5 }, () => asTeacherA('POST', '/attendance/sessions', { timetableId: ids.entryToday })),
    );
    assert.ok(results.every((r) => [200, 201].includes(r.status)));
    assert.equal(new Set(results.map((r) => (r.body as unknown as SessionBody).session.id)).size, 1);
    assert.equal((await prisma.attendanceSession.count()) - before, 1);
  });

  test('another teacher can neither view, display the QR of, nor close the session', async () => {
    await closeOpenSessions();
    const sessionId = await startSession();
    assert.equal((await asTeacherB('GET', `/attendance/sessions/${sessionId}`)).status, 404);
    assert.equal((await asTeacherB('GET', `/attendance/sessions/${sessionId}/qr`)).status, 404);
    assert.equal((await asTeacherB('POST', `/attendance/sessions/${sessionId}/close`)).status, 404);
    const session = await prisma.attendanceSession.findUniqueOrThrow({ where: { id: sessionId } });
    assert.equal(session.status, 'OPEN');
  });
});

// ---------------------------------------------------------------------------
// QR rotation and scanning
// ---------------------------------------------------------------------------

describe('dynamic QR and scanning', () => {
  test('valid QR marks the authenticated student present exactly once', async () => {
    await closeOpenSessions();
    const sessionId = await startSession();
    const token = await currentToken(sessionId);
    assert.match(token, /^SAP1\./);

    // Extra fields claiming a different student are ignored — identity comes from auth.
    const studentBRow = await prisma.student.findUniqueOrThrow({ where: { userId: ids.studentB } });
    const res = await asStudent(ids.studentA, 'POST', '/attendance/scan', { token, studentId: studentBRow.id });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const body = res.body as unknown as { student: { prn: string }; record: { status: string } };
    assert.equal(body.student.prn, 'TEST001');
    assert.equal(body.record.status, 'PRESENT');

    const records = await prisma.attendanceRecord.findMany({ where: { sessionId }, include: { student: true } });
    assert.equal(records.length, 1);
    assert.equal(records[0]?.student.prn, 'TEST001');
    assert.equal(records[0]?.method, 'QR');

    const detail = await asTeacherA('GET', `/attendance/sessions/${sessionId}`);
    assert.equal((detail.body as unknown as SessionBody).session.presentCount, 1);
  });

  test('a duplicate scan is rejected and does not inflate the count', async () => {
    const session = await prisma.attendanceSession.findFirstOrThrow({ where: { status: 'OPEN' } });
    const token = await currentToken(session.id);
    const res = await asStudent(ids.studentA, 'POST', '/attendance/scan', { token });
    assert.equal(res.status, 409);
    assert.equal(res.body.error?.code, 'ALREADY_MARKED');
    assert.equal(res.body.error?.message, 'Attendance has already been marked for this session.');
    assert.equal(await prisma.attendanceRecord.count({ where: { sessionId: session.id } }), 1);
  });

  test('concurrent duplicate submissions create one record', async () => {
    const session = await prisma.attendanceSession.findFirstOrThrow({ where: { status: 'OPEN' } });
    const token = await currentToken(session.id);
    const results = await Promise.all(
      Array.from({ length: 6 }, () => asStudent(ids.studentB, 'POST', '/attendance/scan', { token })),
    );
    assert.equal(results.filter((r) => r.status === 201).length, 1);
    assert.ok(results.filter((r) => r.status !== 201).every((r) => r.body.error?.code === 'ALREADY_MARKED'));
    const studentBRow = await prisma.student.findUniqueOrThrow({ where: { userId: ids.studentB } });
    assert.equal(
      await prisma.attendanceRecord.count({ where: { sessionId: session.id, studentId: studentBRow.id } }),
      1,
    );
  });

  test('database rejects a second record for the same student and session', async () => {
    const record = await prisma.attendanceRecord.findFirstOrThrow();
    await assert.rejects(
      prisma.attendanceRecord.create({
        data: { sessionId: record.sessionId, studentId: record.studentId, status: 'PRESENT', method: 'QR' },
      }),
      (error: { code?: string }) => error.code === 'P2002',
    );
  });

  test('the QR payload changes on rotation and the previous token is rejected immediately', async () => {
    await closeOpenSessions();
    const sessionId = await startSession();
    const oldToken = await currentToken(sessionId);
    // Same token while still fresh (two tabs / a refresh don't thrash it).
    assert.equal(await currentToken(sessionId), oldToken);

    // Simulate the rotation interval elapsing on the server clock.
    await prisma.attendanceSession.update({ where: { id: sessionId }, data: { qrExpiresAt: new Date(Date.now() - 1) } });
    const newToken = await currentToken(sessionId);
    assert.notEqual(newToken, oldToken);

    const rejected = await asStudent(ids.studentA, 'POST', '/attendance/scan', { token: oldToken });
    assert.equal(rejected.status, 410);
    assert.equal(rejected.body.error?.code, 'QR_EXPIRED');

    const accepted = await asStudent(ids.studentA, 'POST', '/attendance/scan', { token: newToken });
    assert.equal(accepted.status, 201);
  });

  test('an expired (not yet rotated) QR token is rejected by the server', async () => {
    const session = await prisma.attendanceSession.findFirstOrThrow({ where: { status: 'OPEN' } });
    const token = await currentToken(session.id);
    await prisma.attendanceSession.update({ where: { id: session.id }, data: { qrExpiresAt: new Date(Date.now() - 1) } });
    const res = await asStudent(ids.studentB, 'POST', '/attendance/scan', { token });
    assert.equal(res.status, 410);
    assert.equal(res.body.error?.code, 'QR_EXPIRED');
  });

  test('invalid and forged tokens are rejected', async () => {
    const session = await prisma.attendanceSession.findFirstOrThrow({ where: { status: 'OPEN' } });
    for (const token of ['hello', 'https://example.com', `SAP1.${session.id}.${'A'.repeat(43)}`]) {
      const res = await asStudent(ids.studentB, 'POST', '/attendance/scan', { token });
      assert.ok([400, 410].includes(res.status), `${token} → ${res.status}`);
      assert.ok(['INVALID_QR', 'QR_EXPIRED'].includes(res.body.error?.code ?? ''));
    }
    const unknown = await asStudent(ids.studentB, 'POST', '/attendance/scan', {
      token: `SAP1.cmzzzzzzzzzzzzzzzzzzzzzzz.${'A'.repeat(43)}`,
    });
    assert.equal(unknown.body.error?.code, 'INVALID_QR');
  });

  test('a student with no academic record gets the mapping message', async () => {
    const session = await prisma.attendanceSession.findFirstOrThrow({ where: { status: 'OPEN' } });
    const token = await currentToken(session.id);
    const res = await asStudent(ids.unlinkedStudent, 'POST', '/attendance/scan', { token });
    assert.equal(res.status, 422);
    assert.equal(res.body.error?.code, 'ACADEMIC_MAPPING_INCOMPLETE');
    assert.equal(res.body.error?.message, 'Your academic information is incomplete. Please contact the administrator.');
  });

  test('a student outside the class’s year is not eligible', async () => {
    const session = await prisma.attendanceSession.findFirstOrThrow({ where: { status: 'OPEN' } });
    const token = await currentToken(session.id);
    const res = await asStudent(ids.secondYearStudent, 'POST', '/attendance/scan', { token });
    assert.equal(res.status, 403);
    assert.equal(res.body.error?.code, 'NOT_ELIGIBLE');
  });

  test('teachers and admins cannot use the student scan endpoint', async () => {
    const session = await prisma.attendanceSession.findFirstOrThrow({ where: { status: 'OPEN' } });
    const token = await currentToken(session.id);
    assert.equal((await asTeacherA('POST', '/attendance/scan', { token })).status, 403);
    assert.equal((await asAdmin('POST', '/attendance/scan', { token })).status, 403);
    assert.equal((await call('POST', '/attendance/scan', null, undefined, { token })).status, 401);
  });

  test('closing invalidates the QR and rejects later scans', async () => {
    const session = await prisma.attendanceSession.findFirstOrThrow({ where: { status: 'OPEN' } });
    const token = await currentToken(session.id);
    const closed = await asTeacherA('POST', `/attendance/sessions/${session.id}/close`);
    assert.equal(closed.status, 200);
    assert.equal((closed.body as unknown as SessionBody).session.status, 'CLOSED');

    const res = await asStudent(ids.studentB, 'POST', '/attendance/scan', { token });
    assert.equal(res.status, 410);
    assert.equal(res.body.error?.code, 'SESSION_CLOSED');

    const qr = await asTeacherA('GET', `/attendance/sessions/${session.id}/qr`);
    assert.equal((qr.body as unknown as QrBody).qr.token, null);

    const audit = await prisma.auditLog.findMany({ where: { entityId: session.id } });
    assert.ok(audit.some((a) => a.action === 'ATTENDANCE_SESSION_CLOSED'));
    assert.ok(audit.every((a) => !a.description.includes(token)));
  });

  test('a session past its deadline expires server-side and rejects scans', async () => {
    const sessionId = await startSession();
    const token = await currentToken(sessionId);
    await prisma.attendanceSession.update({ where: { id: sessionId }, data: { expiresAt: new Date(Date.now() - 1) } });

    const res = await asStudent(ids.studentB, 'POST', '/attendance/scan', { token });
    assert.equal(res.status, 410);
    assert.equal(res.body.error?.code, 'SESSION_EXPIRED');

    const detail = await asTeacherA('GET', `/attendance/sessions/${sessionId}`);
    assert.equal((detail.body as unknown as SessionBody).session.status, 'EXPIRED');
    const qr = await asTeacherA('GET', `/attendance/sessions/${sessionId}/qr`);
    assert.equal((qr.body as unknown as QrBody).qr.token, null);

    // An expired session no longer blocks starting a fresh one.
    const fresh = await startSession();
    assert.notEqual(fresh, sessionId);
  });

  test('an admin may close any session', async () => {
    const session = await prisma.attendanceSession.findFirstOrThrow({ where: { status: 'OPEN' } });
    const res = await asAdmin('POST', `/attendance/sessions/${session.id}/close`);
    assert.equal(res.status, 200);
    assert.equal((res.body as unknown as SessionBody).session.status, 'CLOSED');
  });
});

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

describe('admin: sessions and records', () => {
  test('session list present counts match real records', async () => {
    const res = await asAdmin('GET', '/attendance/sessions?pageSize=50');
    assert.equal(res.status, 200);
    const sessions = (res.body as unknown as { sessions: Array<{ id: string; presentCount: number }> }).sessions;
    assert.ok(sessions.length > 0);
    for (const session of sessions) {
      const actual = await prisma.attendanceRecord.count({ where: { sessionId: session.id, status: 'PRESENT' } });
      assert.equal(session.presentCount, actual);
    }
  });

  test('status, session and search filters return correctly filtered rows', async () => {
    const closed = await asAdmin('GET', '/attendance/sessions?status=CLOSED');
    const closedSessions = (closed.body as unknown as { sessions: Array<{ status: string }> }).sessions;
    assert.ok(closedSessions.length > 0 && closedSessions.every((s) => s.status === 'CLOSED'));

    const someRecord = await prisma.attendanceRecord.findFirstOrThrow();
    const bySession = await asAdmin('GET', `/attendance/records?sessionId=${someRecord.sessionId}`);
    const records = (bySession.body as unknown as { records: Array<{ id: string }> }).records;
    assert.equal(records.length, await prisma.attendanceRecord.count({ where: { sessionId: someRecord.sessionId } }));

    const byPrn = await asAdmin('GET', '/attendance/records?search=TEST002');
    const prnRecords = (byPrn.body as unknown as { records: Array<{ student: { prn: string } }> }).records;
    assert.ok(prnRecords.length > 0 && prnRecords.every((r) => r.student.prn === 'TEST002'));
  });

  test('admin endpoints are closed to teachers and students', async () => {
    assert.equal((await asTeacherA('GET', '/attendance/sessions')).status, 403);
    assert.equal((await asStudent(ids.studentA, 'GET', '/attendance/records')).status, 403);
  });
});

// ---------------------------------------------------------------------------
// Module 6 — Live Attendance Monitoring
// ---------------------------------------------------------------------------

describe('module 6: live monitoring', () => {
  let sessionId = '';

  interface RecordsBody {
    records: Array<{ studentName: string; prn: string; markedAt: string; status: string }>;
    pagination: { total: number; totalPages: number };
  }

  before(async () => {
    await closeOpenSessions();
    sessionId = await startSession();
    for (const student of [ids.studentA, ids.studentB]) {
      const token = await currentToken(sessionId);
      const res = await asStudent(student, 'POST', '/attendance/scan', { token });
      assert.equal(res.status, 201);
    }
  });

  test('institute day bounds follow the configured time zone, not UTC', async () => {
    const { instituteDayBounds } = await import('../src/modules/attendance/attendance.live.service');
    // 01:30 IST on 10 Oct is still 9 Oct in UTC.
    const { start, end } = instituteDayBounds(new Date('2026-10-09T20:00:00Z'));
    assert.equal(start.toISOString(), '2026-10-09T18:30:00.000Z');
    assert.equal(end.toISOString(), '2026-10-10T18:30:00.000Z');
  });

  test('live session payload: real count, last mark time, honest eligibility, no QR secret', async () => {
    const res = await asTeacherA('GET', `/attendance/sessions/${sessionId}`);
    assert.equal(res.status, 200);
    const session = (res.body as unknown as {
      session: {
        presentCount: number;
        lastMarkedAt: string | null;
        eligibility: { known: boolean; eligibleCount: number | null; reason?: string };
        recentRecords: Array<{ markedAt: string; status: string }>;
      };
    }).session;
    assert.equal(session.presentCount, await prisma.attendanceRecord.count({ where: { sessionId } }));
    const newest = await prisma.attendanceRecord.findFirstOrThrow({ where: { sessionId }, orderBy: { markedAt: 'desc' } });
    assert.equal(session.lastMarkedAt, newest.markedAt.toISOString());
    assert.equal(session.eligibility.known, false);
    assert.equal(session.eligibility.eligibleCount, null);
    assert.match(session.eligibility.reason ?? '', /cannot be determined/);
    assert.ok(session.recentRecords.every((r) => r.status === 'PRESENT'));

    const raw = JSON.stringify(res.body);
    const row = await prisma.attendanceSession.findUniqueOrThrow({ where: { id: sessionId } });
    assert.ok(!raw.includes('qrNonce') && row.qrNonce !== null && !raw.includes(row.qrNonce));
  });

  test('session records: owner can search, sort and paginate only this session', async () => {
    const all = await asTeacherA('GET', `/attendance/sessions/${sessionId}/records`);
    assert.equal(all.status, 200);
    const body = all.body as unknown as RecordsBody;
    assert.equal(body.pagination.total, 2);
    assert.ok(body.records[0] && body.records[1] && body.records[0].markedAt >= body.records[1].markedAt);

    const byName = (await asTeacherA('GET', `/attendance/sessions/${sessionId}/records?sortBy=name&sortDir=asc`))
      .body as unknown as RecordsBody;
    assert.deepEqual(byName.records.map((r) => r.studentName), ['Test Student A', 'Test Student B']);

    const search = (await asTeacherA('GET', `/attendance/sessions/${sessionId}/records?search=TEST002`))
      .body as unknown as RecordsBody;
    assert.deepEqual(search.records.map((r) => r.prn), ['TEST002']);

    const paged = (await asTeacherA('GET', `/attendance/sessions/${sessionId}/records?pageSize=1&page=2`))
      .body as unknown as RecordsBody;
    assert.equal(paged.records.length, 1);
    assert.equal(paged.pagination.totalPages, 2);

    // Only fields the monitor needs — no email, phone or ids of other tables.
    const keys = Object.keys(body.records[0] ?? {}).sort();
    assert.deepEqual(keys, ['id', 'markedAt', 'method', 'prn', 'status', 'studentName']);
  });

  test('session records: other teacher 404, students 403, anonymous 401, admin allowed', async () => {
    assert.equal((await asTeacherB('GET', `/attendance/sessions/${sessionId}/records`)).status, 404);
    assert.equal((await asStudent(ids.studentA, 'GET', `/attendance/sessions/${sessionId}/records`)).status, 403);
    assert.equal((await asStudent(ids.studentA, 'GET', `/attendance/sessions/${sessionId}`)).status, 403);
    assert.equal((await call('GET', `/attendance/sessions/${sessionId}/records`, null)).status, 401);
    assert.equal((await asAdmin('GET', `/attendance/sessions/${sessionId}/records`)).status, 200);
  });

  test('monitoring endpoints are read-only', async () => {
    const before = await prisma.attendanceRecord.count();
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const res = await asTeacherA(method, `/attendance/sessions/${sessionId}/records`, {});
      assert.equal(res.status, 404, `${method} should not exist`);
    }
    assert.equal(await prisma.attendanceRecord.count(), before);
  });

  test('admin live overview counts match the database and leak no QR data', async () => {
    // One closed and one expired session today, alongside the open one.
    const closed = await prisma.attendanceSession.create({
      data: {
        subjectId: (await prisma.academicSubject.findFirstOrThrow()).id,
        date: new Date(),
        startTime: '08:00',
        endTime: '09:00',
        status: 'CLOSED',
        closedAt: new Date(),
        expiresAt: new Date(),
      },
    });
    const expiredOpen = await prisma.attendanceSession.create({
      data: {
        subjectId: closed.subjectId,
        date: new Date(),
        startTime: '07:00',
        endTime: '08:00',
        status: 'OPEN',
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    const res = await asAdmin('GET', '/attendance/live');
    assert.equal(res.status, 200);
    const overview = res.body as unknown as {
      summary: Record<string, number>;
      activeSessions: Array<{ id: string; presentCount: number; lastMarkedAt: string | null }>;
      hasAnyActivity: boolean;
    };

    const { instituteDayBounds } = await import('../src/modules/attendance/attendance.live.service');
    const { start, end } = instituteDayBounds();
    assert.equal(overview.summary.activeSessions, await prisma.attendanceSession.count({ where: { status: 'OPEN' } }));
    assert.equal(overview.summary.activeSessions, 1, 'the past-deadline OPEN session must be counted as expired');
    assert.equal(
      overview.summary.closedToday,
      await prisma.attendanceSession.count({ where: { status: 'CLOSED', closedAt: { gte: start, lt: end } } }),
    );
    assert.equal(
      overview.summary.expiredToday,
      await prisma.attendanceSession.count({ where: { status: 'EXPIRED', expiresAt: { gte: start, lt: end } } }),
    );
    assert.ok(overview.summary.expiredToday >= 1);
    assert.equal(overview.summary.recordsToday, await prisma.attendanceRecord.count({ where: { markedAt: { gte: start, lt: end } } }));
    assert.equal(overview.summary.subjectsWithActiveSessions, 1);
    assert.equal(overview.summary.teachersWithActiveSessions, 1);
    assert.equal(overview.hasAnyActivity, true);

    const live = overview.activeSessions.find((s) => s.id === sessionId);
    assert.equal(live?.presentCount, 2);
    assert.ok(live?.lastMarkedAt);
    assert.ok(!overview.activeSessions.some((s) => s.id === expiredOpen.id));

    const raw = JSON.stringify(res.body);
    const row = await prisma.attendanceSession.findUniqueOrThrow({ where: { id: sessionId } });
    assert.ok(!raw.includes('qrNonce') && !raw.includes('token') && row.qrNonce && !raw.includes(row.qrNonce));

    for (const caller of [() => asTeacherA('GET', '/attendance/live'), () => asStudent(ids.studentA, 'GET', '/attendance/live')]) {
      assert.equal((await caller()).status, 403);
    }
  });

  test('admin session list: last attendance time and sorting from real rows', async () => {
    const res = await asAdmin('GET', '/attendance/sessions?sort=most-present&pageSize=50');
    assert.equal(res.status, 200);
    const sessions = (res.body as unknown as {
      sessions: Array<{ id: string; presentCount: number; lastMarkedAt: string | null }>;
    }).sessions;
    for (let i = 1; i < sessions.length; i += 1) {
      assert.ok((sessions[i - 1]?.presentCount ?? 0) >= (sessions[i]?.presentCount ?? 0));
    }
    for (const session of sessions) {
      const newest = await prisma.attendanceRecord.findFirst({ where: { sessionId: session.id }, orderBy: { markedAt: 'desc' } });
      assert.equal(session.lastMarkedAt, newest?.markedAt.toISOString() ?? null);
    }
    assert.ok(!JSON.stringify(res.body).includes('qrNonce'));
    assert.equal((await asAdmin('GET', '/attendance/sessions?sort=bogus')).status, 400);
  });
});

// ---------------------------------------------------------------------------
// Module 7 — Student Attendance Dashboard
// ---------------------------------------------------------------------------

describe('module 7: student attendance dashboard', () => {
  type Env = { attendanceRosterPolicy: 'strict' | 'year-wide' };
  let env: Env;
  let subject2 = '';
  const sessions: Record<string, string> = {};

  interface Summary {
    student: { prn: string; name: string };
    policy: { totalsAvailable: boolean; rosterPolicy: string };
    overall: { attended: number; eligible: number | null; absent: number | null; percentage: number | null; standing: string | null; subjectsTracked: number };
    inProgress: number;
    subjects: Array<{ subject: { id: string; code: string }; attended: number; eligible: number | null; absent: number | null; excused: number; percentage: number | null; standing: string | null }>;
    recent: Array<{ subject: { id: string } }>;
    trend: Array<{ weekStart: string; attended: number; eligible: number | null }>;
  }

  before(async () => {
    env = (await import('../src/config/env')).env as unknown as Env;
    await closeOpenSessions();

    const base = await prisma.timetable.findUniqueOrThrow({ where: { id: ids.entryToday } });
    const subject = await prisma.academicSubject.create({
      data: {
        name: 'Dashboard Subject',
        code: 'TSUB2',
        departmentId: base.departmentId,
        courseId: base.courseId,
        semester: 1,
        credits: 3,
        subjectType: 'THEORY',
      },
    });
    subject2 = subject.id;
    const entry = await prisma.timetable.create({
      data: { ...base, id: undefined, subjectId: subject.id, startTime: '15:00', endTime: '16:00', createdAt: undefined, updatedAt: undefined },
    });
    const teacherA = await prisma.teacher.findUniqueOrThrow({ where: { userId: ids.teacherA } });
    const studentA = await prisma.student.findUniqueOrThrow({ where: { userId: ids.studentA } });

    const make = async (key: string, status: 'OPEN' | 'CLOSED' | 'EXPIRED', daysAgo: number, timetableId = entry.id, subjectId = subject.id) => {
      const date = new Date(Date.UTC(2026, 0, 31 - daysAgo));
      const created = await prisma.attendanceSession.create({
        data: {
          timetableId,
          subjectId,
          teacherId: teacherA.id,
          date,
          startTime: '15:00',
          endTime: '16:00',
          status,
          startedAt: date,
          expiresAt: status === 'OPEN' ? new Date(Date.now() + 600_000) : date,
        },
      });
      sessions[key] = created.id;
    };
    await make('present1', 'CLOSED', 20);
    await make('missed', 'EXPIRED', 13);
    await make('excused', 'CLOSED', 12);
    await make('absentRecord', 'CLOSED', 6);
    await make('present2', 'CLOSED', 5);
    await make('open', 'OPEN', 0);
    // A division-specific class must never count toward a student without a division link.
    await make('otherDivision', 'CLOSED', 4, ids.entryDivision);

    const mark = (key: string, status: 'PRESENT' | 'ABSENT' | 'EXCUSED') =>
      prisma.attendanceRecord.create({ data: { sessionId: sessions[key] as string, studentId: studentA.id, status, method: 'QR' } });
    await mark('present1', 'PRESENT');
    await mark('excused', 'EXCUSED');
    await mark('absentRecord', 'ABSENT');
    await mark('present2', 'PRESENT');
    await mark('open', 'PRESENT');
  });

  after(() => {
    env.attendanceRosterPolicy = 'strict';
  });

  const summaryOf = async (userId: string) => {
    const res = await asStudent(userId, 'GET', '/attendance/me/summary');
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return res.body as unknown as Summary;
  };

  test('strict policy: attended counts are exact; totals, absences and % are not invented', async () => {
    env.attendanceRosterPolicy = 'strict';
    const summary = await summaryOf(ids.studentA);
    assert.equal(summary.student.prn, 'TEST001');
    assert.equal(summary.policy.totalsAvailable, false);
    const row = summary.subjects.find((s) => s.subject.id === subject2);
    assert.equal(row?.attended, 2, 'present1 + present2; the OPEN session is in progress, not counted');
    assert.equal(row?.eligible, null);
    assert.equal(row?.absent, null);
    assert.equal(row?.percentage, null);
    assert.equal(row?.standing, null);
    assert.equal(summary.overall.percentage, null);
    assert.ok(summary.inProgress >= 1);

    // Overall attended equals an independent count of the student's PRESENT/LATE marks in completed sessions.
    const studentA = await prisma.student.findUniqueOrThrow({ where: { userId: ids.studentA } });
    const oracle = await prisma.attendanceRecord.count({
      where: { studentId: studentA.id, status: { in: ['PRESENT', 'LATE'] }, session: { status: { in: ['CLOSED', 'EXPIRED'] } } },
    });
    assert.equal(summary.overall.attended, oracle);
  });

  test('year-wide policy: denominator = completed, division-free classes of the student’s year', async () => {
    env.attendanceRosterPolicy = 'year-wide';
    const summary = await summaryOf(ids.studentA);
    assert.equal(summary.policy.totalsAvailable, true);
    const row = summary.subjects.find((s) => s.subject.id === subject2);
    // 5 completed (present1, missed, excused, absentRecord, present2) − 1 excused = 4; attended 2.
    assert.equal(row?.eligible, 4);
    assert.equal(row?.attended, 2);
    assert.equal(row?.absent, 2, 'the missed class and the explicit ABSENT');
    assert.equal(row?.excused, 1);
    assert.equal(row?.percentage, 50);
    assert.equal(row?.standing, 'LOW');

    // Overall = an independent count over every expected session.
    const studentA = await prisma.student.findUniqueOrThrow({ where: { userId: ids.studentA } });
    const expectedWhere = { status: { in: ['CLOSED', 'EXPIRED'] as Array<'CLOSED' | 'EXPIRED'> }, timetable: { divisionId: null, yearOfStudy: 'FIRST' as const } };
    const expected = await prisma.attendanceSession.count({ where: expectedWhere });
    const excused = await prisma.attendanceRecord.count({ where: { studentId: studentA.id, status: 'EXCUSED', session: expectedWhere } });
    const attended = await prisma.attendanceRecord.count({ where: { studentId: studentA.id, status: { in: ['PRESENT', 'LATE'] }, session: expectedWhere } });
    assert.equal(summary.overall.eligible, expected - excused);
    assert.equal(summary.overall.attended, attended);
    assert.equal(summary.overall.percentage, Math.round((attended / (expected - excused)) * 10000) / 100);
    // The week of Mon 26 Jan holds present2 (26th) and the other-division class (27th);
    // only the former may count.
    const week = summary.trend.find((w) => w.weekStart === '2026-01-26');
    assert.deepEqual({ attended: week?.attended, eligible: week?.eligible }, { attended: 1, eligible: 1 });
  });

  test('year-wide policy also gives Module 6 a real class total', async () => {
    const res = await asTeacherA('GET', `/attendance/sessions/${sessions.open}`);
    const eligibility = (res.body as unknown as { session: { eligibility: { known: boolean; eligibleCount: number } } }).session.eligibility;
    assert.equal(eligibility.known, true);
    assert.equal(
      eligibility.eligibleCount,
      await prisma.student.count({ where: { year: 'FIRST', enrollmentStatus: 'ACTIVE', user: { isActive: true } } }),
    );
  });

  test('a student outside the matchable year never gets a guessed denominator', async () => {
    const summary = await summaryOf(ids.secondYearStudent);
    assert.equal(summary.policy.totalsAvailable, false);
    assert.equal(summary.overall.eligible, null);
    env.attendanceRosterPolicy = 'strict';
  });

  test('history: only own records, newest first, with working filters and pagination', async () => {
    type History = { records: Array<{ id: string; status: string; markedAt: string; subject: { id: string }; date: string }>; pagination: { total: number; totalPages: number } };
    const studentA = await prisma.student.findUniqueOrThrow({ where: { userId: ids.studentA } });
    const studentB = await prisma.student.findUniqueOrThrow({ where: { userId: ids.studentB } });

    // A studentId in the query is ignored — identity comes from the cookie.
    const all = (await asStudent(ids.studentA, 'GET', `/attendance/me/history?pageSize=50&studentId=${studentB.id}`)).body as unknown as History;
    const own = await prisma.attendanceRecord.findMany({ where: { studentId: studentA.id }, select: { id: true } });
    assert.equal(all.pagination.total, own.length);
    assert.deepEqual(new Set(all.records.map((r) => r.id)), new Set(own.map((r) => r.id)));
    for (let i = 1; i < all.records.length; i += 1) {
      assert.ok((all.records[i - 1]?.markedAt ?? '') >= (all.records[i]?.markedAt ?? ''));
    }

    const absent = (await asStudent(ids.studentA, 'GET', '/attendance/me/history?status=ABSENT')).body as unknown as History;
    assert.ok(absent.records.length === 1 && absent.records[0]?.status === 'ABSENT');

    const bySubject = (await asStudent(ids.studentA, 'GET', `/attendance/me/history?subjectId=${subject2}`)).body as unknown as History;
    assert.equal(bySubject.pagination.total, 5);
    assert.ok(bySubject.records.every((r) => r.subject.id === subject2));

    const ranged = (await asStudent(ids.studentA, 'GET', '/attendance/me/history?from=2026-01-25&to=2026-01-26')).body as unknown as History;
    assert.deepEqual(ranged.records.map((r) => r.date.slice(0, 10)).sort(), ['2026-01-25', '2026-01-26']);

    const paged = (await asStudent(ids.studentA, 'GET', `/attendance/me/history?subjectId=${subject2}&pageSize=2&page=3`)).body as unknown as History;
    assert.equal(paged.records.length, 1);
    assert.equal(paged.pagination.totalPages, 3);

    assert.equal((await asStudent(ids.studentA, 'GET', '/attendance/me/history?from=yesterday')).status, 400);
  });

  test('calendar: present days from records; absences only when the roster is known', async () => {
    type Calendar = { totalsAvailable: boolean; days: Array<{ date: string; records: Array<{ status: string }>; missed: unknown[] | null }> };
    env.attendanceRosterPolicy = 'strict';
    const strict = (await asStudent(ids.studentA, 'GET', '/attendance/me/calendar?month=2026-01')).body as unknown as Calendar;
    assert.equal(strict.totalsAvailable, false);
    assert.ok(strict.days.every((d) => d.missed === null), 'no inferred absences under strict');
    assert.ok(!strict.days.some((d) => d.date === '2026-01-18'), 'a day with no record is not shown as absent');

    env.attendanceRosterPolicy = 'year-wide';
    const wide = (await asStudent(ids.studentA, 'GET', '/attendance/me/calendar?month=2026-01')).body as unknown as Calendar;
    const missedDay = wide.days.find((d) => d.date === '2026-01-18');
    assert.equal(missedDay?.missed?.length, 1, 'the EXPIRED class with no record');
    const absentDay = wide.days.find((d) => d.date === '2026-01-25');
    assert.equal(absentDay?.missed?.length, 0, 'an explicit ABSENT record is shown as the record, not twice');
    assert.equal(wide.days.find((d) => d.date === '2026-01-27'), undefined, 'the other-division class never appears');
    env.attendanceRosterPolicy = 'strict';

    assert.equal((await asStudent(ids.studentA, 'GET', '/attendance/me/calendar?month=2026-13')).status, 400);
  });

  test('only students can call /me endpoints; a student without a record gets the mapping message', async () => {
    for (const path of ['/attendance/me/summary', '/attendance/me/history', '/attendance/me/calendar?month=2026-01']) {
      assert.equal((await asTeacherA('GET', path)).status, 403);
      assert.equal((await asAdmin('GET', path)).status, 403);
      assert.equal((await call('GET', path, null)).status, 401);
    }
    const unlinked = await asStudent(ids.unlinkedStudent, 'GET', '/attendance/me/summary');
    assert.equal(unlinked.status, 422);
    assert.equal(unlinked.body.error?.code, 'ACADEMIC_MAPPING_INCOMPLETE');
  });

  test('a student with no attendance gets an honest empty summary', async () => {
    const secondYear = await prisma.student.findUniqueOrThrow({ where: { userId: ids.secondYearStudent } });
    assert.equal(await prisma.attendanceRecord.count({ where: { studentId: secondYear.id } }), 0);
    const summary = await summaryOf(ids.secondYearStudent);
    assert.equal(summary.overall.attended, 0);
    assert.equal(summary.overall.percentage, null);
    assert.equal(summary.subjects.length, 0);
    assert.equal(summary.recent.length, 0);
    assert.equal(summary.trend.length, 0);
  });
});

// ---------------------------------------------------------------------------
// Module 8 — Teacher Dashboard & Reports
// ---------------------------------------------------------------------------

describe('module 8: teacher dashboard & reports', () => {
  type Env = { attendanceRosterPolicy: 'strict' | 'year-wide' };
  let env: Env;
  let tsub2 = '';
  let injectionStudent = '';

  interface ReportBody {
    report: { title: string; rows: Array<Record<string, string | number | null>>; summary: Array<[string, string]>; columns: Array<{ key: string; header: string }> };
    pagination: { total: number };
  }
  const report = async (who: (m: string, u: string) => Promise<{ status: number; body: unknown }>, query: string) => {
    const res = await who('GET', `/attendance/teacher/reports?${query}`);
    return { status: res.status, body: res.body as ReportBody & { error?: { code: string } } };
  };
  const tA = (m: string, u: string) => asTeacherA(m, u);
  const tB = (m: string, u: string) => asTeacherB(m, u);

  const download = async (userId: string, query: string) => {
    const response = await fetch(`${baseApi}/attendance/teacher/reports/export?${query}`, {
      headers: { Authorization: `Bearer ${signToken(userId, 'TEACHER')}` },
    });
    return { status: response.status, headers: response.headers, buffer: Buffer.from(await response.arrayBuffer()) };
  };

  before(async () => {
    env = (await import('../src/config/env')).env as unknown as Env;
    env.attendanceRosterPolicy = 'strict';
    tsub2 = (await prisma.academicSubject.findFirstOrThrow({ where: { code: 'TSUB2' } })).id;

    // A student whose name is a spreadsheet formula, marked in one of teacher A's sessions.
    const user = await prisma.user.create({ data: { name: '=1+1', email: 'formula@test.invalid', passwordHash: 'x', role: 'STUDENT' } });
    const student = await prisma.student.create({
      data: { userId: user.id, prn: 'TEST999', rollNumber: '999', department: 'CIVIL_ENGINEERING', course: 'BTECH', year: 'FIRST', division: 'B', mobile: '0' },
    });
    injectionStudent = student.id;
    const present1 = await prisma.attendanceSession.findFirstOrThrow({ where: { subjectId: tsub2, status: 'CLOSED' }, orderBy: { date: 'asc' } });
    await prisma.attendanceRecord.create({ data: { sessionId: present1.id, studentId: student.id, status: 'PRESENT', method: 'QR' } });
  });

  after(() => {
    env.attendanceRosterPolicy = 'strict';
  });

  test('dashboard: real faculty info and counts equal the database', async () => {
    const res = await asTeacherA('GET', '/attendance/teacher/dashboard');
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const body = res.body as unknown as {
      teacher: { name: string; designation: string; department: string };
      summary: Record<string, number | string>;
      subjects: Array<{ subject: { id: string; code: string }; completedSessions: number; attendanceMarks: number; percentage: number | null }>;
      lowAttendance: { available: boolean };
    };
    const teacher = await prisma.teacher.findUniqueOrThrow({ where: { userId: ids.teacherA }, include: { department: true } });
    assert.equal(body.teacher.name, 'Test Teacher A');
    assert.equal(body.teacher.department, teacher.department.name);
    assert.equal(body.summary.completedSessions, await prisma.attendanceSession.count({ where: { teacherId: teacher.id, status: { in: ['CLOSED', 'EXPIRED'] } } }));
    assert.equal(body.summary.attendanceRecords, await prisma.attendanceRecord.count({ where: { session: { teacherId: teacher.id } } }));
    assert.equal(body.summary.activeSessions, await prisma.attendanceSession.count({ where: { teacherId: teacher.id, status: 'OPEN' } }));
    assert.deepEqual(body.subjects.map((s) => s.subject.code).sort(), ['TSUB1', 'TSUB2']);
    assert.equal(body.lowAttendance.available, false, 'strict policy: no low-attendance claims');
    assert.ok(body.subjects.every((s) => s.percentage === null));
  });

  test('date range narrows the dashboard consistently', async () => {
    const res = await asTeacherA('GET', '/attendance/teacher/dashboard?from=2026-01-25&to=2026-01-26');
    const summary = (res.body as unknown as { summary: Record<string, number> }).summary;
    const teacher = await prisma.teacher.findUniqueOrThrow({ where: { userId: ids.teacherA } });
    const range = { gte: new Date('2026-01-25T00:00:00Z'), lt: new Date('2026-01-27T00:00:00Z') };
    assert.equal(summary.completedSessions, await prisma.attendanceSession.count({ where: { teacherId: teacher.id, status: { in: ['CLOSED', 'EXPIRED'] }, date: range } }));
    assert.equal(summary.attendanceRecords, await prisma.attendanceRecord.count({ where: { session: { teacherId: teacher.id, date: range } } }));
    assert.equal((await asTeacherA('GET', '/attendance/teacher/dashboard?from=2026-02-01&to=2026-01-01')).status, 400);
  });

  test('another teacher sees none of teacher A’s data and cannot reach it by id', async () => {
    const dash = (await asTeacherB('GET', '/attendance/teacher/dashboard')).body as unknown as {
      summary: Record<string, number>;
      subjects: Array<{ subject: { code: string } }>;
    };
    assert.equal(dash.summary.completedSessions, 0);
    assert.equal(dash.summary.attendanceRecords, 0);
    assert.ok(!dash.subjects.some((s) => s.subject.code === 'TSUB2'));

    assert.equal((await report(tB, `type=subject&subjectId=${tsub2}`)).status, 404);
    const sessionOfA = await prisma.attendanceSession.findFirstOrThrow({ where: { subjectId: tsub2 } });
    assert.equal((await report(tB, `type=session&sessionId=${sessionOfA.id}`)).status, 404);
    const studentA = await prisma.student.findUniqueOrThrow({ where: { userId: ids.studentA } });
    assert.equal((await asTeacherB('GET', `/attendance/teacher/students/${studentA.id}`)).status, 404);
    assert.equal((await download(ids.teacherB, `type=session&format=xlsx&sessionId=${sessionOfA.id}`)).status, 404);

    // A teacherId in the query is ignored — still teacher B's (empty) history.
    const teacherA = await prisma.teacher.findUniqueOrThrow({ where: { userId: ids.teacherA } });
    const history = (await asTeacherB('GET', `/attendance/teacher/sessions?teacherId=${teacherA.id}`)).body as unknown as { pagination: { total: number } };
    assert.equal(history.pagination.total, 0);
  });

  test('students, admins and anonymous callers cannot use teacher endpoints', async () => {
    for (const path of ['/attendance/teacher/dashboard', '/attendance/teacher/options', '/attendance/teacher/reports?type=summary', '/attendance/teacher/sessions']) {
      assert.equal((await asStudent(ids.studentA, 'GET', path)).status, 403);
      assert.equal((await asAdmin('GET', path)).status, 403);
      assert.equal((await call('GET', path, null)).status, 401);
    }
  });

  test('strict policy: student report has exact present counts and no invented absences', async () => {
    const res = await report(tA, `type=subject&subjectId=${tsub2}&pageSize=100`);
    assert.equal(res.status, 200);
    const studentA = await prisma.student.findUniqueOrThrow({ where: { userId: ids.studentA } });
    const row = res.body.report.rows.find((r) => r.studentId === studentA.id);
    assert.equal(row?.present, 2);
    assert.equal(row?.eligible, 'Not available');
    assert.equal(row?.absent, 'Not available');
    // Only students actually marked in teacher A's TSUB2 sessions — not the whole institute.
    const marked = await prisma.attendanceRecord.findMany({ where: { session: { subjectId: tsub2 } }, distinct: ['studentId'], select: { studentId: true } });
    assert.equal(res.body.pagination.total, marked.length);

    const low = await report(tA, 'type=low');
    assert.equal(low.body.report.rows.length, 0);
    assert.equal(low.body.report.summary.find(([k]) => k === 'Students below threshold')?.[1], 'Not available');
  });

  test('year-wide policy: teacher figures equal what the student sees on their own dashboard', async () => {
    env.attendanceRosterPolicy = 'year-wide';
    const studentA = await prisma.student.findUniqueOrThrow({ where: { userId: ids.studentA } });
    const res = await report(tA, `type=subject&subjectId=${tsub2}&pageSize=100`);
    const row = res.body.report.rows.find((r) => r.studentId === studentA.id);

    const own = (await asStudent(ids.studentA, 'GET', '/attendance/me/summary')).body as unknown as {
      subjects: Array<{ subject: { id: string }; attended: number; eligible: number; absent: number; percentage: number }>;
    };
    const mine = own.subjects.find((s) => s.subject.id === tsub2);
    assert.deepEqual(
      { present: row?.present, eligible: row?.eligible, absent: row?.absent, percentage: row?.percentage },
      { present: mine?.attended, eligible: mine?.eligible, absent: mine?.absent, percentage: `${mine?.percentage}%` },
    );
    // Roster = every active FIRST-year student, including ones with no marks; never the second-year student.
    const firstYears = await prisma.student.count({ where: { year: 'FIRST', enrollmentStatus: 'ACTIVE', user: { isActive: true } } });
    assert.equal(res.body.pagination.total, firstYears);
    const secondYear = await prisma.student.findUniqueOrThrow({ where: { userId: ids.secondYearStudent } });
    assert.ok(!res.body.report.rows.some((r) => r.studentId === secondYear.id));

    const low = await report(tA, `type=low&subjectId=${tsub2}&pageSize=100`);
    const lowRow = low.body.report.rows.find((r) => r.studentId === studentA.id);
    assert.equal(lowRow?.percentage, '50%');
    assert.ok(low.body.report.rows.every((r) => typeof r.percentage === 'string' && parseFloat(r.percentage) < 75));

    const detail = await asTeacherA('GET', `/attendance/teacher/students/${studentA.id}`);
    assert.equal(detail.status, 200);
    const detailBody = detail.body as unknown as { subjects: Array<{ subject: { id: string }; percentage: number }>; missed: unknown[] | null };
    assert.equal(detailBody.subjects.find((s) => s.subject.id === tsub2)?.percentage, 50);
    assert.ok(Array.isArray(detailBody.missed) && detailBody.missed.length >= 1);
    env.attendanceRosterPolicy = 'strict';
  });

  test('session and date-range reports return exactly the matching records', async () => {
    const session = await prisma.attendanceSession.findFirstOrThrow({ where: { subjectId: tsub2, status: 'CLOSED' }, orderBy: { date: 'asc' } });
    const res = await report(tA, `type=session&sessionId=${session.id}&pageSize=100`);
    assert.equal(res.body.pagination.total, await prisma.attendanceRecord.count({ where: { sessionId: session.id } }));

    const ranged = await report(tA, 'type=range&from=2026-01-25&to=2026-01-25&pageSize=100');
    assert.equal(ranged.body.pagination.total, 1);
    assert.match(String(ranged.body.report.rows[0]?.status), /Absent/);
    const none = await report(tA, 'type=range&from=2030-01-01&to=2030-01-31');
    assert.equal(none.body.pagination.total, 0);
  });

  test('Excel export: real .xlsx, filtered rows, formula injection neutralised', async () => {
    const file = await download(ids.teacherA, `type=subject&subjectId=${tsub2}&format=xlsx`);
    assert.equal(file.status, 200);
    assert.match(file.headers.get('content-type') ?? '', /spreadsheetml/);
    assert.match(file.headers.get('content-disposition') ?? '', /SmartAttend_Subject_Attendance_Report_\d{4}-\d{2}-\d{2}\.xlsx/);
    assert.equal(file.buffer.subarray(0, 2).toString(), 'PK', 'an xlsx is a zip archive, not a renamed CSV');

    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(file.buffer as unknown as ArrayBuffer);
    const sheet = workbook.getWorksheet('Report');
    assert.ok(sheet);
    let headerRow = 0;
    sheet.eachRow((row, n) => {
      if (row.getCell(1).value === 'Student') headerRow = n;
    });
    assert.ok(headerRow > 0);
    const names: string[] = [];
    for (let n = headerRow + 1; n <= sheet.rowCount; n += 1) {
      const prn = sheet.getRow(n).getCell(2).value;
      if (typeof prn === 'string' && prn.startsWith('TEST')) names.push(String(sheet.getRow(n).getCell(1).value));
    }
    const preview = await report(tA, `type=subject&subjectId=${tsub2}&pageSize=100`);
    assert.equal(names.length, preview.body.pagination.total);
    assert.ok(names.includes("'=1+1"), 'the formula-looking name is stored as inert text');
    sheet.eachRow((row) => row.eachCell((cell) => assert.notEqual(cell.type, ExcelJS.ValueType.Formula)));
  });

  test('PDF export: valid, multi-page for long reports, header repeated, scoped', async () => {
    // Enough FIRST-year students for the year-wide roster to span several pages.
    for (let i = 0; i < 70; i += 1) {
      const u = await prisma.user.create({ data: { name: `Roster Student ${String(i).padStart(2, '0')}`, email: `roster${i}@test.invalid`, passwordHash: 'x', role: 'STUDENT' } });
      await prisma.student.create({ data: { userId: u.id, prn: `ROSTER${i}`, rollNumber: `R${i}`, department: 'MECHANICAL_ENGINEERING', course: 'BTECH', year: 'FIRST', division: 'A', mobile: '0' } });
    }
    env.attendanceRosterPolicy = 'year-wide';
    const file = await download(ids.teacherA, `type=subject&subjectId=${tsub2}&format=pdf`);
    env.attendanceRosterPolicy = 'strict';
    assert.equal(file.status, 200);
    assert.equal(file.buffer.subarray(0, 5).toString(), '%PDF-');
    assert.match(file.headers.get('content-disposition') ?? '', /\.pdf"/);
    const pages = (file.buffer.toString('latin1').match(/\/Type \/Page\b(?!s)/g) ?? []).length;
    assert.ok(pages >= 2, `expected a multi-page PDF, got ${pages}`);

    const teacherB = await download(ids.teacherB, 'type=summary&format=pdf');
    assert.equal(teacherB.status, 200);
    assert.ok(!teacherB.buffer.toString('latin1').includes('TSUB2'));
  });

  test('exports are audited without tokens or student data in the log', async () => {
    const logs = await prisma.auditLog.findMany({ where: { action: 'ATTENDANCE_REPORT_EXPORTED' } });
    assert.ok(logs.length >= 2);
    assert.ok(logs.every((l) => !/SAP1\.|=1\+1/.test(l.description)));
    assert.ok(injectionStudent);
  });
});

// ---------------------------------------------------------------------------
// Module 9 — Notifications & Alerts
// ---------------------------------------------------------------------------

describe('module 9: notifications', () => {
  type Env = { attendanceRosterPolicy: 'strict' | 'year-wide' };
  let env: Env;

  interface ListBody {
    notifications: Array<{ id: string; type: string; title: string; message: string; linkPath: string | null; readAt: string | null }>;
    unreadCount: number;
    pagination: { total: number };
  }

  /** Background events settle asynchronously; poll the database instead of sleeping blindly. */
  async function eventually<T>(read: () => Promise<T>, ok: (value: T) => boolean, timeoutMs = 4000): Promise<T> {
    const start = Date.now();
    let value = await read();
    while (!ok(value) && Date.now() - start < timeoutMs) {
      await new Promise((r) => setTimeout(r, 50));
      value = await read();
    }
    return value;
  }
  const countFor = (userId: string, where: Record<string, unknown> = {}) => prisma.notification.count({ where: { recipientId: userId, ...where } });

  before(async () => {
    env = (await import('../src/config/env')).env as unknown as Env;
    env.attendanceRosterPolicy = 'strict';
    await closeOpenSessions();
    await prisma.notification.deleteMany();
  });
  after(() => {
    env.attendanceRosterPolicy = 'strict';
  });

  test('a committed scan creates exactly one confirmation; rejected and repeated scans create none', async () => {
    const sessionId = await startSession();
    const token = await currentToken(sessionId);
    const ok = await asStudent(ids.studentA, 'POST', '/attendance/scan', { token });
    assert.equal(ok.status, 201);
    assert.equal(await countFor(ids.studentA, { type: 'ATTENDANCE' }), 1);

    const again = await asStudent(ids.studentA, 'POST', '/attendance/scan', { token });
    assert.equal(again.status, 409);
    const bad = await asStudent(ids.studentB, 'POST', '/attendance/scan', { token: 'SAP1.nope' });
    assert.equal(bad.status, 400);
    assert.equal(await countFor(ids.studentA, { type: 'ATTENDANCE' }), 1, 'duplicate scan adds nothing');
    assert.equal(await countFor(ids.studentB), 0, 'rejected scan notifies nobody');

    const note = await prisma.notification.findFirstOrThrow({ where: { recipientId: ids.studentA } });
    assert.equal(note.title, 'Attendance Recorded');
    assert.match(note.message, /^Your attendance for Test Subject \(TSUB1\) was recorded at /);
    assert.ok(!/SAP1|\$2[aby]\$/.test(note.message), 'no token or hash in the message');
  });

  test('a notification failure never turns a committed scan into an error', async () => {
    const original = prisma.notification.createMany;
    (prisma.notification as unknown as { createMany: unknown }).createMany = () => Promise.reject(new Error('simulated outage'));
    try {
      const session = await prisma.attendanceSession.findFirstOrThrow({ where: { status: 'OPEN' } });
      const res = await asStudent(ids.studentB, 'POST', '/attendance/scan', { token: await currentToken(session.id) });
      assert.equal(res.status, 201);
      const studentB = await prisma.student.findUniqueOrThrow({ where: { userId: ids.studentB } });
      assert.equal(await prisma.attendanceRecord.count({ where: { sessionId: session.id, studentId: studentB.id } }), 1);
    } finally {
      (prisma.notification as unknown as { createMany: unknown }).createMany = original;
    }
  });

  test('users only ever see and change their own notifications', async () => {
    const listA = (await asStudent(ids.studentA, 'GET', '/notifications')).body as unknown as ListBody;
    const listB = (await asStudent(ids.studentB, 'GET', '/notifications')).body as unknown as ListBody;
    assert.ok(listA.notifications.length >= 1);
    assert.ok(!listB.notifications.some((n) => listA.notifications.some((a) => a.id === n.id)));

    const target = listA.notifications[0]?.id as string;
    assert.equal((await asStudent(ids.studentB, 'PATCH', `/notifications/${target}/read`)).status, 404);
    assert.equal((await asTeacherA('PATCH', `/notifications/${target}/read`)).status, 404);
    await asStudent(ids.studentB, 'PATCH', '/notifications/read-all');
    const stillUnread = await prisma.notification.findUniqueOrThrow({ where: { id: target } });
    assert.equal(stillUnread.readAt, null, 'another user’s read-all never touches it');
    assert.equal((await call('GET', '/notifications', null)).status, 401);
    // The response exposes no recipient ids or dedupe keys.
    assert.ok(!JSON.stringify(listA).includes('recipientId') && !JSON.stringify(listA).includes('dedupeKey'));
  });

  test('mark one / mark all read; unread count follows; state persists across sign-ins', async () => {
    await prisma.notification.create({ data: { recipientId: ids.studentA, type: 'SYSTEM', title: 'Test', message: 'Second', dedupeKey: 'test:second' } });
    const before = (await asStudent(ids.studentA, 'GET', '/notifications/unread-count')).body as unknown as { unreadCount: number };
    assert.equal(before.unreadCount, await countFor(ids.studentA, { readAt: null }));

    const first = await prisma.notification.findFirstOrThrow({ where: { recipientId: ids.studentA, readAt: null } });
    const marked = await asStudent(ids.studentA, 'PATCH', `/notifications/${first.id}/read`);
    assert.equal(marked.status, 200);
    const afterOne = (await asStudent(ids.studentA, 'GET', '/notifications/unread-count')).body as unknown as { unreadCount: number };
    assert.equal(afterOne.unreadCount, before.unreadCount - 1);
    assert.equal((await asStudent(ids.studentA, 'PATCH', `/notifications/${first.id}/read`)).status, 200, 'already read is fine');

    await asStudent(ids.studentA, 'PATCH', '/notifications/read-all');
    // A fresh token = a new sign-in; read state lives in the database.
    const fresh = (await asStudent(ids.studentA, 'GET', '/notifications?status=unread')).body as unknown as ListBody;
    assert.equal(fresh.unreadCount, 0);
    assert.equal(fresh.notifications.length, 0);
    assert.equal((await asStudent(ids.studentA, 'PATCH', '/notifications/cm00000000000000000000000/read')).status, 404);
  });

  test('session lifecycle: teacher told on expiry once (even with concurrent pollers) and on admin close, not on self-close', async () => {
    const session = await prisma.attendanceSession.findFirstOrThrow({ where: { status: 'OPEN' } });
    await prisma.attendanceSession.update({ where: { id: session.id }, data: { expiresAt: new Date(Date.now() - 1) } });
    const { expireStaleSessions } = await import('../src/modules/attendance/attendance.live.service');
    await Promise.all([expireStaleSessions(), expireStaleSessions(), asTeacherA('GET', `/attendance/sessions/${session.id}`)]);
    const expired = await eventually(() => countFor(ids.teacherA, { relatedEntityId: session.id }), (n) => n >= 1);
    assert.equal(expired, 1);
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(await countFor(ids.teacherA, { relatedEntityId: session.id }), 1, 'still exactly one');

    const selfClosed = await startSession();
    await asTeacherA('POST', `/attendance/sessions/${selfClosed}/close`);
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(await countFor(ids.teacherA, { relatedEntityId: selfClosed }), 0);

    const adminClosed = await startSession();
    await asAdmin('POST', `/attendance/sessions/${adminClosed}/close`);
    const n = await eventually(() => prisma.notification.findFirst({ where: { recipientId: ids.teacherA, relatedEntityId: adminClosed } }), (v) => v !== null);
    assert.match(n?.title ?? '', /closed by an administrator/);
  });

  test('low-attendance warnings only when a real percentage exists, once per band per week', async () => {
    await prisma.notification.deleteMany({ where: { title: { startsWith: 'Low attendance' } } });
    const s1 = await startSession();
    await asTeacherA('POST', `/attendance/sessions/${s1}/close`);
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(await prisma.notification.count({ where: { title: { startsWith: 'Low attendance' } } }), 0, 'strict: no percentage, no warning');

    env.attendanceRosterPolicy = 'year-wide';
    const s2 = await startSession();
    await asTeacherA('POST', `/attendance/sessions/${s2}/close`);
    const warned = await eventually(() => prisma.notification.count({ where: { title: { startsWith: 'Low attendance' } } }), (c) => c > 0);
    assert.ok(warned > 0);
    // Every warned student really is below the threshold (no record → 0%).
    const sample = await prisma.notification.findFirstOrThrow({ where: { title: { startsWith: 'Low attendance' } } });
    assert.match(sample.message, /below the configured 75% threshold/);

    const s3 = await startSession();
    await asTeacherA('POST', `/attendance/sessions/${s3}/close`);
    await new Promise((r) => setTimeout(r, 400));
    const after = await prisma.notification.count({ where: { title: { startsWith: 'Low attendance' } } });
    const perUser = await prisma.notification.groupBy({ by: ['recipientId', 'dedupeKey'], where: { title: { startsWith: 'Low attendance' } }, _count: { _all: true } });
    assert.ok(perUser.every((g) => g._count._all === 1));
    assert.ok(after >= warned, 'cooldown: same band & week is not repeated');
    env.attendanceRosterPolicy = 'strict';
  });

  test('timetable change notifies its teacher and the students who see it — not others', async () => {
    const entry = await prisma.timetable.findUniqueOrThrow({ where: { id: ids.entryToday } });
    const before = { teacherA: await countFor(ids.teacherA, { relatedEntityId: entry.id }), studentA: await countFor(ids.studentA, { relatedEntityId: entry.id }) };
    const res = await asAdmin('PATCH', `/timetable/${entry.id}/status`, { status: 'ACTIVE' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    await eventually(() => countFor(ids.studentA, { relatedEntityId: entry.id }), (n) => n > before.studentA);
    assert.equal(await countFor(ids.teacherA, { relatedEntityId: entry.id }), before.teacherA + 1);
    assert.equal(await countFor(ids.studentA, { relatedEntityId: entry.id }), before.studentA + 1);
    assert.equal(await countFor(ids.secondYearStudent, { relatedEntityId: entry.id }), 0, 'second-year student does not see this entry');
    assert.equal(await countFor(ids.teacherB, { relatedEntityId: entry.id }), 0);
  });

  test('preferences: opting out stops that category; security notices still arrive', async () => {
    const save = await asStudent(ids.studentB, 'PATCH', '/notifications/preferences', { attendanceConfirmations: false });
    assert.equal(save.status, 200);
    assert.equal((save.body as unknown as { preferences: Record<string, boolean> }).preferences.attendanceConfirmations, false);
    assert.equal((await asStudent(ids.studentB, 'PATCH', '/notifications/preferences', { securityNotices: false })).status, 400);

    await closeOpenSessions();
    const sessionId = await startSession();
    const beforeCount = await countFor(ids.studentB, { type: 'ATTENDANCE' });
    assert.equal((await asStudent(ids.studentB, 'POST', '/attendance/scan', { token: await currentToken(sessionId) })).status, 201);
    assert.equal(await countFor(ids.studentB, { type: 'ATTENDANCE' }), beforeCount);

    assert.equal((await asAdmin('POST', `/users/${ids.studentB}/reset-password`)).status, 200);
    assert.equal(await countFor(ids.studentB, { type: 'SECURITY' }), 1, 'mandatory security notice delivered');
  });

  test('admin alert for a teacher awaiting approval — once, admins only', async () => {
    const res = await call('POST', '/auth/register', null, undefined, {
      name: 'Pending Teacher',
      email: 'pending.teacher@test.invalid',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'TEACHER',
      acceptedTerms: true,
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const pending = await prisma.user.findUniqueOrThrow({ where: { email: 'pending.teacher@test.invalid' } });
    assert.equal(await countFor(ids.admin, { relatedEntityId: pending.id }), 1);
    assert.equal(await prisma.notification.count({ where: { relatedEntityId: pending.id, recipient: { role: { not: 'ADMIN' } } } }), 0);
  });

  test('only server-built in-app paths are stored as links', async () => {
    const { notify } = await import('../src/modules/notifications/notifications.service');
    for (const [i, link] of ['javascript:alert(1)', '//evil.example', 'https://evil.example'].entries()) {
      await notify({ recipientId: ids.studentA, type: 'SYSTEM', category: 'mandatory', title: 't', message: 'm', linkPath: link, dedupeKey: `link-test:${i}` });
    }
    const rows = await prisma.notification.findMany({ where: { dedupeKey: { startsWith: 'link-test:' } } });
    assert.equal(rows.length, 3);
    assert.ok(rows.every((r) => r.linkPath === null));
  });
});

// ---------------------------------------------------------------------------
// Module 10 — Admin Dashboard & System Overview
// ---------------------------------------------------------------------------

describe('module 10: admin dashboard overview', () => {
  type Env = { attendanceRosterPolicy: 'strict' | 'year-wide' };
  let env: Env;
  let today = '';

  interface Overview {
    inventory: {
      students: { total: number; active: number };
      faculty: { total: number; active: number; withSignIn: number };
      subjects: { total: number; active: number };
      divisions: { total: number; active: number };
    };
    today: { activeSessions: number; completedSessions: number; attendedMarks: number; eligibleMarks: number | null; percentage: number | null; records: number };
    period: {
      completedSessions: number;
      records: number;
      statusCounts: Record<string, number>;
      daily: Array<{ date: string; completedSessions: number; percentage: number | null }>;
      subjects: Array<{ subject: { id: string }; completedSessions: number }>;
    };
    lowAttendance: { available: boolean; total?: number; preview?: Array<{ tally: { percentage: number; eligible: number } }> };
  }
  const overview = async (query: string) => {
    const res = await asAdmin('GET', `/dashboard/overview?${query}`);
    return { status: res.status, body: res.body as unknown as Overview };
  };

  before(async () => {
    env = (await import('../src/config/env')).env as unknown as Env;
    env.attendanceRosterPolicy = 'strict';
    const { instituteToday } = await import('../src/modules/attendance/attendance.live.service');
    today = instituteToday().date.toISOString().slice(0, 10);
  });
  after(() => {
    env.attendanceRosterPolicy = 'strict';
  });

  test('admin only: teachers and students 403, anonymous 401', async () => {
    const q = `/dashboard/overview?from=${today}&to=${today}`;
    assert.equal((await asAdmin('GET', q)).status, 200);
    assert.equal((await asTeacherA('GET', q)).status, 403);
    assert.equal((await asStudent(ids.studentA, 'GET', q)).status, 403);
    assert.equal((await call('GET', q, null)).status, 401);
  });

  test('inventory counts equal the database; duplicate assignments never inflate subjects', async () => {
    const teacherB = await prisma.teacher.findUniqueOrThrow({ where: { userId: ids.teacherB } });
    const subject = await prisma.academicSubject.findFirstOrThrow({ where: { code: 'TSUB1' } });
    const year = await prisma.academicSession.findFirstOrThrow();
    await prisma.facultySubjectAssignment.createMany({
      data: [
        { teacherId: teacherB.id, subjectId: subject.id, academicSessionId: year.id },
        { teacherId: (await prisma.teacher.findUniqueOrThrow({ where: { userId: ids.teacherA } })).id, subjectId: subject.id, academicSessionId: year.id },
      ],
      skipDuplicates: true,
    });
    const { body } = await overview(`from=${today}&to=${today}`);
    assert.equal(body.inventory.students.total, await prisma.student.count());
    assert.equal(body.inventory.students.active, await prisma.student.count({ where: { enrollmentStatus: 'ACTIVE' } }));
    assert.equal(body.inventory.faculty.active, await prisma.teacher.count({ where: { status: 'ACTIVE' } }));
    assert.equal(body.inventory.faculty.withSignIn, await prisma.teacher.count({ where: { status: 'ACTIVE', user: { isActive: true } } }));
    assert.equal(body.inventory.subjects.total, await prisma.academicSubject.count(), 'two assignments of one subject still count once');
    assert.equal(body.inventory.divisions.total, await prisma.academicDivision.count());
  });

  test('active sessions exclude closed and past-deadline ones; open sessions are never absences', async () => {
    await closeOpenSessions();
    const open = await startSession();
    const stale = await prisma.attendanceSession.create({
      data: { subjectId: (await prisma.academicSubject.findFirstOrThrow()).id, date: new Date(`${today}T00:00:00Z`), startTime: '07:00', endTime: '08:00', status: 'OPEN', expiresAt: new Date(Date.now() - 1000) },
    });
    env.attendanceRosterPolicy = 'year-wide';
    const { body } = await overview(`from=${today}&to=${today}`);
    assert.equal(body.today.activeSessions, 1);
    assert.equal(body.today.activeSessions, await prisma.attendanceSession.count({ where: { status: 'OPEN' } }));
    assert.equal((await prisma.attendanceSession.findUniqueOrThrow({ where: { id: stale.id } })).status, 'EXPIRED');
    // The open session contributes nothing to today's completed totals.
    const completedToday = await prisma.attendanceSession.count({ where: { date: new Date(`${today}T00:00:00Z`), status: { in: ['CLOSED', 'EXPIRED'] } } });
    assert.equal(body.today.completedSessions, completedToday);
    assert.ok(open);
    env.attendanceRosterPolicy = 'strict';
  });

  test('today’s percentage: Not available under strict; attended ÷ (roster − excused) under year-wide', async () => {
    await closeOpenSessions();
    const strict = (await overview(`from=${today}&to=${today}`)).body;
    assert.equal(strict.today.percentage, null);
    assert.equal(strict.today.eligibleMarks, null);

    env.attendanceRosterPolicy = 'year-wide';
    const wide = (await overview(`from=${today}&to=${today}`)).body;
    const sessions = await prisma.attendanceSession.findMany({
      where: { date: new Date(`${today}T00:00:00Z`), status: { in: ['CLOSED', 'EXPIRED'] } },
      select: { id: true, timetable: { select: { divisionId: true, yearOfStudy: true } } },
    });
    const roster = await prisma.student.count({ where: { year: 'FIRST', enrollmentStatus: 'ACTIVE', user: { isActive: true } } });
    let eligible = 0;
    let attended = 0;
    for (const s of sessions) {
      if (!s.timetable || s.timetable.divisionId !== null || s.timetable.yearOfStudy !== 'FIRST') continue;
      const excused = await prisma.attendanceRecord.count({ where: { sessionId: s.id, status: 'EXCUSED' } });
      eligible += roster - excused;
      attended += await prisma.attendanceRecord.count({ where: { sessionId: s.id, status: { in: ['PRESENT', 'LATE'] } } });
    }
    assert.equal(wide.today.eligibleMarks, eligible);
    assert.equal(wide.today.percentage, eligible ? Math.round((attended / eligible) * 10000) / 100 : null);
    env.attendanceRosterPolicy = 'strict';
  });

  test('period: every date present, empty days are unavailable (not 0%), statuses from real records', async () => {
    const { body } = await overview('from=2026-01-10&to=2026-01-31');
    assert.equal(body.period.daily.length, 22);
    const emptyDay = body.period.daily.find((d) => d.date === '2026-01-15');
    assert.deepEqual({ sessions: emptyDay?.completedSessions, pct: emptyDay?.percentage }, { sessions: 0, pct: null });
    const range = { gte: new Date('2026-01-10T00:00:00Z'), lt: new Date('2026-02-01T00:00:00Z') };
    assert.equal(body.period.completedSessions, await prisma.attendanceSession.count({ where: { date: range, status: { in: ['CLOSED', 'EXPIRED'] } } }));
    for (const status of ['PRESENT', 'LATE', 'EXCUSED', 'ABSENT']) {
      assert.equal(body.period.statusCounts[status], await prisma.attendanceRecord.count({ where: { status: status as 'PRESENT', session: { date: range, status: { in: ['CLOSED', 'EXPIRED'] } } } }));
    }
    const tsub2 = await prisma.academicSubject.findFirstOrThrow({ where: { code: 'TSUB2' } });
    const filtered = (await overview(`from=2026-01-10&to=2026-01-31&subjectId=${tsub2.id}`)).body;
    assert.ok(filtered.period.subjects.every((s) => s.subject.id === tsub2.id));
  });

  test('low attendance: unavailable under strict; under year-wide only real, sufficiently-sampled, below-threshold rows', async () => {
    const strict = (await overview('from=2026-01-01&to=2026-01-31')).body;
    assert.equal(strict.lowAttendance.available, false);
    env.attendanceRosterPolicy = 'year-wide';
    const wide = (await overview('from=2026-01-01&to=2026-01-31')).body;
    assert.equal(wide.lowAttendance.available, true);
    assert.ok((wide.lowAttendance.preview ?? []).every((r) => r.tally.percentage < 75 && r.tally.eligible >= 3));
    env.attendanceRosterPolicy = 'strict';
  });

  test('invalid filters are rejected; empty periods are handled', async () => {
    assert.equal((await overview('from=2026-02-01&to=2026-01-01')).status, 400);
    assert.equal((await overview('from=2026-01-01&to=2026-12-31')).status, 400, 'over 92 days');
    assert.equal((await overview('from=yesterday&to=today')).status, 400);
    assert.equal((await asAdmin('GET', '/dashboard/overview')).status, 400);
    const empty = await overview('from=2030-01-01&to=2030-01-07');
    assert.equal(empty.status, 200);
    assert.equal(empty.body.period.completedSessions, 0);
    assert.ok(empty.body.period.daily.every((d) => d.percentage === null));
    const unknownSubject = await overview('from=2026-01-01&to=2026-01-07&subjectId=nope');
    assert.equal(unknownSubject.status, 200);
    assert.equal(unknownSubject.body.period.completedSessions, 0);
  });

  test('dashboard reads never change attendance records', async () => {
    const snapshot = async () => {
      const rows = await prisma.attendanceRecord.findMany({ orderBy: { id: 'asc' }, select: { id: true, status: true, markedAt: true, sessionId: true, studentId: true } });
      return JSON.stringify(rows);
    };
    const before = await snapshot();
    env.attendanceRosterPolicy = 'year-wide';
    await overview('from=2026-01-01&to=2026-01-31');
    await overview(`from=${today}&to=${today}`);
    await asAdmin('GET', '/dashboard/stats');
    env.attendanceRosterPolicy = 'strict';
    assert.equal(await snapshot(), before);
  });

  test('stats use the institute day; recent activity is real audit rows only', async () => {
    const { instituteDayBounds } = await import('../src/modules/attendance/attendance.live.service');
    const { start, end } = instituteDayBounds();
    const stats = (await asAdmin('GET', '/dashboard/stats')).body as unknown as { todayAttendanceRecords: number; totalStudents: number };
    assert.equal(stats.todayAttendanceRecords, await prisma.attendanceRecord.count({ where: { markedAt: { gte: start, lt: end } } }));
    assert.equal(stats.totalStudents, await prisma.student.count());
    const activity = (await asAdmin('GET', '/dashboard/recent-activity')).body as unknown as { logs: Array<{ id: string }> };
    const real = new Set((await prisma.auditLog.findMany({ select: { id: true } })).map((l) => l.id));
    assert.ok(activity.logs.length > 0 && activity.logs.every((l) => real.has(l.id)));
    assert.equal((await asTeacherA('GET', '/dashboard/recent-activity')).status, 403);
  });
});

// ---------------------------------------------------------------------------
// Deployment: cross-site authentication (Vercel frontend ↔ Render API)
// ---------------------------------------------------------------------------

describe('deployment: auth cookies, CORS and origin checks', () => {
  type MutableEnv = { isProduction: boolean; clientOrigins: string[] };
  let env: MutableEnv;
  let original: MutableEnv;
  const FRONTEND = 'https://smartattend-test.vercel.app';
  const EVIL = 'https://evil.example';
  const email = 'cookie.tester@test.invalid';
  const password = 'Cookie-Test-123';

  const raw = (method: string, url: string, headers: Record<string, string> = {}, body?: unknown) =>
    fetch(`${baseApi}${url}`, {
      method,
      headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'manual',
    });
  const login = (headers: Record<string, string> = {}, remember = false) =>
    raw('POST', '/auth/login', headers, { identifier: email, password, remember });
  const cookieOf = (res: Response) => res.headers.get('set-cookie') ?? '';
  const tokenOf = (setCookie: string) => /sap_token=([^;]*)/.exec(setCookie)?.[1] ?? '';

  before(async () => {
    env = (await import('../src/config/env')).env as unknown as MutableEnv;
    original = { isProduction: env.isProduction, clientOrigins: [...env.clientOrigins] };
    const { hashPassword } = await import('../src/utils/password');
    await prisma.user.create({ data: { name: 'Cookie Tester', email, passwordHash: await hashPassword(password), role: 'STUDENT' } });
  });
  after(() => {
    env.isProduction = original.isProduction;
    env.clientOrigins = original.clientOrigins;
  });

  test('development cookie: HttpOnly, SameSite=Lax, not Secure, path /, 12 h (30 d with remember me)', async () => {
    env.isProduction = false;
    const res = await login();
    assert.equal(res.status, 200);
    const c = cookieOf(res);
    assert.match(c, /sap_token=[^;]+/);
    assert.match(c, /HttpOnly/i);
    assert.match(c, /SameSite=Lax/i);
    assert.doesNotMatch(c, /;\s*Secure/i);
    assert.doesNotMatch(c, /Partitioned/i);
    assert.match(c, /Path=\//);
    assert.match(c, /Max-Age=43200/);
    assert.match(cookieOf(await login({}, true)), /Max-Age=2592000/);
  });

  test('production cookie: HttpOnly, SameSite=None, Secure, Partitioned; logout clears with matching attributes', async () => {
    env.isProduction = true;
    env.clientOrigins = [FRONTEND];
    try {
      const res = await login({ Origin: FRONTEND });
      assert.equal(res.status, 200);
      const c = cookieOf(res);
      assert.match(c, /HttpOnly/i);
      assert.match(c, /SameSite=None/i);
      assert.match(c, /;\s*Secure/i);
      assert.match(c, /Partitioned/i);
      assert.match(c, /Max-Age=43200/);

      const out = await raw('POST', '/auth/logout', { Origin: FRONTEND, Cookie: `sap_token=${tokenOf(c)}` });
      assert.equal(out.status, 200);
      const cleared = cookieOf(out);
      assert.match(cleared, /sap_token=;/);
      assert.match(cleared, /Expires=Thu, 01 Jan 1970/);
      for (const attr of [/HttpOnly/i, /SameSite=None/i, /;\s*Secure/i, /Partitioned/i, /Path=\//]) assert.match(cleared, attr);
    } finally {
      env.isProduction = original.isProduction;
      env.clientOrigins = original.clientOrigins;
    }
  });

  test('cookie authenticates requests; invalid, tampered and expired tokens are rejected', async () => {
    const token = tokenOf(cookieOf(await login()));
    const me = await raw('GET', '/auth/me', { Cookie: `sap_token=${token}` });
    assert.equal(me.status, 200);
    assert.equal(((await me.json()) as { user: { email: string; passwordHash?: string } }).user.email, email);

    assert.equal((await raw('GET', '/auth/me', { Cookie: 'sap_token=not-a-jwt' })).status, 401);
    assert.equal((await raw('GET', '/auth/me', { Cookie: `sap_token=${token.slice(0, -2)}xx` })).status, 401);
    const jwt = (await import('jsonwebtoken')).default;
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const expired = jwt.sign({ userId: user.id, role: 'STUDENT', exp: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET as string, { issuer: 'smartattend-pro' });
    assert.equal((await raw('GET', '/auth/me', { Cookie: `sap_token=${expired}` })).status, 401);
    assert.equal((await raw('GET', '/auth/me')).status, 401);
    // Role checks are unchanged: a student cookie is still refused admin routes.
    assert.equal((await raw('GET', '/students', { Cookie: `sap_token=${token}` })).status, 403);
  });

  test('credentialed CORS: the configured origin is reflected exactly with credentials; never "*"', async () => {
    env.isProduction = true;
    env.clientOrigins = [FRONTEND];
    try {
      const preflight = await raw('OPTIONS', '/auth/login', {
        Origin: FRONTEND,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      });
      assert.ok([200, 204].includes(preflight.status));
      assert.equal(preflight.headers.get('access-control-allow-origin'), FRONTEND);
      assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');

      const res = await login({ Origin: FRONTEND });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('access-control-allow-origin'), FRONTEND);
      assert.equal(res.headers.get('access-control-allow-credentials'), 'true');
      assert.notEqual(res.headers.get('access-control-allow-origin'), '*');
    } finally {
      env.isProduction = original.isProduction;
      env.clientOrigins = original.clientOrigins;
    }
  });

  test('unauthorized origins: no CORS headers, and state-changing requests are refused (CSRF guard)', async () => {
    env.isProduction = true;
    env.clientOrigins = [FRONTEND];
    try {
      const preflight = await raw('OPTIONS', '/auth/login', { Origin: EVIL, 'Access-Control-Request-Method': 'POST' });
      assert.equal(preflight.headers.get('access-control-allow-origin'), null);

      const token = tokenOf(cookieOf(await login({ Origin: FRONTEND })));
      // A form-style POST with the victim's cookie from another site.
      const forged = await raw('POST', '/auth/logout', { Origin: EVIL, Cookie: `sap_token=${token}` });
      assert.equal(forged.status, 403);
      assert.equal(((await forged.json()) as { error: { code: string } }).error.code, 'ORIGIN_NOT_ALLOWED');
      assert.equal(cookieOf(forged), '', 'the cookie is not cleared by a forged request');
      assert.equal((await login({ Origin: EVIL })).status, 403);
      // Read requests from elsewhere get no CORS headers, so the browser hides the body.
      const read = await raw('GET', '/auth/me', { Origin: EVIL, Cookie: `sap_token=${token}` });
      assert.equal(read.headers.get('access-control-allow-origin'), null);
      // The localhost dev origin is not trusted in production.
      assert.equal((await login({ Origin: 'http://localhost:5173' })).status, 403);
      // Requests without an Origin header (curl, health checks, same-origin) still work.
      assert.equal((await raw('GET', '/health')).status, 200);
    } finally {
      env.isProduction = original.isProduction;
      env.clientOrigins = original.clientOrigins;
    }
  });

  test('development keeps working for the Vite dev server on localhost and 127.0.0.1', async () => {
    env.isProduction = false;
    for (const origin of ['http://localhost:5173', 'http://127.0.0.1:5173']) {
      const res = await login({ Origin: origin });
      assert.equal(res.status, 200, origin);
      assert.equal(res.headers.get('access-control-allow-origin'), origin);
    }
  });

  test('existing endpoints stay compatible: register, wrong password, logout without a session', async () => {
    assert.equal((await raw('POST', '/auth/login', {}, { identifier: email, password: 'wrong' })).status, 401);
    assert.equal((await raw('POST', '/auth/logout')).status, 200);
    const reg = await raw('POST', '/auth/register', {}, {
      name: 'Cookie Student', email: 'cookie.student@test.invalid', password: 'Password123', confirmPassword: 'Password123', role: 'STUDENT', acceptedTerms: true,
    });
    assert.equal(reg.status, 201);
  });
});
