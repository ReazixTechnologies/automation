import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, History } from 'lucide-react';
import { SessionStatusBadge } from '@/components/attendance/SessionStatusBadge';
import { LoadErrorPanel, SkeletonBlock } from '@/components/student-attendance/AttendanceBits';
import { DateRangeFilter } from '@/components/teacher-reports/DateRangeFilter';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { liveAttendanceApi } from '@/lib/attendanceApi';
import { formatClock, formatDay } from '@/lib/attendanceFormat';
import type { AttendanceSessionStatus } from '@/types/admin';
import type { DateRange, TeacherOptions } from '@/types/attendance';

type Result = Awaited<ReturnType<typeof liveAttendanceApi.teacherSessions>>;

/** The signed-in teacher's own sessions (Module 5/6 data, scoped server-side). Rows open the existing session monitor. */
export default function TeacherSessionHistoryPage() {
  const [options, setOptions] = useState<TeacherOptions | null>(null);
  const [range, setRange] = useState<DateRange>({});
  const [subjectId, setSubjectId] = useState('');
  const [divisionId, setDivisionId] = useState('');
  const [status, setStatus] = useState<AttendanceSessionStatus | ''>('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    liveAttendanceApi.teacherOptions().then(setOptions).catch(setError);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    liveAttendanceApi
      .teacherSessions(
        { ...range, subjectId: subjectId || undefined, divisionId: divisionId || undefined, status: status || undefined, page, pageSize: 20 },
        { signal: controller.signal, timeoutMs: 15_000 },
      )
      .then((data) => !controller.signal.aborted && setResult(data))
      .catch((err) => !controller.signal.aborted && setError(err));
    return () => controller.abort();
  }, [range, subjectId, divisionId, status, page, retryKey]);

  // Division filter only offers divisions that actually appear in this teacher's sessions.
  const divisionOptions = [...new Map((result?.sessions ?? []).filter((s) => s.division).map((s) => [s.division?.id ?? '', s.division?.name ?? ''])).entries()].map(
    ([value, label]) => ({ value, label: `Division ${label}` }),
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Session History</h1>
        <p className="mt-1 text-sm text-muted">Every attendance session you have run. Open one to see its live monitor or final record.</p>
      </div>

      <section className="flex flex-col gap-3 rounded-[--radius-card] border border-line bg-surface p-4 sm:p-5">
        <DateRangeFilter value={range} onChange={(r) => { setRange(r); setPage(1); }} academicYear={options?.academicYear ?? null} />
        <div className="grid gap-3 sm:grid-cols-3">
          <Select
            label="Subject"
            value={subjectId}
            onChange={(e) => { setSubjectId(e.target.value); setPage(1); }}
            options={(options?.subjects ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
            placeholder="All your subjects"
          />
          {divisionOptions.length > 0 && (
            <Select label="Division" value={divisionId} onChange={(e) => { setDivisionId(e.target.value); setPage(1); }} options={divisionOptions} placeholder="All divisions" />
          )}
          <Select
            label="Status"
            value={status}
            onChange={(e) => { setStatus(e.target.value as AttendanceSessionStatus | ''); setPage(1); }}
            options={[
              { value: 'OPEN', label: 'Active' },
              { value: 'CLOSED', label: 'Closed' },
              { value: 'EXPIRED', label: 'Expired' },
            ]}
            placeholder="All statuses"
          />
        </div>
      </section>

      {error ? (
        <LoadErrorPanel error={error} onRetry={() => setRetryKey((k) => k + 1)} />
      ) : !result ? (
        <SkeletonBlock className="h-64" />
      ) : result.sessions.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface px-6 py-14 text-center">
          <History aria-hidden="true" className="size-7 text-navy" />
          <p className="text-sm text-muted">No attendance sessions are available yet.</p>
        </div>
      ) : (
        <section className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
          <ul className="divide-y divide-line md:hidden">
            {result.sessions.map((s) => (
              <li key={s.id}>
                <Link to={`/teacher/attendance/session/${s.id}`} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{s.subject.name}</p>
                    <p className="text-xs text-muted">
                      {formatDay(s.date)} · started {formatClock(s.startedAt)} · {s.presentCount} present
                      {s.eligibleCount !== null ? ` of ${s.eligibleCount}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <SessionStatusBadge status={s.status} />
                    <ChevronRight aria-hidden="true" className="size-4 text-muted" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-semibold">Subject</th>
                  <th className="px-4 py-3 font-semibold">Division</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Started</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Present</th>
                  <th className="px-4 py-3 text-right font-semibold">Eligible</th>
                  <th className="px-4 py-3 font-semibold"><span className="sr-only">Open</span></th>
                </tr>
              </thead>
              <tbody>
                {result.sessions.map((s) => (
                  <tr key={s.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{s.subject.name}</p>
                      <p className="font-mono text-xs text-muted">{s.subject.code}</p>
                    </td>
                    <td className="px-4 py-3 text-ink">{s.division?.name ?? 'All'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink">{formatDay(s.date)}</td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-ink">{formatClock(s.startedAt)}</td>
                    <td className="px-4 py-3"><SessionStatusBadge status={s.status} /></td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">{s.presentCount}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-ink">
                      {s.eligibleCount ?? <span className="text-xs text-muted">Not available</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/teacher/attendance/session/${s.id}`} className="font-semibold text-navy hover:underline">Open</Link>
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
            onPageChange={setPage}
            itemLabel="sessions"
          />
        </section>
      )}
    </div>
  );
}
