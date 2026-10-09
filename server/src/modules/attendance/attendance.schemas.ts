import { AttendanceSessionStatus, AttendanceStatus } from '@prisma/client';
import { z } from 'zod';

export const listAttendanceSessionsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  subjectId: z.string().trim().optional(),
  teacherId: z.string().trim().optional(),
  divisionId: z.string().trim().optional(),
  date: z.string().trim().optional(),
  status: z.nativeEnum(AttendanceSessionStatus).optional(),
  from: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date.').optional(),
  to: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date.').optional(),
  sort: z.enum(['newest', 'oldest', 'most-present', 'subject']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const listAttendanceRecordsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  studentId: z.string().trim().optional(),
  sessionId: z.string().trim().optional(),
  subjectId: z.string().trim().optional(),
  teacherId: z.string().trim().optional(),
  date: z.string().trim().optional(),
  status: z.nativeEnum(AttendanceStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListAttendanceSessionsQuery = z.infer<typeof listAttendanceSessionsQuerySchema>;
export type ListAttendanceRecordsQuery = z.infer<typeof listAttendanceRecordsQuerySchema>;

// Module 5 — the client sends only *what* it wants (a timetable entry, a
// scanned token); *who* is asking always comes from the auth cookie.
export const startAttendanceSessionSchema = z.object({
  timetableId: z.string().trim().min(1, 'Please choose a class.').max(64),
});

export const scanAttendanceSchema = z.object({
  token: z.string().trim().min(1, 'No QR code was scanned.').max(256, 'This is not a valid SmartAttend attendance QR code.'),
});

// Module 6 — one session's records for the live monitor (owner teacher / admin).
export const sessionRecordsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  sortBy: z.enum(['markedAt', 'name']).default('markedAt'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

// Module 7 — the signed-in student's own attendance. No student id is ever accepted.
const isoDate = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date.');

export const studentHistoryQuerySchema = z.object({
  from: isoDate.optional(),
  to: isoDate.optional(),
  subjectId: z.string().trim().max(64).optional(),
  status: z.nativeEnum(AttendanceStatus).optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(15),
});

export const studentCalendarQuerySchema = z.object({
  month: z
    .string()
    .trim()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use a YYYY-MM month.'),
});

// Module 8 — teacher dashboard & reports. Filters only; the teacher always comes from the cookie.
const rangeFields = {
  from: isoDate.optional(),
  to: isoDate.optional(),
};
const idParam = z.string().trim().min(1).max(64);

function rangeIsOrdered(value: { from?: string; to?: string }) {
  return !value.from || !value.to || value.from <= value.to;
}
const RANGE_ORDER_ERROR = { message: '"From" must be on or before "To".', path: ['to'] };

export const teacherRangeQuerySchema = z.object(rangeFields).refine(rangeIsOrdered, RANGE_ORDER_ERROR);

export const teacherReportQuerySchema = z
  .object({
    ...rangeFields,
    type: z.enum(['subject', 'students', 'session', 'range', 'low', 'summary'], {
      errorMap: () => ({ message: 'Please choose a report type.' }),
    }),
    subjectId: idParam.optional(),
    sessionId: idParam.optional(),
    status: z.nativeEnum(AttendanceStatus).optional(),
    search: z.string().trim().max(120).optional(),
    page: z.coerce.number().int().min(1).default(1),
    // Up to the export limit so "Print" can render the whole report on one page.
    pageSize: z.coerce.number().int().min(1).max(10_000).default(25),
  })
  .refine(rangeIsOrdered, RANGE_ORDER_ERROR);

export const teacherExportQuerySchema = z
  .object({
    ...rangeFields,
    type: z.enum(['subject', 'students', 'session', 'range', 'low', 'summary']),
    format: z.enum(['xlsx', 'pdf']),
    subjectId: idParam.optional(),
    sessionId: idParam.optional(),
    status: z.nativeEnum(AttendanceStatus).optional(),
    search: z.string().trim().max(120).optional(),
  })
  .refine(rangeIsOrdered, RANGE_ORDER_ERROR);
