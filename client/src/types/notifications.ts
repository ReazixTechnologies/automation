// Module 9 — mirrors server/src/modules/notifications.

export const NOTIFICATION_TYPES = ['ATTENDANCE', 'SESSION', 'ACADEMIC', 'SYSTEM', 'SECURITY'] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  linkPath: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationList {
  notifications: AppNotification[];
  unreadCount: number;
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface NotificationPreferences {
  attendanceConfirmations: boolean;
  lowAttendanceWarnings: boolean;
  sessionUpdates: boolean;
  timetableChanges: boolean;
  academicUpdates: boolean;
}

export const NOTIFICATION_TYPE_LABEL: Record<NotificationType, string> = {
  ATTENDANCE: 'Attendance',
  SESSION: 'Session',
  ACADEMIC: 'Academic',
  SYSTEM: 'System',
  SECURITY: 'Security',
};
