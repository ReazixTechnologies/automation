import { api } from '@/lib/api';
import type { AddStudentFormValues, EditStudentFormValues } from '@/lib/studentValidation';
import type {
  CreateStudentResponse,
  Student,
  StudentListQuery,
  StudentListResult,
  StudentOptions,
  StudentStats,
  UpdateStudentResponse,
} from '@/types/student';

/** Drops empty/undefined values so the query string only carries active filters. */
function toSearchParams(query: StudentListQuery): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `?${search}` : '';
}

export const studentApi = {
  getOptions: () => api.get<StudentOptions>('/students/options'),

  getStats: () => api.get<StudentStats>('/students/stats'),

  list: (query: StudentListQuery) =>
    api.get<StudentListResult>(`/students${toSearchParams(query)}`),

  getById: (id: string) => api.get<{ student: Student }>(`/students/${id}`),

  create: (values: AddStudentFormValues) =>
    api.post<CreateStudentResponse>('/students', values),

  // Email is intentionally excluded — see StudentForm for why it is read-only on edit.
  update: (id: string, values: EditStudentFormValues) =>
    api.put<UpdateStudentResponse>(`/students/${id}`, values),

  setStatus: (id: string, enrollmentStatus: 'ACTIVE' | 'INACTIVE') =>
    api.patch<UpdateStudentResponse>(`/students/${id}/status`, { enrollmentStatus }),
};
