import { api } from '@/lib/api';
import type { RegistrationRequest } from '@/types/registrations';

/** Fired after an approve/reject so the sidebar badge refreshes its count. */
export const REGISTRATIONS_CHANGED_EVENT = 'smartattend:registrations-changed';

export const registrationsApi = {
  list: (role?: 'STUDENT' | 'TEACHER') =>
    api.get<{ requests: RegistrationRequest[] }>(`/registrations${role ? `?role=${role}` : ''}`),
  count: () => api.get<{ pending: number }>('/registrations/count'),
  approve: (id: string) => api.post<{ message: string }>(`/registrations/${id}/approve`),
  reject: (id: string, reason?: string) =>
    api.post<{ message: string }>(`/registrations/${id}/reject`, reason ? { reason } : {}),
};
