import { api } from '@/lib/api';
import type {
  CreateFacultyResponse,
  FacultyAssignment,
  FacultyAssignmentListQuery,
  FacultyAssignmentListResult,
  FacultyListQuery,
  FacultyListResult,
  FacultyOptions,
  FacultyProfileResult,
  RecordStatus,
  UpdateFacultyResponse,
} from '@/types/academic';

function toSearchParams(query: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `?${search}` : '';
}

export interface FacultyFormValues {
  name: string;
  email?: string;
  employeeId: string;
  // Not published by RCPIT for any faculty member — optional.
  mobile?: string;
  departmentId: string;
  designation: string;
  qualification: string;
  specialization?: string;
  experience?: string;
  profilePhoto?: string;
  status: RecordStatus;
}

export const facultyApi = {
  getOptions: () => api.get<FacultyOptions>('/faculty/options'),

  list: (query: FacultyListQuery) => api.get<FacultyListResult>(`/faculty${toSearchParams(query)}`),

  getById: (id: string) => api.get<FacultyProfileResult>(`/faculty/${id}`),

  create: (values: FacultyFormValues) => api.post<CreateFacultyResponse>('/faculty', values),

  // Email is intentionally excluded on edit — mirrors Module 2's Student form.
  update: (id: string, values: Omit<FacultyFormValues, 'email'>) =>
    api.put<UpdateFacultyResponse>(`/faculty/${id}`, values),

  setStatus: (id: string, status: RecordStatus) =>
    api.patch<UpdateFacultyResponse>(`/faculty/${id}/status`, { status }),
};

export interface FacultyAssignmentFormValues {
  teacherId: string;
  subjectId: string;
  academicSessionId: string;
  status: RecordStatus;
}

export const facultyAssignmentApi = {
  list: (query: FacultyAssignmentListQuery) =>
    api.get<FacultyAssignmentListResult>(`/faculty-assignments${toSearchParams(query)}`),

  create: (values: FacultyAssignmentFormValues) =>
    api.post<{ assignment: FacultyAssignment; message: string }>('/faculty-assignments', values),

  update: (id: string, values: FacultyAssignmentFormValues) =>
    api.put<{ assignment: FacultyAssignment; message: string }>(`/faculty-assignments/${id}`, values),

  setStatus: (id: string, status: RecordStatus) =>
    api.patch<{ assignment: FacultyAssignment; message: string }>(`/faculty-assignments/${id}/status`, { status }),
};
