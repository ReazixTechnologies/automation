import { api } from '@/lib/api';
import type {
  AcademicSession,
  AcademicSessionListQuery,
  AcademicSessionListResult,
  Course,
  CourseListQuery,
  CourseListResult,
  Department,
  DepartmentListQuery,
  DepartmentListResult,
  Division,
  DivisionListQuery,
  DivisionListResult,
  RecordStatus,
  Subject,
  SubjectListQuery,
  SubjectListResult,
} from '@/types/academic';

/** Drops empty/undefined values so the query string only carries active filters. */
function toSearchParams(query: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `?${search}` : '';
}

export interface DepartmentFormValues {
  name: string;
  code: string;
  description?: string;
  establishedYear?: number | string;
  intake?: number | string;
  headOfDepartment?: string;
  status: RecordStatus;
}

export const departmentApi = {
  list: (query: DepartmentListQuery) => api.get<DepartmentListResult>(`/departments${toSearchParams(query)}`),
  listAll: () => api.get<{ departments: Department[] }>('/departments/all'),
  create: (values: DepartmentFormValues) =>
    api.post<{ department: Department; message: string }>('/departments', values),
  update: (id: string, values: DepartmentFormValues) =>
    api.put<{ department: Department; message: string }>(`/departments/${id}`, values),
  setStatus: (id: string, status: RecordStatus) =>
    api.patch<{ department: Department; message: string }>(`/departments/${id}/status`, { status }),
};

export interface CourseFormValues {
  name: string;
  code: string;
  departmentId: string;
  durationYears: number | string;
  status: RecordStatus;
}

export const courseApi = {
  list: (query: CourseListQuery) => api.get<CourseListResult>(`/courses${toSearchParams(query)}`),
  listAll: () => api.get<{ courses: Course[] }>('/courses/all'),
  create: (values: CourseFormValues) => api.post<{ course: Course; message: string }>('/courses', values),
  update: (id: string, values: CourseFormValues) =>
    api.put<{ course: Course; message: string }>(`/courses/${id}`, values),
  setStatus: (id: string, status: RecordStatus) =>
    api.patch<{ course: Course; message: string }>(`/courses/${id}/status`, { status }),
};

export interface SubjectFormValues {
  name: string;
  code: string;
  departmentId: string;
  courseId: string;
  semester: number | string;
  credits: number | string;
  subjectType: string;
  courseCategory?: string;
  status: RecordStatus;
}

export const subjectApi = {
  list: (query: SubjectListQuery) => api.get<SubjectListResult>(`/subjects${toSearchParams(query)}`),
  listAll: () => api.get<{ subjects: Subject[] }>('/subjects/all'),
  getById: (id: string) => api.get<{ subject: Subject }>(`/subjects/${id}`),
  create: (values: SubjectFormValues) => api.post<{ subject: Subject; message: string }>('/subjects', values),
  update: (id: string, values: SubjectFormValues) =>
    api.put<{ subject: Subject; message: string }>(`/subjects/${id}`, values),
  setStatus: (id: string, status: RecordStatus) =>
    api.patch<{ subject: Subject; message: string }>(`/subjects/${id}/status`, { status }),
};

export interface DivisionFormValues {
  name: string;
  courseId: string;
  yearOfStudy: string;
  academicSessionId: string;
  capacity?: number | string;
  status: RecordStatus;
}

export const divisionApi = {
  list: (query: DivisionListQuery) => api.get<DivisionListResult>(`/divisions${toSearchParams(query)}`),
  create: (values: DivisionFormValues) => api.post<{ division: Division; message: string }>('/divisions', values),
  update: (id: string, values: DivisionFormValues) =>
    api.put<{ division: Division; message: string }>(`/divisions/${id}`, values),
  setStatus: (id: string, status: RecordStatus) =>
    api.patch<{ division: Division; message: string }>(`/divisions/${id}/status`, { status }),
};

export interface AcademicSessionFormValues {
  label: string;
  startDate?: string;
  endDate?: string;
  status: RecordStatus;
}

export const academicSessionApi = {
  listAll: () => api.get<{ academicSessions: AcademicSession[] }>('/academic-years/all'),
  list: (query: AcademicSessionListQuery) =>
    api.get<AcademicSessionListResult>(`/academic-years${toSearchParams(query)}`),
  create: (values: AcademicSessionFormValues) =>
    api.post<{ academicSession: AcademicSession; message: string }>('/academic-years', values),
  update: (id: string, values: AcademicSessionFormValues) =>
    api.put<{ academicSession: AcademicSession; message: string }>(`/academic-years/${id}`, values),
  setStatus: (id: string, status: RecordStatus) =>
    api.patch<{ academicSession: AcademicSession; message: string }>(`/academic-years/${id}/status`, { status }),
  activate: (id: string) =>
    api.patch<{ academicSession: AcademicSession; message: string }>(`/academic-years/${id}/activate`),
};
