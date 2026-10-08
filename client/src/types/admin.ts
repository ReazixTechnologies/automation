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
// Attendance (infrastructure only — see README)
// ---------------------------------------------------------------------------

export const ATTENDANCE_SESSION_STATUSES = ['OPEN', 'CLOSED'] as const;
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
  status: AttendanceSessionStatus;
  presentCount: number;
  createdAt: string;
}

export interface AttendanceSessionListQuery {
  search?: string;
  subjectId?: string;
  teacherId?: string;
  divisionId?: string;
  date?: string;
  status?: AttendanceSessionStatus;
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
