import { api } from '@/lib/api';
import type { RecordStatus } from '@/types/academic';
import type { TimetableEntry, TimetableListQuery, TimetableListResult } from '@/types/timetable';

function toSearchParams(query: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `?${search}` : '';
}

export interface TimetableFormValues {
  departmentId: string;
  courseId: string;
  yearOfStudy: string;
  semester: number | string;
  divisionId?: string;
  subjectId: string;
  teacherId?: string;
  academicSessionId: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  classroom?: string;
  status: RecordStatus;
}

export const timetableApi = {
  // One endpoint, scoped server-side by caller role — ADMIN gets every filter
  // honoured; TEACHER/STUDENT get their own schedule regardless of filters.
  list: (query: TimetableListQuery) => api.get<TimetableListResult>(`/timetable${toSearchParams(query)}`),

  create: (values: TimetableFormValues) =>
    api.post<{ timetable: TimetableEntry; message: string }>('/timetable', values),

  update: (id: string, values: TimetableFormValues) =>
    api.put<{ timetable: TimetableEntry; message: string }>(`/timetable/${id}`, values),

  setStatus: (id: string, status: RecordStatus) =>
    api.patch<{ timetable: TimetableEntry; message: string }>(`/timetable/${id}/status`, { status }),
};
