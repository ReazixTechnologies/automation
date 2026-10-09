import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FileDown, FileSpreadsheet, Loader2, Printer } from 'lucide-react';
import { LoadErrorPanel, SkeletonBlock } from '@/components/student-attendance/AttendanceBits';
import { DateRangeFilter } from '@/components/teacher-reports/DateRangeFilter';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { useToast } from '@/hooks/useToast';
import { ApiRequestError } from '@/lib/api';
import { liveAttendanceApi } from '@/lib/attendanceApi';
import { formatDay } from '@/lib/attendanceFormat';
import { cn } from '@/lib/cn';
import type { RecordStatusValue, TeacherOptions, TeacherReport, TeacherReportQuery, TeacherReportType } from '@/types/attendance';

const PAGE_SIZE = 25;
const PRINT_PAGE_SIZE = 10_000;

const REPORT_TYPES: Array<{ type: TeacherReportType; label: string; description: string }> = [
  { type: 'summary', label: 'Subject summary', description: 'Sessions, present marks and attendance for each of your subjects.' },
  { type: 'subject', label: 'Subject', description: 'Every student in one subject you teach.' },
  { type: 'students', label: 'Students', description: 'Students across all your subjects.' },
  { type: 'session', label: 'Session', description: 'Who was recorded in one attendance session.' },
  { type: 'range', label: 'Date range', description: 'Every attendance record in a period.' },
  { type: 'low', label: 'Low attendance', description: 'Students below the configured threshold, where it can be calculated.' },
];

const STATUS_OPTIONS = [
  { value: 'PRESENT', label: 'Present' },
  { value: 'LATE', label: 'Late' },
  { value: 'EXCUSED', label: 'Excused' },
  { value: 'ABSENT', label: 'Absent' },
];

function readQuery(params: URLSearchParams): TeacherReportQuery {
  const type = (params.get('type') ?? 'summary') as TeacherReportType;
  return {
    type: REPORT_TYPES.some((r) => r.type === type) ? type : 'summary',
    from: params.get('from') ?? undefined,
    to: params.get('to') ?? undefined,
    subjectId: params.get('subjectId') ?? undefined,
    sessionId: params.get('sessionId') ?? undefined,
    status: (params.get('status') as RecordStatusValue | null) ?? undefined,
    search: params.get('search') ?? undefined,
  };
}

