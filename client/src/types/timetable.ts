import type { AcademicYearLevel, RecordStatus } from '@/types/academic';

export const DAYS_OF_WEEK = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'] as const;
export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

/** The weekly grid view shows Monday-Saturday, matching the spec's own grid header — Sunday remains a selectable day for data entry. */
export const GRID_DAYS: DayOfWeek[] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

export const DAY_LABELS: Record<DayOfWeek, string> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
};

export const DAY_SHORT_LABELS: Record<DayOfWeek, string> = {
  MONDAY: 'Mon',
  TUESDAY: 'Tue',
  WEDNESDAY: 'Wed',
  THURSDAY: 'Thu',
  FRIDAY: 'Fri',
  SATURDAY: 'Sat',
  SUNDAY: 'Sun',
};

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface TimetableEntry {
  id: string;
  department: { id: string; name: string; code: string };
  course: { id: string; name: string; code: string };
  yearOfStudy: AcademicYearLevel;
  semester: number;
  division: { id: string; name: string } | null;
  subject: { id: string; name: string; code: string };
  teacher: { id: string; name: string } | null;
  academicSession: { id: string; label: string };
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  classroom: string | null;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TimetableListQuery {
  search?: string;
  academicSessionId?: string;
  departmentId?: string;
  courseId?: string;
  yearOfStudy?: AcademicYearLevel;
  semester?: number;
  divisionId?: string;
  teacherId?: string;
  subjectId?: string;
  day?: DayOfWeek;
  status?: RecordStatus;
  page?: number;
  pageSize?: number;
}

export interface TimetableListResult {
  timetable: TimetableEntry[];
  pagination: Pagination;
  /** Present only for TEACHER/STUDENT callers — false when their academic grouping couldn't be resolved at all. */
  matched?: boolean;
}
