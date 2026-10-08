import type { Role } from '@/types/auth';

interface RoleDefinition {
  label: string;
  /** Where a user of this role lands after signing in. */
  home: string;
  description: string;
}

export const ROLE_CONFIG: Record<Role, RoleDefinition> = {
  ADMIN: {
    label: 'Administrator',
    home: '/admin',
    description: 'Institute-wide configuration and oversight',
  },
  TEACHER: {
    label: 'Teacher',
    home: '/teacher',
    description: 'Class sessions, attendance and reporting',
  },
  STUDENT: {
    label: 'Student',
    home: '/student',
    description: 'Personal attendance record and alerts',
  },
};

export function homePathForRole(role: Role): string {
  return ROLE_CONFIG[role].home;
}
