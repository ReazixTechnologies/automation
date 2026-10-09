import type { Role } from '@/types/auth';

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

// ---------------------------------------------------------------------------
// Users & Roles
// ---------------------------------------------------------------------------

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  studentId: string | null;
  teacherId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserListQuery {
  search?: string;
  role?: Role;
  status?: 'ACTIVE' | 'INACTIVE';
  sortBy?: 'name' | 'email' | 'createdAt';
  sortDir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface UserListResult {
  users: AdminUser[];
  pagination: Pagination;
}

// ---------------------------------------------------------------------------
// Audit Logs
// ---------------------------------------------------------------------------

export interface AuditLogEntry {
  id: string;
  userId: string | null;
  userName: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  description: string;
  createdAt: string;
}

export interface AuditLogListQuery {
  search?: string;
  action?: string;
  entityType?: string;
  userId?: string;
  page?: number;
  pageSize?: number;
}

export interface AuditLogListResult {
  logs: AuditLogEntry[];
  pagination: Pagination;
}

// ---------------------------------------------------------------------------
// Attendance — written by Module 5's QR workflow, read here by the admin panel
// ---------------------------------------------------------------------------

export const ATTENDANCE_SESSION_STATUSES = ['OPEN', 'CLOSED', 'EXPIRED'] as const;
export type AttendanceSessionStatus = (typeof ATTENDANCE_SESSION_STATUSES)[number];

export const ATTENDANCE_STATUSES = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] as const;
export type AttendanceStatusValue = (typeof ATTENDANCE_STATUSES)[number];

export interface AttendanceSessionEntry {
  id: string;
  subject: { id: string; name: string; code: string };
  teacher: { id: string; name: string } | null;
  division: { id: string; name: string } | null;
  date: string;
  startTime: string;
  endTime: string;
  classroom: string | null;
  status: AttendanceSessionStatus;
  startedAt: string;
  expiresAt: string | null;
  closedAt: string | null;
  presentCount: number;
  lastMarkedAt: string | null;
  createdAt: string;
}

export interface AttendanceSessionListQuery {
  search?: string;
  subjectId?: string;
  teacherId?: string;
  divisionId?: string;
  date?: string;
  status?: AttendanceSessionStatus;
  sort?: 'newest' | 'oldest' | 'most-present' | 'subject';
  page?: number;
  pageSize?: number;
}

export interface AttendanceSessionListResult {
  sessions: AttendanceSessionEntry[];
  pagination: Pagination;
}

export interface AttendanceRecordEntry {
  id: string;
  student: { id: string; name: string; prn: string };
  subject: { id: string; name: string; code: string };
  teacher: { id: string; name: string } | null;
  date: string;
  status: AttendanceStatusValue;
  method: string | null;
  markedAt: string;
}

export interface AttendanceRecordListQuery {
  search?: string;
  studentId?: string;
  sessionId?: string;
  subjectId?: string;
  teacherId?: string;
  date?: string;
  status?: AttendanceStatusValue;
  page?: number;
  pageSize?: number;
}

export interface AttendanceRecordListResult {
  records: AttendanceRecordEntry[];
  pagination: Pagination;
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Module 10 — Admin Dashboard overview (GET /api/dashboard/overview)
// ---------------------------------------------------------------------------

export interface OverviewFilters {
  from: string;
  to: string;
  subjectId?: string;
}

export interface AttendanceAggregate {
  completedSessions: number;
  /** PRESENT/LATE records — always exact. */
  attendedMarks: number;
  /** Null when no session in scope has a known roster. */
  eligibleMarks: number | null;
  percentage: number | null;
}

export interface DashboardOverview {
  generatedAt: string;
  timeZone: string;
  filters: OverviewFilters & { subject: { id: string; name: string; code: string } | null };
  policy: { rosterPolicy: 'strict' | 'year-wide'; goodThreshold: number; warningThreshold: number; minSessionsForStatus: number };
  inventory: {
    students: { total: number; active: number };
    faculty: { total: number; active: number; withSignIn: number };
    subjects: { total: number; active: number };
    departments: number;
    courses: number;
    academicYears: { total: number; active: string | null };
    divisions: { total: number; active: number };
    activeTimetableEntries: number;
  };
  today: AttendanceAggregate & { date: string; activeSessions: number; records: number };
  period: AttendanceAggregate & {
    records: number;
    statusCounts: Record<'PRESENT' | 'LATE' | 'EXCUSED' | 'ABSENT', number>;
    daily: Array<AttendanceAggregate & { date: string }>;
    subjects: Array<AttendanceAggregate & { subject: { id: string; name: string; code: string; semester: number } }>;
  };
  lowAttendance:
    | {
        available: true;
        total: number;
        preview: Array<{
          student: { id: string; name: string; prn: string; department: string; division: string };
          subject: { id: string; name: string; code: string };
          tally: { attended: number; eligible: number | null; percentage: number | null };
        }>;
      }
    | { available: false; reason: string };
}
