import type { Request, Response } from 'express';
import { ApiError } from '../../utils/apiError';
import { badRequestFrom, requireParam } from '../../shared/controllerHelpers';
import { recordAuditLog } from '../../shared/auditLog';
import {
  listAttendanceRecordsQuerySchema,
  listAttendanceSessionsQuerySchema,
  scanAttendanceSchema,
  sessionRecordsQuerySchema,
  startAttendanceSessionSchema,
  studentCalendarQuerySchema,
  studentHistoryQuerySchema,
  teacherExportQuerySchema,
  teacherRangeQuerySchema,
  teacherReportQuerySchema,
} from './attendance.schemas';
import { listAttendanceRecords, listAttendanceSessions } from './attendance.service';
import { getStudentCalendar, getStudentHistory, getStudentSummary } from './attendance.student.service';
import {
  buildReport,
  getTeacherDashboard,
  getTeacherOptions,
  getTeacherSessionHistory,
  getTeacherStudentDetail,
} from './attendance.teacher.service';
import { reportFilename, reportToPdf, reportToXlsx } from './attendance.export';
import { instituteToday } from './attendance.live.service';
import { attendanceRecorded, inBackground, sessionCompleted } from '../notifications/notifications.events';
import {
  closeAttendanceSession,
  getAttendanceSession,
  getCurrentQr,
  getLiveOverview,
  listEligibleTimetables,
  listSessionRecords,
  markAttendanceFromQr,
  startAttendanceSession,
} from './attendance.live.service';

function requireUser(req: Request) {
  if (!req.user) throw ApiError.unauthorized();
  return req.user;
}

// ---------------------------------------------------------------------------
// Admin — read-only lists
// ---------------------------------------------------------------------------

export async function listSessions(req: Request, res: Response): Promise<void> {
  const parsed = listAttendanceSessionsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listAttendanceSessions(parsed.data);
  res.status(200).json(result);
}

export async function listRecords(req: Request, res: Response): Promise<void> {
  const parsed = listAttendanceRecordsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listAttendanceRecords(parsed.data);
  res.status(200).json(result);
}

// ---------------------------------------------------------------------------
// Module 5 — Dynamic QR Attendance
// ---------------------------------------------------------------------------

export async function eligibleTimetables(req: Request, res: Response): Promise<void> {
  const result = await listEligibleTimetables(requireUser(req));
  res.status(200).json(result);
}

export async function startSession(req: Request, res: Response): Promise<void> {
  const parsed = startAttendanceSessionSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const user = requireUser(req);
  const { session, resumed } = await startAttendanceSession(parsed.data.timetableId, user);
  if (!resumed) {
    await recordAuditLog({
      user,
      action: 'ATTENDANCE_SESSION_STARTED',
      entityType: 'AttendanceSession',
      entityId: session.id,
      description: `Started attendance for ${session.subject.name} (${session.classStartTime}-${session.classEndTime}).`,
    });
  }
  res.status(resumed ? 200 : 201).json({
    session,
    resumed,
    message: resumed ? 'Resumed your active attendance session.' : 'Attendance session started.',
  });
}

export async function getSession(req: Request, res: Response): Promise<void> {
  const session = await getAttendanceSession(requireParam(req, 'id'), requireUser(req));
  res.status(200).json({ session });
}

export async function getQr(req: Request, res: Response): Promise<void> {
  const qr = await getCurrentQr(requireParam(req, 'id'), requireUser(req));
  // A QR token must never be served from a cache.
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ qr });
}

export async function closeSession(req: Request, res: Response): Promise<void> {
  const user = requireUser(req);
  const { session, closedNow } = await closeAttendanceSession(requireParam(req, 'id'), user);
  if (closedNow) {
    // Module 9 — teacher is told only if someone else (an admin) closed it; low-attendance check runs either way.
    inBackground(sessionCompleted(session.id, 'CLOSED', user));
    await recordAuditLog({
      user,
      action: 'ATTENDANCE_SESSION_CLOSED',
      entityType: 'AttendanceSession',
      entityId: session.id,
      description: `Closed attendance for ${session.subject.name} with ${session.presentCount} present.`,
    });
  }
  res.status(200).json({
    session,
    message: closedNow ? 'Attendance session closed.' : 'This attendance session had already ended.',
  });
}

