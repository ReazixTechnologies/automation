import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { authenticateToken, authorizeRole } from '../../middleware/authenticate';
import {
  closeSession,
  eligibleTimetables,
  getQr,
  getSession,
  listRecords,
  liveOverview,
  myCalendar,
  myHistory,
  mySummary,
  listSessions,
  scan,
  sessionRecords,
  startSession,
  teacherDashboard,
  teacherExport,
  teacherOptions,
  teacherReport,
  teacherSessions,
  teacherStudentDetail,
} from './attendance.controller';

export const attendanceRouter = Router();

// Every route needs a signed-in user; each one then declares exactly which
// roles may call it. Ownership (a teacher's own session, a student's own
// record) is enforced again in the service layer from `req.user`, never from
// an id in the request.
attendanceRouter.use(authenticateToken);

// Admin — read-only lists for the admin panel's Attendance pages.
attendanceRouter.get('/sessions', authorizeRole('ADMIN'), asyncHandler(listSessions));
attendanceRouter.get('/records', authorizeRole('ADMIN'), asyncHandler(listRecords));
// Module 6 — institution-wide live overview.
attendanceRouter.get('/live', authorizeRole('ADMIN'), asyncHandler(liveOverview));

// Teacher — run a live QR session for one of their own timetable entries.
attendanceRouter.get('/eligible-timetables', authorizeRole('TEACHER'), asyncHandler(eligibleTimetables));
attendanceRouter.post('/sessions', authorizeRole('TEACHER'), asyncHandler(startSession));
attendanceRouter.get('/sessions/:id/qr', authorizeRole('TEACHER'), asyncHandler(getQr));

// Teacher (own session) or Admin (any session).
attendanceRouter.get('/sessions/:id', authorizeRole('TEACHER', 'ADMIN'), asyncHandler(getSession));
attendanceRouter.post('/sessions/:id/close', authorizeRole('TEACHER', 'ADMIN'), asyncHandler(closeSession));
// Module 6 — the live monitor's attendance table (read-only; nothing here modifies a record).
attendanceRouter.get('/sessions/:id/records', authorizeRole('TEACHER', 'ADMIN'), asyncHandler(sessionRecords));

// Student — mark themselves present by scanning the teacher's current QR.
attendanceRouter.post('/scan', authorizeRole('STUDENT'), asyncHandler(scan));

// Module 7 — the signed-in student's own dashboard data. "me" is resolved from
// the auth cookie; there is no id in these routes for a client to change.
attendanceRouter.get('/me/summary', authorizeRole('STUDENT'), asyncHandler(mySummary));
attendanceRouter.get('/me/history', authorizeRole('STUDENT'), asyncHandler(myHistory));
attendanceRouter.get('/me/calendar', authorizeRole('STUDENT'), asyncHandler(myCalendar));

// Module 8 — teacher dashboard & reports, scoped server-side to the signed-in
// teacher's own subjects, sessions and students. Admin institution-wide
// reporting stays on the admin routes above.
attendanceRouter.get('/teacher/options', authorizeRole('TEACHER'), asyncHandler(teacherOptions));
attendanceRouter.get('/teacher/dashboard', authorizeRole('TEACHER'), asyncHandler(teacherDashboard));
attendanceRouter.get('/teacher/reports', authorizeRole('TEACHER'), asyncHandler(teacherReport));
attendanceRouter.get('/teacher/reports/export', authorizeRole('TEACHER'), asyncHandler(teacherExport));
attendanceRouter.get('/teacher/sessions', authorizeRole('TEACHER'), asyncHandler(teacherSessions));
attendanceRouter.get('/teacher/students/:studentId', authorizeRole('TEACHER'), asyncHandler(teacherStudentDetail));
