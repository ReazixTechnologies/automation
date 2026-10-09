import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardCheck, RefreshCw } from 'lucide-react';
import { SessionStatusBadge } from '@/components/attendance/SessionStatusBadge';
import { useAttendanceFilterOptions } from '@/components/attendance/useAttendanceFilterOptions';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { attendanceApi } from '@/lib/adminApi';
import type { AttendanceSessionListQuery, AttendanceSessionListResult } from '@/types/admin';

const DEFAULT_QUERY: AttendanceSessionListQuery = { page: 1, pageSize: 20, sort: 'newest' };

function formatDate(iso: string): string {
  // Session dates are the institute's calendar date stored at UTC midnight.
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export default function AttendanceSessionsPage() {
  const [query, setQuery] = useState<AttendanceSessionListQuery>(DEFAULT_QUERY);
  const [result, setResult] = useState<AttendanceSessionListResult | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [searchDraft, setSearchDraft] = useState('');
  const navigate = useNavigate();
  const { subjects, teachers } = useAttendanceFilterOptions();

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

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (searchDraft !== (query.search ?? '')) patchQuery({ search: searchDraft, page: 1 });
    }, 350);
    return () => window.clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Attendance Sessions</h1>
        <p className="mt-1 text-sm text-muted">
          Every dynamic QR attendance session teachers have started. Present counts are calculated from the actual
          attendance records.
        </p>
      </div>

      <div className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-6 lg:items-end">
          <div className="sm:col-span-2 lg:col-span-1">
            <TextField
              label="Search"
              placeholder="Subject or teacher…"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
            />
          </div>
          <TextField
            label="Date"
            type="date"
            value={query.date ?? ''}
            onChange={(e) => patchQuery({ date: e.target.value || undefined, page: 1 })}
          />
          <Select
            label="Subject"
            value={query.subjectId ?? ''}
            onChange={(e) => patchQuery({ subjectId: e.target.value || undefined, page: 1 })}
            options={subjects}
            placeholder="All subjects"
          />
          <Select
            label="Teacher"
            value={query.teacherId ?? ''}
            onChange={(e) => patchQuery({ teacherId: e.target.value || undefined, page: 1 })}
            options={teachers}
            placeholder="All teachers"
          />
          <Select
            label="Status"
            value={query.status ?? ''}
            onChange={(e) =>
              patchQuery({ status: (e.target.value || undefined) as AttendanceSessionListQuery['status'], page: 1 })
            }
            options={[
              { value: 'OPEN', label: 'Active' },
              { value: 'EXPIRED', label: 'Expired' },
              { value: 'CLOSED', label: 'Closed' },
            ]}
            placeholder="All statuses"
          />
          <Select
            label="Sort"
            value={query.sort ?? 'newest'}
            onChange={(e) => patchQuery({ sort: e.target.value as AttendanceSessionListQuery['sort'], page: 1 })}
            options={[
              { value: 'newest', label: 'Newest first' },
              { value: 'oldest', label: 'Oldest first' },
              { value: 'most-present', label: 'Most present' },
              { value: 'subject', label: 'Subject (A–Z)' },
            ]}
          />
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
              Sessions appear here once a teacher starts attendance for a scheduled class.
            </p>
          </div>
        )}

        {status === 'ready' && result && result.sessions.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 font-semibold">Subject</th>
                    <th className="px-4 py-3 font-semibold">Teacher</th>
                    <th className="px-4 py-3 font-semibold">Division</th>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Started</th>
                    <th className="px-4 py-3 font-semibold">Present</th>
                    <th className="px-4 py-3 font-semibold">Last attendance</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">
                      <span className="sr-only">Details</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.sessions.map((session) => (
                    <tr
                      key={session.id}
                      onClick={() => navigate(`/admin/attendance/sessions/${session.id}`)}
                      className="cursor-pointer border-b border-line last:border-0 hover:bg-canvas/60"
                    >
                      <td className="px-4 py-3 font-semibold text-ink">
                        {session.subject.name} <span className="font-normal text-muted">({session.subject.code})</span>
                      </td>
                      <td className="px-4 py-3 text-ink">{session.teacher?.name ?? '—'}</td>
                      <td className="px-4 py-3 text-ink">{session.division?.name ?? 'All'}</td>
                      <td className="px-4 py-3 text-ink">{formatDate(session.date)}</td>
                      <td className="px-4 py-3 text-ink">{formatTime(session.startedAt)}</td>
                      <td className="px-4 py-3 font-semibold text-ink">{session.presentCount}</td>
                      <td className="px-4 py-3 tabular-nums text-ink">
                        {session.lastMarkedAt ? formatTime(session.lastMarkedAt) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <SessionStatusBadge status={session.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/admin/attendance/sessions/${session.id}`}
                          onClick={(event) => event.stopPropagation()}
                          className="font-semibold text-navy hover:underline"
                        >
                          View details
                        </Link>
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
