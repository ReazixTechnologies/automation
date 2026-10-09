import { api, downloadFile, type RequestOptions } from '@/lib/api';
import type { AttendanceSessionEntry, AttendanceSessionListQuery, AttendanceSessionListResult } from '@/types/admin';

/** A teacher's own session list, plus the class size when the roster is known (Module 8). */
export interface TeacherSessionHistory {
  sessions: Array<AttendanceSessionEntry & { eligibleCount: number | null }>;
  pagination: AttendanceSessionListResult['pagination'];
}
import type {
  EligibleTimetablesResult,
  LiveOverview,
  LiveSession,
  QrState,
  ScanResult,
  SessionRecordsQuery,
  SessionRecordsResult,
  StudentCalendar,
  StudentHistoryQuery,
  StudentHistoryResult,
  StudentSummary,
  DateRange,
  TeacherDashboard,
  TeacherOptions,
  TeacherReport,
  TeacherReportQuery,
  TeacherStudentDetail,
} from '@/types/attendance';

function toSearchParams(query: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `?${search}` : '';
}

/**
 * Module 5 — Dynamic QR Attendance. Requests carry only *what* is being
 * asked for (a timetable entry, a scanned token); the server derives *who*
 * from the auth cookie.
 */
export const liveAttendanceApi = {
  eligibleTimetables: () => api.get<EligibleTimetablesResult>('/attendance/eligible-timetables'),

  startSession: (timetableId: string) =>
    api.post<{ session: LiveSession; resumed: boolean; message: string }>('/attendance/sessions', { timetableId }),

  getSession: (id: string, options?: RequestOptions) =>
    api.get<{ session: LiveSession }>(`/attendance/sessions/${id}`, options),

  getQr: (id: string) => api.get<{ qr: QrState }>(`/attendance/sessions/${id}/qr`),

  closeSession: (id: string) =>
    api.post<{ session: LiveSession; message: string }>(`/attendance/sessions/${id}/close`),

  scan: (token: string) => api.post<ScanResult>('/attendance/scan', { token }),

  // Module 6 — Live Attendance Monitoring (read-only).
  sessionRecords: (id: string, query: SessionRecordsQuery, options?: RequestOptions) =>
    api.get<SessionRecordsResult>(`/attendance/sessions/${id}/records${toSearchParams(query)}`, options),

  liveOverview: (options?: RequestOptions) => api.get<LiveOverview>('/attendance/live', options),

  // Module 7 — the signed-in student's own data ("me" is resolved server-side).
  mySummary: (options?: RequestOptions) => api.get<StudentSummary>('/attendance/me/summary', options),
  myHistory: (query: StudentHistoryQuery, options?: RequestOptions) =>
    api.get<StudentHistoryResult>(`/attendance/me/history${toSearchParams(query)}`, options),
  myCalendar: (month: string, options?: RequestOptions) =>
    api.get<StudentCalendar>(`/attendance/me/calendar?month=${encodeURIComponent(month)}`, options),

  // Module 8 — the signed-in teacher's own classes (scoped server-side).
  teacherOptions: () => api.get<TeacherOptions>('/attendance/teacher/options'),
  teacherDashboard: (range: DateRange, options?: RequestOptions) =>
    api.get<TeacherDashboard>(`/attendance/teacher/dashboard${toSearchParams(range)}`, options),
  teacherReport: (query: TeacherReportQuery, options?: RequestOptions) =>
    api.get<{ report: TeacherReport; pagination: { page: number; pageSize: number; total: number; totalPages: number } }>(
      `/attendance/teacher/reports${toSearchParams(query)}`,
      options,
    ),
  teacherExport: (query: Omit<TeacherReportQuery, 'page' | 'pageSize'>, format: 'xlsx' | 'pdf') =>
    downloadFile(`/attendance/teacher/reports/export${toSearchParams({ ...query, format })}`),
  teacherSessions: (query: AttendanceSessionListQuery & DateRange, options?: RequestOptions) =>
    api.get<TeacherSessionHistory>(`/attendance/teacher/sessions${toSearchParams(query)}`, options),
  teacherStudent: (studentId: string, range: DateRange, options?: RequestOptions) =>
    api.get<TeacherStudentDetail>(`/attendance/teacher/students/${encodeURIComponent(studentId)}${toSearchParams(range)}`, options),
};
