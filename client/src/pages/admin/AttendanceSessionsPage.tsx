import { useCallback, useEffect, useRef, useState } from 'react';
import { ClipboardCheck, RefreshCw } from 'lucide-react';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { attendanceApi } from '@/lib/adminApi';
import type { AttendanceSessionListQuery, AttendanceSessionListResult } from '@/types/admin';

const DEFAULT_QUERY: AttendanceSessionListQuery = { page: 1, pageSize: 20 };

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function AttendanceSessionsPage() {
  const [query, setQuery] = useState<AttendanceSessionListQuery>(DEFAULT_QUERY);
  const [result, setResult] = useState<AttendanceSessionListResult | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const requestIdRef = useRef(0);

  const patchQuery = (patch: Partial<AttendanceSessionListQuery>) => setQuery((current) => ({ ...current, ...patch }));

  const fetchList = useCallback((activeQuery: AttendanceSessionListQuery) => {
    const requestId = ++requestIdRef.current;
    setStatus('loading');
    attendanceApi
      .listSessions(activeQuery)
      .then((data) => {
        if (requestId !== requestIdRef.current) return;
        setResult(data);
        setStatus('ready');
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setStatus('error');
      });
  }, []);

  useEffect(() => {
    fetchList(query);
  }, [query, fetchList]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Attendance Sessions</h1>
        <p className="mt-1 text-sm text-muted">
          Sessions opened for attendance capture. QR-based marking is not enabled yet — this page reflects the real
          database as it fills up.
        </p>
      </div>

      <div className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-end sm:p-5">
          <div className="sm:w-48">
            <TextField
              label="Date"
              type="date"
              value={query.date ?? ''}
              onChange={(e) => patchQuery({ date: e.target.value || undefined, page: 1 })}
            />
          </div>
          <div className="sm:w-48">
            <Select
              label="Status"
              value={query.status ?? ''}
              onChange={(e) => patchQuery({ status: (e.target.value || undefined) as AttendanceSessionListQuery['status'], page: 1 })}
              options={[
                { value: 'OPEN', label: 'Open' },
                { value: 'CLOSED', label: 'Closed' },
              ]}
              placeholder="All statuses"
            />
          </div>
        </div>

        {status === 'loading' && (
          <div className="flex items-center justify-center px-6 py-16 text-sm text-muted">Loading sessions…</div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <p className="font-semibold text-ink">Unable to load attendance sessions.</p>
            <button
              type="button"
              onClick={() => fetchList(query)}
              className="inline-flex items-center gap-2 rounded-[--radius-field] border border-line-strong px-4 py-2 text-sm font-semibold text-navy transition-colors hover:bg-navy-50"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Try Again
            </button>
          </div>
        )}

        {status === 'ready' && result && result.sessions.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-navy-50">
              <ClipboardCheck aria-hidden="true" className="size-6 text-navy" />
            </span>
            <p className="font-semibold text-ink">No attendance sessions available.</p>
            <p className="max-w-sm text-sm text-muted">
              Attendance capture has not been used yet. This page will populate automatically once sessions are
              recorded.
            </p>
          </div>
        )}

        {status === 'ready' && result && result.sessions.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 font-semibold">Subject</th>
                    <th className="px-4 py-3 font-semibold">Teacher</th>
                    <th className="px-4 py-3 font-semibold">Division</th>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Time</th>
                    <th className="px-4 py-3 font-semibold">Present</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {result.sessions.map((session) => (
                    <tr key={session.id} className="border-b border-line last:border-0 hover:bg-canvas/60">
                      <td className="px-4 py-3 font-semibold text-ink">
                        {session.subject.name} <span className="text-muted">({session.subject.code})</span>
                      </td>
                      <td className="px-4 py-3 text-ink">{session.teacher?.name ?? '—'}</td>
                      <td className="px-4 py-3 text-ink">{session.division?.name ?? '—'}</td>
                      <td className="px-4 py-3 text-ink">{formatDate(session.date)}</td>
                      <td className="px-4 py-3 text-ink">
                        {session.startTime}–{session.endTime}
                      </td>
                      <td className="px-4 py-3 text-ink">{session.presentCount}</td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            session.status === 'OPEN'
                              ? 'inline-flex items-center rounded-full bg-success-50 px-2.5 py-1 text-xs font-semibold text-success'
                              : 'inline-flex items-center rounded-full bg-navy-50 px-2.5 py-1 text-xs font-semibold text-navy'
                          }
                        >
                          {session.status === 'OPEN' ? 'Open' : 'Closed'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              page={result.pagination.page}
              pageSize={result.pagination.pageSize}
              total={result.pagination.total}
              totalPages={result.pagination.totalPages}
              onPageChange={(page) => patchQuery({ page })}
              itemLabel="sessions"
            />
          </>
        )}
      </div>
    </div>
  );
}
