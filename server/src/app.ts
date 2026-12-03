import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { errorHandler, notFoundHandler } from './middleware/error';
import { corsOptions, rejectForeignOrigins } from './middleware/origin';
import { authRouter } from './modules/auth/auth.routes';
import { studentsRouter } from './modules/students/students.routes';
import { departmentsRouter } from './modules/departments/departments.routes';
import { coursesRouter } from './modules/courses/courses.routes';
import { subjectsRouter } from './modules/subjects/subjects.routes';
import { divisionsRouter } from './modules/divisions/divisions.routes';
import { academicSessionsRouter } from './modules/academic-sessions/academic-sessions.routes';
import { facultyRouter } from './modules/faculty/faculty.routes';
import { facultyAssignmentsRouter } from './modules/faculty-assignments/faculty-assignments.routes';
import { timetableRouter } from './modules/timetable/timetable.routes';
import { usersRouter } from './modules/users/users.routes';
import { auditLogsRouter } from './modules/audit-logs/audit-logs.routes';
import { attendanceRouter } from './modules/attendance/attendance.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { marksRouter } from './modules/marks/marks.routes';
import { registrationsRouter } from './modules/registrations/registrations.routes';

export function createApp() {
  const app = express();

  // Behind a reverse proxy this makes req.ip reflect the real client.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Credentialed CORS for the exact allowed frontend origin(s), plus a CSRF
  // guard for state-changing requests from any other site (middleware/origin.ts).
  app.use(cors(corsOptions));
  app.use(rejectForeignOrigins);
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'smartattend-api',
      modules: [
        '01-authentication',
        '02-students',
        '03-faculty-academic-management',
        '04-timetable-scheduling',
        'admin-panel',
        '05-dynamic-qr-attendance',
        '06-live-attendance-monitoring',
        '07-student-attendance-dashboard',
        '08-teacher-dashboard-reports',
        '09-notifications-alerts',
        '10-admin-dashboard',
        'marks',
      ],
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/students', studentsRouter);
  app.use('/api/departments', departmentsRouter);
  app.use('/api/courses', coursesRouter);
  app.use('/api/subjects', subjectsRouter);
  app.use('/api/divisions', divisionsRouter);
  app.use('/api/academic-years', academicSessionsRouter);
  app.use('/api/faculty', facultyRouter);
  app.use('/api/faculty-assignments', facultyAssignmentsRouter);
  app.use('/api/timetable', timetableRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/audit-logs', auditLogsRouter);
  app.use('/api/attendance', attendanceRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/marks', marksRouter);
  app.use('/api/registrations', registrationsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
