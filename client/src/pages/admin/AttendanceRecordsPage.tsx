import { useCallback, useEffect, useRef, useState } from 'react';
import { ClipboardList, RefreshCw } from 'lucide-react';
import { useAttendanceFilterOptions } from '@/components/attendance/useAttendanceFilterOptions';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { attendanceApi } from '@/lib/adminApi';
import type { AttendanceRecordListQuery, AttendanceRecordListResult } from '@/types/admin';

const DEFAULT_QUERY: AttendanceRecordListQuery = { page: 1, pageSize: 20 };

const STATUS_TONE: Record<string, string> = {
  PRESENT: 'bg-success-50 text-success',
  ABSENT: 'bg-danger-50 text-danger',
  LATE: 'bg-warning-50 text-ink',
  EXCUSED: 'bg-navy-50 text-navy',
};

function formatDate(iso: string): string {
  // Session dates are the institute's calendar date stored at UTC midnight.
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function statusLabel(status: string): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

export default function AttendanceRecordsPage() {
  const [query, setQuery] = useState<AttendanceRecordListQuery>(DEFAULT_QUERY);
  const [result, setResult] = useState<AttendanceRecordListResult | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [searchDraft, setSearchDraft] = useState('');
  const { subjects, teachers } = useAttendanceFilterOptions();

  const requestIdRef = useRef(0);

  const patchQuery = (patch: Partial<AttendanceRecordListQuery>) => setQuery((current) => ({ ...current, ...patch }));

  const fetchList = useCallback((activeQuery: AttendanceRecordListQuery) => {
    const requestId = ++requestIdRef.current;
    setStatus('loading');
    attendanceApi
      .listRecords(activeQuery)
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
        <h1 className="text-2xl font-bold tracking-tight text-navy">Attendance Records</h1>
        <p className="mt-1 text-sm text-muted">
          Individual student attendance marks, recorded when a student scans a teacher’s live attendance QR code.
        </p>
      </div>

      <div className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-5 lg:items-end">
          <div className="sm:col-span-2 lg:col-span-1">
            <TextField
              label="Search"
              placeholder="Search by student name or PRN…"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
            />
          </div>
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
          <div>
            <TextField
              label="Date"
              type="date"
              value={query.date ?? ''}
              onChange={(e) => patchQuery({ date: e.target.value || undefined, page: 1 })}
            />
          </div>
          <div>
            <Select
              label="Status"
              value={query.status ?? ''}
              onChange={(e) => patchQuery({ status: (e.target.value || undefined) as AttendanceRecordListQuery['status'], page: 1 })}
              options={[
                { value: 'PRESENT', label: 'Present' },
                { value: 'ABSENT', label: 'Absent' },
                { value: 'LATE', label: 'Late' },
                { value: 'EXCUSED', label: 'Excused' },
              ]}
              placeholder="All statuses"
            />
          </div>
        </div>

        {status === 'loading' && (
          <div className="flex items-center justify-center px-6 py-16 text-sm text-muted">Loading records…</div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <p className="font-semibold text-ink">Unable to load attendance records.</p>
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

        {status === 'ready' && result && result.records.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-navy-50">
              <ClipboardList aria-hidden="true" className="size-6 text-navy" />
            </span>
            <p className="font-semibold text-ink">No attendance records available.</p>
            <p className="max-w-sm text-sm text-muted">
              Records will appear here once attendance has actually been marked for a session.
            </p>
          </div>
        )}

        {status === 'ready' && result && result.records.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">Subject</th>
                    <th className="px-4 py-3 font-semibold">Teacher</th>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Time</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Method</th>
                  </tr>
                </thead>
                <tbody>
                  {result.records.map((record) => (
                    <tr key={record.id} className="border-b border-line last:border-0 hover:bg-canvas/60">
                      <td className="px-4 py-3 font-semibold text-ink">
                        {record.student.name} <span className="text-muted">({record.student.prn})</span>
                      </td>
                      <td className="px-4 py-3 text-ink">
                        {record.subject.name} <span className="text-muted">({record.subject.code})</span>
                      </td>
                      <td className="px-4 py-3 text-ink">{record.teacher?.name ?? '—'}</td>
                      <td className="px-4 py-3 text-ink">{formatDate(record.date)}</td>
                      <td className="px-4 py-3 tabular-nums text-ink">{formatTime(record.markedAt)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_TONE[record.status] ?? 'bg-navy-50 text-navy'}`}
                        >
                          {statusLabel(record.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-ink">{record.method ?? '—'}</td>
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
              itemLabel="records"
            />
          </>
        )}
      </div>
    </div>
  );
}
