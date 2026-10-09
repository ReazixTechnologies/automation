import { api, type RequestOptions } from '@/lib/api';
import type {
  AdminUser,
  AttendanceRecordListQuery,
  AttendanceRecordListResult,
  AttendanceSessionListQuery,
  AttendanceSessionListResult,
  AuditLogListQuery,
  AuditLogListResult,
  DashboardOverview,
  DashboardStats,
  OverviewFilters,
  UserListQuery,
  UserListResult,
} from '@/types/admin';

function toSearchParams(query: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `?${search}` : '';
}

export const dashboardApi = {
  getStats: () => api.get<DashboardStats>('/dashboard/stats'),
  getRecentActivity: () => api.get<{ logs: AuditLogListResult['logs'] }>('/dashboard/recent-activity'),
  // Module 10 — the filtered overview; every figure comes from the database.
  getOverview: (filters: OverviewFilters, options?: RequestOptions) =>
    api.get<DashboardOverview>(`/dashboard/overview${toSearchParams(filters)}`, options),
};

export const usersApi = {
  list: (query: UserListQuery) => api.get<UserListResult>(`/users${toSearchParams(query)}`),
  getById: (id: string) => api.get<{ user: AdminUser }>(`/users/${id}`),
  setStatus: (id: string, isActive: boolean) =>
    api.patch<{ user: AdminUser; message: string }>(`/users/${id}/status`, { isActive }),
  resetPassword: (id: string) =>
    api.post<{ user: AdminUser; temporaryPassword: string; message: string }>(`/users/${id}/reset-password`),
};

export const auditLogApi = {
  list: (query: AuditLogListQuery) => api.get<AuditLogListResult>(`/audit-logs${toSearchParams(query)}`),
  getActions: () => api.get<{ actions: string[] }>('/audit-logs/actions'),
};

export const attendanceApi = {
  listSessions: (query: AttendanceSessionListQuery) =>
    api.get<AttendanceSessionListResult>(`/attendance/sessions${toSearchParams(query)}`),
  listRecords: (query: AttendanceRecordListQuery) =>
    api.get<AttendanceRecordListResult>(`/attendance/records${toSearchParams(query)}`),
};
