/**
 * Module 3 — Faculty & Academic Management types.
 *
 * Mirrors the server DTOs in `server/src/modules/{departments,courses,
 * subjects,divisions,academic-sessions,faculty,faculty-assignments}`.
 */

export const RECORD_STATUSES = ['ACTIVE', 'INACTIVE'] as const;
export type RecordStatus = (typeof RECORD_STATUSES)[number];

// Not an enum: official RCPIT designations ("Head of Department, Professor",
// "Controller of Examination") don't fit a fixed category set — see
// server schema.prisma comment on Teacher.designation.
export type Designation = string;

export const SUBJECT_TYPES = ['THEORY', 'PRACTICAL', 'TUTORIAL'] as const;
export type SubjectType = (typeof SUBJECT_TYPES)[number];

export const ACADEMIC_YEAR_LEVELS = ['FIRST', 'SECOND', 'THIRD', 'FOURTH'] as const;
export type AcademicYearLevel = (typeof ACADEMIC_YEAR_LEVELS)[number];

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface EntityOption {
  value: string;
  label: string;
}

// ---------------------------------------------------------------------------
// Department
// ---------------------------------------------------------------------------

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string | null;
  establishedYear: number | null;
  intake: number | null;
  headOfDepartment: string | null;
  status: RecordStatus;
  courseCount: number;
  facultyCount: number;
  source: string | null;
  sourceUrl: string | null;
  sourceVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentListQuery {
  search?: string;
  status?: RecordStatus;
  page?: number;
  pageSize?: number;
}

export interface DepartmentListResult {
  departments: Department[];
  pagination: Pagination;
}

// ---------------------------------------------------------------------------
// Course
// ---------------------------------------------------------------------------

export interface Course {
  id: string;
  name: string;
  code: string;
  department: { id: string; name: string; code: string };
  durationYears: number;
  status: RecordStatus;
  source: string | null;
  sourceUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CourseListQuery {
  search?: string;
  departmentId?: string;
  status?: RecordStatus;
  page?: number;
  pageSize?: number;
}

export interface CourseListResult {
  courses: Course[];
  pagination: Pagination;
}

// ---------------------------------------------------------------------------
// Subject
// ---------------------------------------------------------------------------

export interface Subject {
  id: string;
  name: string;
  code: string;
  department: { id: string; name: string; code: string };
  course: { id: string; name: string; code: string };
  semester: number;
  credits: number;
  subjectType: SubjectType;
  courseCategory: string | null;
  teachingScheme: string | null;
  status: RecordStatus;
  source: string | null;
  sourceUrl: string | null;
  sourceVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubjectListQuery {
  search?: string;
  departmentId?: string;
  courseId?: string;
  semester?: number;
  status?: RecordStatus;
  page?: number;
  pageSize?: number;
}

export interface SubjectListResult {
  subjects: Subject[];
  pagination: Pagination;
}

// ---------------------------------------------------------------------------
// Division
// ---------------------------------------------------------------------------

export interface Division {
  id: string;
  name: string;
  course: { id: string; name: string; code: string; department: { id: string; name: string } };
  yearOfStudy: AcademicYearLevel;
  academicSession: { id: string; label: string };
  capacity: number | null;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DivisionListQuery {
  search?: string;
  courseId?: string;
  yearOfStudy?: AcademicYearLevel;
  academicSessionId?: string;
  status?: RecordStatus;
  page?: number;
  pageSize?: number;
}

export interface DivisionListResult {
  divisions: Division[];
  pagination: Pagination;
}

// ---------------------------------------------------------------------------
// Academic Year (session)
// ---------------------------------------------------------------------------

export interface AcademicSession {
  id: string;
  label: string;
  startDate: string | null;
  endDate: string | null;
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicSessionListQuery {
  status?: RecordStatus;
  page?: number;
  pageSize?: number;
}

export interface AcademicSessionListResult {
  academicSessions: AcademicSession[];
  pagination: Pagination;
}

// ---------------------------------------------------------------------------
// Faculty
// ---------------------------------------------------------------------------

export interface Faculty {
  id: string;
  user: { id: string; name: string; email: string; role: 'TEACHER' };
  employeeId: string;
  department: { id: string; name: string; code: string };
  designation: Designation;
  qualification: string;
  specialization: string | null;
  experience: string | null;
  mobile: string | null;
  profilePhoto: string | null;
  status: RecordStatus;
  source: string | null;
  sourceUrl: string | null;
  sourceVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FacultyOptions {
  departments: EntityOption[];
  designations: EntityOption[];
  statuses: EntityOption[];
}

export type FacultySortBy = 'name' | 'employeeId' | 'designation';
export type SortDir = 'asc' | 'desc';

export interface FacultyListQuery {
  search?: string;
  departmentId?: string;
  designation?: Designation;
  status?: RecordStatus;
  sortBy?: FacultySortBy;
  sortDir?: SortDir;
  page?: number;
  pageSize?: number;
}

export interface FacultyListResult {
  faculty: Faculty[];
  pagination: Pagination;
}

export interface CreateFacultyResponse {
  faculty: Faculty;
  temporaryPassword: string;
  message: string;
}

export interface UpdateFacultyResponse {
  faculty: Faculty;
  message: string;
}

export interface FacultyAssignmentSummary {
  id: string;
  subject: { id: string; name: string; code: string };
  academicSession: { id: string; label: string };
  status: RecordStatus;
}

export interface FacultyProfileResult {
  faculty: Faculty;
  assignments: FacultyAssignmentSummary[];
}

// ---------------------------------------------------------------------------
// Faculty-Subject Assignment
// ---------------------------------------------------------------------------

export interface FacultyAssignment {
  id: string;
  teacher: { id: string; name: string; department: { id: string; name: string } };
  subject: { id: string; name: string; code: string; semester: number; course: { id: string; name: string } };
  academicSession: { id: string; label: string };
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
}

export interface FacultyAssignmentListQuery {
  search?: string;
  teacherId?: string;
  subjectId?: string;
  departmentId?: string;
  status?: RecordStatus;
  page?: number;
  pageSize?: number;
}

export interface FacultyAssignmentListResult {
  assignments: FacultyAssignment[];
  pagination: Pagination;
}