export async function scan(req: Request, res: Response): Promise<void> {
  const parsed = scanAttendanceSchema.safeParse(req.body);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const user = requireUser(req);
  const result = await markAttendanceFromQr(parsed.data.token, user);
  // Never the token itself — only who was marked for what.
  await recordAuditLog({
    user,
    action: 'ATTENDANCE_MARKED',
    entityType: 'AttendanceRecord',
    entityId: result.record.id,
    description: `${result.student.name} (${result.student.prn}) marked present for ${result.subject.name} via QR.`,
  });
  // Module 9 — only reached once the record is committed; a rejected scan threw above.
  await attendanceRecorded({
    studentUserId: user.id,
    recordId: result.record.id,
    subject: result.subject,
    markedAt: result.record.markedAt,
  });
  res.status(201).json({ ...result, message: 'Attendance marked successfully.' });
}

// ---------------------------------------------------------------------------
// Module 6 — Live Attendance Monitoring (read-only)
// ---------------------------------------------------------------------------

export async function sessionRecords(req: Request, res: Response): Promise<void> {
  const parsed = sessionRecordsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await listSessionRecords(requireParam(req, 'id'), requireUser(req), parsed.data);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(result);
}

export async function liveOverview(_req: Request, res: Response): Promise<void> {
  const overview = await getLiveOverview();
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(overview);
}

// ---------------------------------------------------------------------------
// Module 7 — Student Attendance Dashboard (the caller's own data only)
// ---------------------------------------------------------------------------

export async function mySummary(req: Request, res: Response): Promise<void> {
  const summary = await getStudentSummary(requireUser(req));
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(summary);
}

export async function myHistory(req: Request, res: Response): Promise<void> {
  const parsed = studentHistoryQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await getStudentHistory(requireUser(req), parsed.data);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(result);
}

export async function myCalendar(req: Request, res: Response): Promise<void> {
  const parsed = studentCalendarQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);

  const result = await getStudentCalendar(requireUser(req), parsed.data.month);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(result);
}

// ---------------------------------------------------------------------------
// Module 8 — Teacher Dashboard & Reports (the caller's own classes only)
// ---------------------------------------------------------------------------

export async function teacherOptions(req: Request, res: Response): Promise<void> {
  res.status(200).json(await getTeacherOptions(requireUser(req)));
}

export async function teacherDashboard(req: Request, res: Response): Promise<void> {
  const parsed = teacherRangeQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(await getTeacherDashboard(requireUser(req), parsed.data));
}

export async function teacherReport(req: Request, res: Response): Promise<void> {
  const parsed = teacherReportQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);
  const { page, pageSize, ...params } = parsed.data;

  // The preview is a page of exactly the report the export would produce.
  const report = await buildReport(requireUser(req), params);
  const total = report.rows.length;
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    report: { ...report, rows: report.rows.slice((page - 1) * pageSize, page * pageSize) },
    pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  });
}

export async function teacherExport(req: Request, res: Response): Promise<void> {
  const parsed = teacherExportQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);
  const { format, ...params } = parsed.data;
  const user = requireUser(req);

  const report = await buildReport(user, params);
  const buffer = format === 'xlsx' ? await reportToXlsx(report) : await reportToPdf(report);
  const filename = reportFilename(report, format, instituteToday().date.toISOString().slice(0, 10));

  await recordAuditLog({
    user,
    action: 'ATTENDANCE_REPORT_EXPORTED',
    entityType: 'AttendanceReport',
    description: `Exported "${report.title}" as ${format.toUpperCase()} (${report.rows.length} rows).`,
  });
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader(
    'Content-Type',
    format === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf',
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(buffer);
}

export async function teacherSessions(req: Request, res: Response): Promise<void> {
  const parsed = listAttendanceSessionsQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(await getTeacherSessionHistory(requireUser(req), parsed.data));
}

export async function teacherStudentDetail(req: Request, res: Response): Promise<void> {
  const parsed = teacherRangeQuerySchema.safeParse(req.query);
  if (!parsed.success) throw badRequestFrom(parsed.error);
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(await getTeacherStudentDetail(requireUser(req), requireParam(req, 'studentId'), parsed.data));
}
