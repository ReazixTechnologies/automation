/**
 * Mirrors `server/src/modules/students/students.schemas.ts` and
 * `students.service.ts` → `StudentDTO`. Kept in one place so the list page,
 * the form and the profile view all agree on the same shape.
 */

export const DEPARTMENTS = [
  'INFORMATION_TECHNOLOGY',
  'COMPUTER_ENGINEERING',
  'ARTIFICIAL_INTELLIGENCE_DATA_SCIENCE',
  'ARTIFICIAL_INTELLIGENCE_MACHINE_LEARNING',
  'DATA_SCIENCE',
  'ELECTRONICS_TELECOMMUNICATION',
  'MECHANICAL_ENGINEERING',
  'CIVIL_ENGINEERING',
  'ELECTRICAL_ENGINEERING',
] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const COURSES = ['BTECH', 'MTECH', 'DIPLOMA'] as const;
export type Course = (typeof COURSES)[number];

export const ACADEMIC_YEARS = ['FIRST', 'SECOND', 'THIRD', 'FOURTH'] as const;
export type AcademicYear = (typeof ACADEMIC_YEARS)[number];

export const DIVISIONS = ['A', 'B', 'C', 'D'] as const;
export type Division = (typeof DIVISIONS)[number];

export const ENROLLMENT_STATUSES = ['ACTIVE', 'INACTIVE'] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export interface StudentOption<T extends string = string> {
  value: T;
  label: string;
}

export interface StudentOptions {
  departments: StudentOption<Department>[];
  courses: StudentOption<Course>[];
  years: StudentOption<AcademicYear>[];
  divisions: StudentOption<Division>[];
  statuses: StudentOption<EnrollmentStatus>[];
}

export interface Student {
  id: string;
  user: { id: string; name: string; email: string; role: 'STUDENT' };
  prn: string;
  rollNumber: string;
  department: Department;
  course: Course;
  year: AcademicYear;
  division: Division;
  mobile: string;
  profilePhoto: string | null;
  dateOfBirth: string | null;
  address: string | null;
  enrollmentStatus: EnrollmentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StudentPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface StudentListResult {
  students: Student[];
  pagination: StudentPagination;
}

export interface StudentStats {
  total: number;
  active: number;
  inactive: number;
  byYear: Record<AcademicYear, number>;
}

export type StudentSortBy = 'name' | 'prn' | 'rollNumber' | 'year';
export type SortDir = 'asc' | 'desc';

export interface StudentListQuery {
  search?: string;
  department?: Department;
  year?: AcademicYear;
  division?: Division;
  status?: EnrollmentStatus;
  sortBy?: StudentSortBy;
  sortDir?: SortDir;
  page?: number;
  pageSize?: number;
}

export interface CreateStudentResponse {
  student: Student;
  temporaryPassword: string;
  message: string;
}

export interface UpdateStudentResponse {
  student: Student;
  message: string;
}