function ReportTableView({ report }: { report: TeacherReport }) {
  if (report.rows.length === 0) {
    return <p className="px-6 py-12 text-center text-sm text-muted">No attendance records match the selected filters.</p>;
  }
  return (
    <div className="overflow-x-auto print:overflow-visible">
      <table className="w-full min-w-[720px] border-collapse text-sm print:min-w-0 print:text-[10px]">
        <thead>
          <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted print:bg-transparent">
            {report.columns.map((c) => (
              <th key={c.key} className={cn('px-4 py-3 font-semibold print:px-1.5 print:py-1', c.align === 'right' && 'text-right')}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {report.rows.map((row, index) => (
            <tr key={`${index}-${String(row.studentId ?? '')}`} className="border-b border-line last:border-0 print:break-inside-avoid">
              {report.columns.map((c, ci) => {
                const value = row[c.key] ?? '';
                const isName = ci === report.columns.findIndex((col) => col.key === 'name');
                return (
                  <td
                    key={c.key}
                    className={cn(
                      'px-4 py-2.5 text-ink print:px-1.5 print:py-1',
                      c.align === 'right' && 'text-right tabular-nums',
                      value === 'Not available' && 'text-xs text-muted',
                    )}
                  >
                    {isName && typeof row.studentId === 'string' ? (
                      <Link to={`/teacher/students/${row.studentId}/attendance`} className="font-semibold text-navy hover:underline print:font-normal print:text-ink print:no-underline">
                        {value}
                      </Link>
                    ) : (
                      value
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function TeacherReportsPage() {
  const { showToast } = useToast();
  const [params, setParams] = useSearchParams();
  const query = useMemo(() => readQuery(params), [params]);
  const [page, setPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState(query.search ?? '');

  const [options, setOptions] = useState<TeacherOptions | null>(null);
  const [sessions, setSessions] = useState<Array<{ id: string; label: string }>>([]);
  const [result, setResult] = useState<{ report: TeacherReport; pagination: { page: number; pageSize: number; total: number; totalPages: number } } | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<'xlsx' | 'pdf' | null>(null);
  const [printReport, setPrintReport] = useState<TeacherReport | null>(null);
  const [printing, setPrinting] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const update = (patch: Partial<TeacherReportQuery>) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...query, ...patch })) if (value) next.set(key, String(value));
    setParams(next, { replace: true });
    setPage(1);
  };

  useEffect(() => {
    liveAttendanceApi.teacherOptions().then(setOptions).catch(setError);
  }, []);

  // Debounced search → URL.
  useEffect(() => {
    const t = window.setTimeout(() => {
      if ((query.search ?? '') !== searchDraft.trim()) update({ search: searchDraft.trim() || undefined });
    }, 400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  // Sessions to choose from for the session report (the teacher's own, newest first).
  useEffect(() => {
    if (query.type !== 'session') return;
    liveAttendanceApi
      .teacherSessions({ from: query.from, to: query.to, subjectId: query.subjectId, page: 1, pageSize: 50 })
      .then((data) =>
        setSessions(
          data.sessions.map((s) => ({
            id: s.id,
            label: `${formatDay(s.date)} · ${s.startTime} · ${s.subject.name} (${s.presentCount} present)`,
          })),
        ),
      )
      .catch(() => setSessions([]));
  }, [query.type, query.from, query.to, query.subjectId]);

  const needsSubject = query.type === 'subject' && !query.subjectId;
  const needsSession = query.type === 'session' && !query.sessionId;

  useEffect(() => {
    if (needsSubject || needsSession) {
      setResult(null);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    liveAttendanceApi
      .teacherReport({ ...query, page, pageSize: PAGE_SIZE }, { signal: controller.signal, timeoutMs: 20_000 })
      .then((data) => !controller.signal.aborted && setResult(data))
      .catch((err) => !controller.signal.aborted && setError(err))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [query, page, needsSubject, needsSession, retryKey]);

  const exportAs = async (format: 'xlsx' | 'pdf') => {
    setExporting(format);
    try {
      const filename = await liveAttendanceApi.teacherExport(query, format);
      showToast(`Downloaded ${filename}`, 'success');
    } catch (err) {
      showToast(err instanceof ApiRequestError ? err.message : 'The report could not be generated.', 'error');
    } finally {
      setExporting(null);
    }
  };

  // Print the whole report, not just the visible page.
  const print = async () => {
    setPrinting(true);
    try {
      const full = await liveAttendanceApi.teacherReport({ ...query, page: 1, pageSize: PRINT_PAGE_SIZE });
      setPrintReport(full.report);
      window.setTimeout(() => {
        window.print();
        setPrintReport(null);
        setPrinting(false);
      }, 50);
    } catch (err) {
      setPrinting(false);
      showToast(err instanceof ApiRequestError ? err.message : 'The report could not be loaded for printing.', 'error');
    }
  };

  const report = printReport ?? result?.report ?? null;
  const subjectOptions = (options?.subjects ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }));
  const activeType = REPORT_TYPES.find((r) => r.type === query.type);
  const canExport = Boolean(result) && !needsSubject && !needsSession;

  return (
    <div className="flex flex-col gap-6">
      <div className="print:hidden">
        <h1 className="text-2xl font-bold tracking-tight text-navy">Reports</h1>
        <p className="mt-1 text-sm text-muted">Attendance reports for your own subjects and sessions — preview, export or print.</p>
      </div>

      <div role="tablist" aria-label="Report type" className="flex gap-2 overflow-x-auto pb-1 print:hidden">
        {REPORT_TYPES.map((r) => (
          <button
            key={r.type}
            type="button"
            role="tab"
            aria-selected={query.type === r.type}
            onClick={() => update({ type: r.type, sessionId: undefined, status: undefined })}
            className={cn(
              'shrink-0 rounded-[--radius-field] border px-3.5 py-2 text-sm font-semibold transition-colors',
              query.type === r.type ? 'border-navy bg-navy text-white' : 'border-line-strong bg-surface text-navy hover:bg-navy-50',
            )}
          >
            {r.label}
          </button>
        ))}
      </div>

      <section className="flex flex-col gap-4 rounded-[--radius-card] border border-line bg-surface p-4 sm:p-5 print:hidden">
        <p className="text-sm text-muted">{activeType?.description}</p>
        <DateRangeFilter
          key={query.type}
          value={{ from: query.from, to: query.to }}
          onChange={(range) => update({ from: range.from, to: range.to, sessionId: undefined })}
          academicYear={options?.academicYear ?? null}
          initialPreset={query.from || query.to ? 'custom' : 'all'}
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Select
            label={query.type === 'subject' ? 'Subject (required)' : 'Subject'}
            value={query.subjectId ?? ''}
            onChange={(e) => update({ subjectId: e.target.value || undefined, sessionId: undefined })}
            options={subjectOptions}
            placeholder={query.type === 'subject' ? 'Choose a subject' : 'All your subjects'}
          />
          {query.type === 'session' && (
            <Select
              label="Session (required)"
              value={query.sessionId ?? ''}
              onChange={(e) => update({ sessionId: e.target.value || undefined })}
              options={sessions.map((s) => ({ value: s.id, label: s.label }))}
              placeholder={sessions.length ? 'Choose a session' : 'No sessions in this period'}
            />
          )}
          {(query.type === 'range' || query.type === 'session') && (
            <Select
              label="Attendance status"
              value={query.status ?? ''}
              onChange={(e) => update({ status: (e.target.value || undefined) as RecordStatusValue | undefined })}
              options={STATUS_OPTIONS}
              placeholder="All statuses"
            />
          )}
          {query.type !== 'summary' && query.type !== 'session' && (
            <TextField label="Student" placeholder="Name or PRN…" value={searchDraft} onChange={(e) => setSearchDraft(e.target.value)} />
          )}
        </div>
        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          <Button onClick={() => void exportAs('xlsx')} isLoading={exporting === 'xlsx'} loadingLabel="Preparing Excel…" disabled={!canExport || exporting !== null}>
            <FileSpreadsheet aria-hidden="true" className="size-4" />
            Export Excel
          </Button>
          <Button variant="secondary" onClick={() => void exportAs('pdf')} isLoading={exporting === 'pdf'} loadingLabel="Preparing PDF…" disabled={!canExport || exporting !== null}>
            <FileDown aria-hidden="true" className="size-4" />
            Export PDF
          </Button>
          <Button variant="secondary" onClick={() => void print()} disabled={!canExport || printing}>
            {printing ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Printer aria-hidden="true" className="size-4" />}
            Print
          </Button>
        </div>
      </section>

      {error ? (
        <LoadErrorPanel error={error} onRetry={() => setRetryKey((k) => k + 1)} />
      ) : needsSubject || needsSession ? (
        <Alert tone="info">Choose a {needsSubject ? 'subject' : 'session'} to generate this report.</Alert>
      ) : loading && !result ? (
        <SkeletonBlock className="h-72" />
      ) : report ? (
        <section className={cn('overflow-hidden rounded-[--radius-card] border border-line bg-surface print:border-0', loading && 'opacity-60')}>
          <header className="border-b border-line px-5 py-4 print:px-0">
            <p className="hidden text-xs font-semibold uppercase tracking-[0.14em] text-gold-600 print:block">SmartAttend Pro</p>
            <p className="hidden text-sm text-navy print:block">R. C. Patel Institute of Technology, Shirpur</p>
            <h2 className="text-lg font-semibold text-navy">{report.title}</h2>
            <dl className="mt-2 grid gap-x-6 gap-y-1 text-xs text-muted sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3">
              {[...report.filters, ['Faculty', report.facultyName] as [string, string], ['Generated', report.generatedAt] as [string, string]].map(
                ([label, value]) => (
                  <div key={label}>
                    <dt className="inline font-semibold text-ink">{label}: </dt>
                    <dd className="inline">{value}</dd>
                  </div>
                ),
              )}
            </dl>
            {report.summary.length > 0 && (
              <p className="mt-2 text-sm font-semibold text-ink">
                {report.summary.map(([label, value]) => `${label}: ${value}`).join(' · ')}
              </p>
            )}
          </header>
          <ReportTableView report={report} />
          {!printReport && result && result.pagination.total > PAGE_SIZE && (
            <div className="print:hidden">
              <Pagination
                page={result.pagination.page}
                pageSize={result.pagination.pageSize}
                total={result.pagination.total}
                totalPages={result.pagination.totalPages}
                onPageChange={setPage}
                itemLabel="rows"
              />
            </div>
          )}
          <div className="space-y-1 border-t border-line px-5 py-3 text-xs text-muted print:px-0">
            {report.notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
            {report.truncated && <p className="text-crimson">Limited to the first 10,000 rows — narrow the filters to see the rest.</p>}
          </div>
        </section>
      ) : null}
    </div>
  );
}
