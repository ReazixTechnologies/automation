import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Info, List } from 'lucide-react';
import { LoadErrorPanel, RecordStatusPill, SkeletonBlock } from '@/components/student-attendance/AttendanceBits';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { liveAttendanceApi } from '@/lib/attendanceApi';
import { formatClock, formatDay } from '@/lib/attendanceFormat';
import { cn } from '@/lib/cn';
import type { RecordStatusValue, StudentCalendar, StudentHistoryQuery, StudentHistoryResult, StudentRecord } from '@/types/attendance';

const PAGE_SIZE = 15;
const REQUEST_TIMEOUT_MS = 10_000;

type Tab = 'list' | 'calendar';

// ---------------------------------------------------------------------------
// List view
// ---------------------------------------------------------------------------

function HistoryList({ subjects }: { subjects: Array<{ value: string; label: string }> }) {
  const [query, setQuery] = useState<StudentHistoryQuery>({ page: 1, pageSize: PAGE_SIZE });
  const [searchDraft, setSearchDraft] = useState('');
  const [result, setResult] = useState<StudentHistoryResult | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [retryKey, setRetryKey] = useState(0);

  const patch = (next: Partial<StudentHistoryQuery>) => setQuery((current) => ({ ...current, page: 1, ...next }));

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setQuery((current) =>
        (current.search ?? '') === searchDraft.trim() ? current : { ...current, page: 1, search: searchDraft.trim() || undefined },
      );
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [searchDraft]);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    liveAttendanceApi
      .myHistory(query, { signal: controller.signal, timeoutMs: REQUEST_TIMEOUT_MS })
      .then((data) => !controller.signal.aborted && setResult(data))
      .catch((err) => !controller.signal.aborted && setError(err));
    return () => controller.abort();
  }, [query, retryKey]);

  const filtered = Boolean(query.from || query.to || query.subjectId || query.status || query.search);

  return (
    <div className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
      <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-5 lg:items-end">
        <TextField
          label="Search"
          placeholder="Subject or teacher…"
          value={searchDraft}
          onChange={(event) => setSearchDraft(event.target.value)}
        />
        <TextField label="From" type="date" value={query.from ?? ''} onChange={(e) => patch({ from: e.target.value || undefined })} />
        <TextField label="To" type="date" value={query.to ?? ''} onChange={(e) => patch({ to: e.target.value || undefined })} />
        <Select
          label="Subject"
          value={query.subjectId ?? ''}
          onChange={(e) => patch({ subjectId: e.target.value || undefined })}
          options={subjects}
          placeholder="All subjects"
        />
        <Select
          label="Status"
          value={query.status ?? ''}
          onChange={(e) => patch({ status: (e.target.value || undefined) as RecordStatusValue | undefined })}
          options={[
            { value: 'PRESENT', label: 'Present' },
            { value: 'LATE', label: 'Late' },
            { value: 'EXCUSED', label: 'Excused' },
            { value: 'ABSENT', label: 'Absent' },
          ]}
          placeholder="All statuses"
        />
      </div>

      {error ? (
        <div className="p-4">
          <LoadErrorPanel error={error} onRetry={() => setRetryKey((key) => key + 1)} />
        </div>
      ) : !result ? (
        <div className="space-y-2 p-5" aria-busy="true">
          {[0, 1, 2, 3].map((row) => (
            <SkeletonBlock key={row} className="h-11" />
          ))}
        </div>
      ) : result.records.length === 0 ? (
        <p className="px-6 py-12 text-center text-sm text-muted">
          {filtered ? 'No attendance records match these filters.' : 'No attendance history found.'}
        </p>
      ) : (
        <>
          {/* Phone: cards. Wider screens: a readable table. */}
          <ul className="divide-y divide-line md:hidden">
            {result.records.map((record) => (
              <li key={record.id} className="flex flex-col gap-1.5 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 text-sm font-semibold text-ink">{record.subject.name}</p>
                  <RecordStatusPill status={record.status} inProgress={record.sessionStatus === 'OPEN'} />
                </div>
                <p className="text-xs text-muted">
                  {formatDay(record.date)} · class {record.classStartTime}–{record.classEndTime} · marked{' '}
                  {formatClock(record.markedAt)}
                </p>
                <p className="text-xs text-muted">{record.teacherName ?? 'Teacher not available'}</p>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                  <th className="px-5 py-3 font-semibold">Date</th>
                  <th className="px-5 py-3 font-semibold">Subject</th>
                  <th className="px-5 py-3 font-semibold">Teacher</th>
                  <th className="px-5 py-3 font-semibold">Class time</th>
                  <th className="px-5 py-3 font-semibold">Marked at</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {result.records.map((record) => (
                  <tr key={record.id} className="border-b border-line last:border-0">
                    <td className="whitespace-nowrap px-5 py-3 text-ink">{formatDay(record.date)}</td>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-ink">{record.subject.name}</p>
                      <p className="font-mono text-xs text-muted">{record.subject.code}</p>
                    </td>
                    <td className="px-5 py-3 text-ink">{record.teacherName ?? <span className="text-muted">Not available</span>}</td>
                    <td className="whitespace-nowrap px-5 py-3 tabular-nums text-ink">
                      {record.classStartTime}–{record.classEndTime}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 tabular-nums text-ink">{formatClock(record.markedAt)}</td>
                    <td className="px-5 py-3">
                      <RecordStatusPill status={record.status} inProgress={record.sessionStatus === 'OPEN'} />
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
            onPageChange={(page) => setQuery((current) => ({ ...current, page }))}
            itemLabel="records"
          />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Calendar view
// ---------------------------------------------------------------------------

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function shiftMonth(key: string, delta: number): string {
  const [year, month] = key.split('-').map(Number);
  return monthKey(new Date(year ?? 2000, (month ?? 1) - 1 + delta, 1));
}

type DayKind = 'present' | 'missed' | 'mixed' | 'other' | 'none';

function kindOf(day: StudentCalendar['days'][number] | undefined): DayKind {
  if (!day) return 'none';
  const attended = day.records.some((r) => r.status === 'PRESENT' || r.status === 'LATE');
  const missed = (day.missed?.length ?? 0) > 0 || day.records.some((r) => r.status === 'ABSENT');
  if (attended && missed) return 'mixed';
  if (attended) return 'present';
  if (missed) return 'missed';
  return 'other';
}

const DAY_STYLE: Record<DayKind, string> = {
  present: 'border-success bg-success text-white',
  missed: 'border-crimson/60 bg-crimson-50 text-crimson',
  mixed: 'border-warning bg-warning-50 text-ink',
  other: 'border-navy-100 bg-navy-50 text-navy',
  none: 'border-transparent text-muted',
};

function AttendanceCalendar() {
  const [month, setMonth] = useState(() => monthKey(new Date()));
  const [calendar, setCalendar] = useState<StudentCalendar | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setCalendar(null);
    setError(null);
    setSelected(null);
    liveAttendanceApi
      .myCalendar(month, { signal: controller.signal, timeoutMs: REQUEST_TIMEOUT_MS })
      .then((data) => !controller.signal.aborted && setCalendar(data))
      .catch((err) => !controller.signal.aborted && setError(err));
    return () => controller.abort();
  }, [month, retryKey]);

  const byDate = useMemo(() => new Map((calendar?.days ?? []).map((d) => [d.date, d])), [calendar]);
  const [year, monthIndex] = month.split('-').map(Number);
  const first = new Date(Date.UTC(year ?? 2000, (monthIndex ?? 1) - 1, 1));
  const daysInMonth = new Date(Date.UTC(year ?? 2000, monthIndex ?? 1, 0)).getUTCDate();
  const leading = (first.getUTCDay() + 6) % 7;
  const title = first.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const selectedDay = selected ? byDate.get(selected) : undefined;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section className="rounded-[--radius-card] border border-line bg-surface p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setMonth((m) => shiftMonth(m, -1))}
            aria-label="Previous month"
            className="flex size-9 items-center justify-center rounded-[--radius-field] text-navy hover:bg-navy-50"
          >
            <ChevronLeft aria-hidden="true" className="size-5" />
          </button>
          <h2 className="font-semibold text-ink">{title}</h2>
          <button
            type="button"
            onClick={() => setMonth((m) => shiftMonth(m, 1))}
            aria-label="Next month"
            className="flex size-9 items-center justify-center rounded-[--radius-field] text-navy hover:bg-navy-50"
          >
            <ChevronRight aria-hidden="true" className="size-5" />
          </button>
        </div>

        {error ? (
          <LoadErrorPanel error={error} onRetry={() => setRetryKey((key) => key + 1)} />
        ) : (
          <>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-muted">
              {WEEKDAYS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
            <div className={cn('mt-1 grid grid-cols-7 gap-1', !calendar && 'animate-pulse')}>
              {Array.from({ length: leading }, (_, i) => (
                <span key={`pad-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const date = `${month}-${String(i + 1).padStart(2, '0')}`;
                const kind = kindOf(byDate.get(date));
                return (
                  <button
                    key={date}
                    type="button"
                    disabled={kind === 'none'}
                    onClick={() => setSelected(date)}
                    aria-pressed={selected === date}
                    aria-label={`${date}${kind === 'none' ? ', no recorded attendance' : ''}`}
                    className={cn(
                      'flex aspect-square min-h-9 items-center justify-center rounded-[--radius-field] border text-sm tabular-nums transition-colors',
                      DAY_STYLE[kind],
                      kind !== 'none' && 'font-semibold hover:brightness-95',
                      selected === date && 'ring-2 ring-navy ring-offset-1',
                    )}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
              <li className="flex items-center gap-1.5"><span className="size-3 rounded border border-success bg-success" />Present</li>
              {calendar?.totalsAvailable && (
                <>
                  <li className="flex items-center gap-1.5"><span className="size-3 rounded border border-crimson/60 bg-crimson-50" />Missed class</li>
                  <li className="flex items-center gap-1.5"><span className="size-3 rounded border border-warning bg-warning-50" />Some missed</li>
                </>
              )}
              <li className="flex items-center gap-1.5"><span className="size-3 rounded border border-navy-100 bg-navy-50" />Other record</li>
              <li className="flex items-center gap-1.5"><span className="size-3 rounded border border-line" />No recorded attendance</li>
            </ul>
            {calendar && !calendar.totalsAvailable && (
              <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-muted">
                <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                Days without a record are not treated as absences: your class roster isn’t linked in the system yet,
                so missed classes can’t be determined.
              </p>
            )}
          </>
        )}
      </section>

      <section className="rounded-[--radius-card] border border-line bg-surface">
        <h2 className="border-b border-line px-5 py-4 font-semibold text-ink">
          {selected ? formatDay(`${selected}T00:00:00.000Z`) : 'Select a date'}
        </h2>
        {!selected ? (
          <p className="px-5 py-10 text-center text-sm text-muted">Choose a highlighted date to see that day’s attendance.</p>
        ) : !selectedDay ? (
          <p className="px-5 py-10 text-center text-sm text-muted">No recorded attendance on this date.</p>
        ) : (
          <ul className="divide-y divide-line">
            {selectedDay.records.map((record: StudentRecord) => (
              <li key={record.id} className="flex items-start justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{record.subject.name}</p>
                  <p className="text-xs text-muted">
                    Class {record.classStartTime}–{record.classEndTime} · marked {formatClock(record.markedAt)}
                    {record.teacherName ? ` · ${record.teacherName}` : ''}
                  </p>
                </div>
                <RecordStatusPill status={record.status} inProgress={record.sessionStatus === 'OPEN'} />
              </li>
            ))}
            {(selectedDay.missed ?? []).map((missed) => (
              <li key={missed.sessionId} className="flex items-start justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{missed.subject.name}</p>
                  <p className="text-xs text-muted">
                    Class {missed.classStartTime}–{missed.classEndTime} · no attendance recorded
                  </p>
                </div>
                <span className="rounded-full bg-crimson-50 px-2.5 py-1 text-xs font-semibold text-crimson">Missed</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function StudentAttendanceHistoryPage() {
  const [tab, setTab] = useState<Tab>('list');
  const [subjects, setSubjects] = useState<Array<{ value: string; label: string }>>([]);
  const [summaryError, setSummaryError] = useState<unknown>(null);

  const loadSubjects = useCallback(() => {
    setSummaryError(null);
    // Subject options come from the student's own summary — only subjects they actually have records for.
    liveAttendanceApi
      .mySummary({ timeoutMs: REQUEST_TIMEOUT_MS })
      .then((summary) =>
        setSubjects(summary.subjects.map((row) => ({ value: row.subject.id, label: `${row.subject.name} (${row.subject.code})` }))),
      )
      .catch(setSummaryError);
  }, []);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Attendance History</h1>
          <p className="mt-1 text-sm text-muted">Every attendance record saved for you, newest first.</p>
        </div>
        <div role="tablist" aria-label="View" className="inline-flex rounded-[--radius-field] border border-line bg-surface p-1">
          {([
            ['list', 'List', List],
            ['calendar', 'Calendar', CalendarDays],
          ] as const).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-[calc(var(--radius-field)-4px)] px-3 py-1.5 text-sm font-semibold transition-colors',
                tab === value ? 'bg-navy text-white' : 'text-navy hover:bg-navy-50',
              )}
            >
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {summaryError ? (
        <LoadErrorPanel error={summaryError} onRetry={loadSubjects} />
      ) : tab === 'list' ? (
        <HistoryList subjects={subjects} />
      ) : (
        <AttendanceCalendar />
      )}

      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
        <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        You can’t edit attendance records. If a record looks wrong, contact the teacher shown on it or the department
        office.
      </p>
    </div>
  );
}
