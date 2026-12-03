import { api } from '@/lib/api';
import type {
  Assessment,
  AssessmentDetail,
  AssessmentFormValues,
  AssessmentListQuery,
  AssessmentListResult,
  MarkEntryInput,
  MarksOptions,
  MyMarks,
} from '@/types/marks';

function toSearchParams(query: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `?${search}` : '';
}

type Message = { message: string };

export const marksApi = {
  options: () => api.get<MarksOptions>('/marks/options'),
  list: (query: AssessmentListQuery, signal?: AbortSignal) =>
    api.get<AssessmentListResult>(`/marks/assessments${toSearchParams(query)}`, { signal, timeoutMs: 15_000 }),
  create: (values: AssessmentFormValues) => api.post<{ assessment: Assessment } & Message>('/marks/assessments', values),
  get: (id: string) => api.get<AssessmentDetail>(`/marks/assessments/${id}`),
  update: (id: string, values: Pick<AssessmentFormValues, 'title' | 'type' | 'maxMarks' | 'examDate'>) =>
    api.put<{ assessment: Assessment } & Message>(`/marks/assessments/${id}`, values),
  saveMarks: (id: string, entries: MarkEntryInput[]) =>
    api.put<{ saved: number; cleared: number } & Message>(`/marks/assessments/${id}/marks`, { entries }),
  publish: (id: string, published: boolean) =>
    api.post<{ assessment: Assessment } & Message>(`/marks/assessments/${id}/publish`, { published }),
  remove: (id: string) => api.delete<Message>(`/marks/assessments/${id}`),
  mine: () => api.get<MyMarks>('/marks/me'),
};
