import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  GraduationCap,
  Info,
  Radio,
  RefreshCw,
  RotateCcw,
  TriangleAlert,
  UserCog,
  Users,
} from 'lucide-react';
import { LiveConnectionBadge } from '@/components/attendance/LiveConnectionBadge';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { useLivePoll } from '@/hooks/useLivePoll';
import { subjectApi } from '@/lib/academicApi';
import { dashboardApi } from '@/lib/adminApi';
import { liveAttendanceApi } from '@/lib/attendanceApi';
import { formatPercentage, instituteDate } from '@/lib/attendanceFormat';
import { cn } from '@/lib/cn';
import type { AuditLogEntry, DashboardOverview, OverviewFilters } from '@/types/admin';
import type { LiveOverview } from '@/types/attendance';

/**
 * Module 10 — Admin Dashboard & System Overview.
 *
 * Sources: GET /dashboard/overview (filtered inventory + attendance + low
 * attendance), GET /attendance/live (active sessions, polled every 10 s) and
 * GET /dashboard/recent-activity (the audit log). Each section loads and
 * fails on its own. Nothing here is estimated: a figure the system cannot
 * establish is shown as "Not available" with the reason.
 */

const MAX_DAYS = 92;
const LIVE_POLL_MS = 10_000;

type Preset = 'today' | '7' | '14' | '30' | 'month' | 'custom';

function shift(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function rangeFor(preset: Exclude<Preset, 'custom'>): { from: string; to: string } {
  const today = instituteDate();
  if (preset === 'today') return { from: today, to: today };
  if (preset === 'month') return { from: `${today.slice(0, 8)}01`, to: today };
  return { from: shift(today, -(Number(preset) - 1)), to: today };
}

function daySpan(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

function shortDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function timeAgo(iso: string): string {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

function Section({ title, icon, action, children, className }: { title: string; icon: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('flex flex-col overflow-hidden rounded-[--radius-card] border border-line bg-surface shadow-[0_1px_2px_rgba(11,42,74,0.04)]', className)}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
        </div>
        {action}
      </div>
      <div className="flex-1">{children}</div>
    </section>
  );
}

function Kpi({ label, value, detail, to, icon: Icon, tone = 'navy' }: { label: string; value: string; detail: string; to: string; icon: typeof Users; tone?: 'navy' | 'muted' }) {
  return (
    <Link
      to={to}
      className="group flex h-full flex-col rounded-[--radius-card] border border-line bg-surface p-4 shadow-[0_1px_2px_rgba(11,42,74,0.04)] transition-colors hover:border-navy-100"
    >
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
        <Icon aria-hidden="true" className="size-4 text-navy/70" />
      </div>
      <p className={cn('mt-2 font-bold tabular-nums', tone === 'muted' ? 'text-lg text-muted' : 'text-3xl text-navy')}>{value}</p>
      <p className="mt-auto pt-1.5 text-xs text-muted">{detail}</p>
    </Link>
  );
}

function SectionError({ onRetry, message = 'Unable to load this section.' }: { onRetry: () => void; message?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
      <p className="text-sm text-muted">{message}</p>
      <button type="button" onClick={onRetry} className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy hover:underline">
        <RefreshCw aria-hidden="true" className="size-4" /> Try again
      </button>
    </div>
  );
}

const Skeleton = ({ className }: { className: string }) => <div aria-hidden="true" className={cn('animate-pulse rounded-[--radius-field] bg-navy-50/70', className)} />;

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

function AttendanceTrend({ overview }: { overview: DashboardOverview }) {
  const { daily } = overview.period;
  const byPercent = overview.policy.rosterPolicy === 'year-wide';
  const max = byPercent ? 100 : Math.max(1, ...daily.map((d) => d.attendedMarks));
  const anySessions = daily.some((d) => d.completedSessions > 0);
  if (!anySessions) {
    return <p className="px-5 py-12 text-center text-sm text-muted">No completed attendance sessions in this period.</p>;
  }
  const dense = daily.length > 31;
  return (
    <div className="px-5 pb-5 pt-4">
      <p className="mb-3 text-xs text-muted">
        {byPercent
          ? 'Daily attendance % = present marks ÷ expected marks for completed sessions. Grey = no completed session that day.'
          : 'Present marks per day (completed sessions). Percentages need class rosters — see the note below. Grey = no completed session that day.'}
      </p>
      <ol className="flex h-44 items-end gap-[3px]" aria-label="Daily attendance chart">
        {daily.map((d) => {
          const value = byPercent ? d.percentage : d.completedSessions ? d.attendedMarks : null;
          const label = `${shortDate(d.date)}: ${d.completedSessions === 0 ? 'no completed sessions' : byPercent ? (d.percentage === null ? 'percentage not available' : `${d.percentage}%`) : `${d.attendedMarks} present marks`}`;
          return (
            <li key={d.date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={label} aria-label={label}>
              {d.completedSessions === 0 ? (
                <div className="h-1 w-full rounded-full bg-line" />
              ) : (
                <div className="w-full rounded-t-sm bg-navy" style={{ height: `${value === null ? 2 : Math.max(2, (value / max) * 100)}%` }} />
              )}
            </li>
          );
        })}
      </ol>
      <div className="mt-1.5 flex justify-between text-[10px] text-muted">
        <span>{shortDate(daily[0]?.date ?? '')}</span>
        {!dense && daily.length > 2 && <span>{shortDate(daily[Math.floor(daily.length / 2)]?.date ?? '')}</span>}
        <span>{shortDate(daily[daily.length - 1]?.date ?? '')}</span>
      </div>
    </div>
  );
}

function ActiveSessions() {
  const [live, setLive] = useState<LiveOverview | null>(null);
  const { connection, failure } = useLivePoll({
    fetcher: useCallback((signal: AbortSignal) => liveAttendanceApi.liveOverview({ signal, timeoutMs: 8000 }), []),
    onData: setLive,
    intervalMs: LIVE_POLL_MS,
    enabled: true,
  });
  return (
    <Section
      title="Active attendance sessions"
      icon={<Radio aria-hidden="true" className="size-4 text-navy" />}
      action={<LiveConnectionBadge connection={connection} />}
    >
      {failure ? (
        <p className="px-5 py-10 text-center text-sm text-muted">Live session data is unavailable.</p>
      ) : !live ? (
        <div className="space-y-2 p-5">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      ) : live.activeSessions.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
          <p className="text-sm font-medium text-ink">No active attendance sessions</p>
          <Link to="/admin/attendance/sessions" className="text-sm font-semibold text-navy hover:underline">
            View all sessions
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {live.activeSessions.slice(0, 6).map((s) => (
            <li key={s.id}>
              <Link to={`/admin/attendance/sessions/${s.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-canvas/60">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{s.subject.name}</p>
                  <p className="truncate text-xs text-muted">
                    {s.teacher?.name ?? 'No teacher'} · {s.division ? `Division ${s.division.name}` : 'All divisions'} · started {clock(s.startedAt)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-bold tabular-nums text-success">{s.presentCount}</p>
                  <p className="text-[11px] text-muted">present</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {live && live.activeSessions.length > 6 && (
        <Link to="/admin/attendance/live" className="block border-t border-line px-5 py-2.5 text-xs font-semibold text-navy hover:underline">
          {live.activeSessions.length - 6} more in Live Monitor
        </Link>
      )}
    </Section>
  );
}

const ACTIVITY_LINKS: Record<string, (id: string) => string> = {
  Student: (id) => `/admin/students/${id}`,
  Teacher: (id) => `/admin/faculty/${id}`,
  AcademicSubject: (id) => `/admin/subjects/${id}`,
  AttendanceSession: (id) => `/admin/attendance/sessions/${id}`,
  AcademicDepartment: () => '/admin/departments',
  AcademicCourse: () => '/admin/courses',
  AcademicDivision: () => '/admin/divisions',
  AcademicSession: () => '/admin/academic-years',
  FacultySubjectAssignment: () => '/admin/faculty-assignments',
  Timetable: () => '/admin/timetable',
  User: () => '/admin/users',
  AttendanceRecord: () => '/admin/attendance/records',
};

/** "ATTENDANCE_SESSION_STARTED" → "Attendance session started" — the real action code, made readable. */
function actionLabel(action: string): string {
  const text = action.toLowerCase().replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function RecentActivity() {
  const [logs, setLogs] = useState<AuditLogEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    dashboardApi
      .getRecentActivity()
      .then((d) => setLogs(d.logs))
      .catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  return (
    <Section
      title="Recent activity"
      icon={<Activity aria-hidden="true" className="size-4 text-navy" />}
      action={
        <Link to="/admin/activity" className="text-xs font-semibold text-navy hover:underline">
          Activity log
        </Link>
      }
    >
      {failed ? (
        <SectionError onRetry={load} />
      ) : !logs ? (
        <div className="space-y-2 p-5">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-10" />)}
        </div>
      ) : logs.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted">No activity has been recorded yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {logs.map((log) => {
            const to = log.entityType && log.entityId ? ACTIVITY_LINKS[log.entityType]?.(log.entityId) : undefined;
            const body = (
              <>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{actionLabel(log.action)}</p>
                <p className="text-sm text-ink">{log.description}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {log.userName} · {timeAgo(log.createdAt)}
                </p>
              </>
            );
            return (
              <li key={log.id}>
                {to ? (
                  <Link to={to} className="block px-5 py-3 hover:bg-canvas/60">{body}</Link>
                ) : (
                  <div className="px-5 py-3">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

const QUICK_LINKS = [
  { label: 'Students', to: '/admin/students', icon: Users },
  { label: 'Faculty', to: '/admin/faculty', icon: BookOpen },
  { label: 'Academic structure', to: '/admin/departments', icon: Building2 },
  { label: 'Timetable', to: '/admin/timetable', icon: CalendarClock },
  { label: 'Attendance sessions', to: '/admin/attendance/sessions', icon: ClipboardCheck },
  { label: 'Attendance records', to: '/admin/attendance/records', icon: ClipboardList },
  { label: 'Users & roles', to: '/admin/users', icon: UserCog },
  { label: 'Activity log', to: '/admin/activity', icon: Activity },
];

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function DashboardPage() {
  const [preset, setPreset] = useState<Preset>('14');
  const [filters, setFilters] = useState<OverviewFilters>(() => rangeFor('14'));
  const [draft, setDraft] = useState<{ from: string; to: string }>(() => rangeFor('14'));
  const [subjects, setSubjects] = useState<Array<{ value: string; label: string }>>([]);
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const todayLabel = useMemo(
    () => new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }),
    [],
  );

  useEffect(() => {
    subjectApi
      .listAll()
      .then(({ subjects: list }) => setSubjects(list.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))))
      .catch(() => setSubjects([]));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    dashboardApi
      .getOverview(filters, { signal: controller.signal, timeoutMs: 20_000 })
      .then((data) => !controller.signal.aborted && setOverview(data))
      .catch(() => !controller.signal.aborted && setError(true))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [filters, retryKey]);

  const choosePreset = (next: Preset) => {
    setPreset(next);
    if (next !== 'custom') {
      const range = rangeFor(next);
      setDraft(range);
      setFilters((f) => ({ ...f, ...range }));
    }
  };
  const customError =
    preset === 'custom' && draft.from && draft.to
      ? draft.from > draft.to
        ? '"From" must be on or before "To".'
        : daySpan(draft.from, draft.to) > MAX_DAYS
          ? `Choose at most ${MAX_DAYS} days.`
          : null
      : null;
  const applyCustom = () => {
    if (!customError && draft.from && draft.to) setFilters((f) => ({ ...f, from: draft.from, to: draft.to }));
  };
  const reset = () => {
    setPreset('14');
    const range = rangeFor('14');
    setDraft(range);
    setFilters(range);
  };
  const isDefault = preset === '14' && !filters.subjectId;

  const o = overview;
  const periodLabel = `${shortDate(filters.from)} – ${shortDate(filters.to)}`;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-muted">Monitor attendance, academic activity, and system operations.</p>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-sm font-medium text-ink">{todayLabel}</p>
          <Link
            to="/admin/attendance/live"
            className="inline-flex items-center gap-1.5 rounded-[--radius-field] bg-navy px-3.5 py-2 text-sm font-semibold text-white hover:bg-navy-700"
          >
            <Radio aria-hidden="true" className="size-4" />
            Live Monitor
          </Link>
        </div>
      </div>

      {/* Filters */}
      <section className="flex flex-col gap-3 rounded-[--radius-card] border border-line bg-surface p-4 sm:p-5" aria-label="Dashboard filters">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[12rem_1fr_1fr_auto_minmax(0,16rem)] lg:items-end">
          <Select
            label="Period"
            value={preset}
            onChange={(e) => choosePreset(e.target.value as Preset)}
            options={[
              { value: 'today', label: 'Today' },
              { value: '7', label: 'Last 7 days' },
              { value: '14', label: 'Last 14 days' },
              { value: '30', label: 'Last 30 days' },
              { value: 'month', label: 'This month' },
              { value: 'custom', label: 'Custom range' },
            ]}
          />
          <TextField label="From" type="date" value={draft.from} disabled={preset !== 'custom'} onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))} error={customError ?? undefined} />
          <TextField label="To" type="date" value={draft.to} disabled={preset !== 'custom'} onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))} />
          {preset === 'custom' ? (
            <button
              type="button"
              onClick={applyCustom}
              disabled={Boolean(customError) || !draft.from || !draft.to}
              className="min-h-11 rounded-[--radius-field] border border-navy px-4 text-sm font-semibold text-navy hover:bg-navy-50 disabled:opacity-50"
            >
              Apply
            </button>
          ) : (
            <span className="hidden lg:block" />
          )}
          <Select
            label="Subject"
            value={filters.subjectId ?? ''}
            onChange={(e) => setFilters((f) => ({ ...f, subjectId: e.target.value || undefined }))}
            options={subjects}
            placeholder="All subjects"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted">Showing attendance for</span>
          <span className="rounded-full bg-navy-50 px-2.5 py-1 font-semibold text-navy">{periodLabel}</span>
          <span className="rounded-full bg-navy-50 px-2.5 py-1 font-semibold text-navy">{o?.filters.subject ? `${o.filters.subject.name}` : 'All subjects'}</span>
          {!isDefault && (
            <button type="button" onClick={reset} className="inline-flex items-center gap-1 font-semibold text-navy hover:underline">
              <RotateCcw aria-hidden="true" className="size-3.5" /> Reset
            </button>
          )}
          {loading && o && <span className="text-muted">Updating…</span>}
        </div>
      </section>

      {/* KPIs */}
      {error && !o ? (
        <Section title="Overview" icon={<BarChart3 aria-hidden="true" className="size-4 text-navy" />}>
          <SectionError onRetry={() => setRetryKey((k) => k + 1)} message="Unable to load dashboard statistics." />
        </Section>
      ) : !o ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : (
        <>
          {error && (
            <p role="alert" className="rounded-[--radius-field] border border-crimson/25 bg-crimson-50 px-4 py-2 text-sm text-crimson">
              The latest refresh failed — figures below are from the previous load.{' '}
              <button type="button" onClick={() => setRetryKey((k) => k + 1)} className="font-semibold underline">Retry</button>
            </p>
          )}
          <div className={cn('grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5', loading && 'opacity-70')}>
            <Kpi label="Students" value={String(o.inventory.students.active)} detail={`Active enrollments · ${o.inventory.students.total} records in total`} to="/admin/students" icon={Users} />
            <Kpi label="Active faculty" value={String(o.inventory.faculty.active)} detail={`${o.inventory.faculty.withSignIn} with an active sign-in · ${o.inventory.faculty.total} total`} to="/admin/faculty" icon={BookOpen} />
            <Kpi label="Subjects" value={String(o.inventory.subjects.active)} detail={`Active · ${o.inventory.subjects.total} configured`} to="/admin/subjects" icon={GraduationCap} />
            <Kpi label="Active sessions" value={String(o.today.activeSessions)} detail="Accepting attendance right now" to="/admin/attendance/live" icon={Radio} />
            <Kpi
              label="Today’s attendance"
              value={formatPercentage(o.today.percentage)}
              tone={o.today.percentage === null ? 'muted' : 'navy'}
              detail={
                o.today.percentage === null
                  ? `${o.today.records} records today · % needs class rosters`
                  : `Present ÷ expected, ${o.today.completedSessions} completed session${o.today.completedSessions === 1 ? '' : 's'}`
              }
              to="/admin/attendance/records"
              icon={ClipboardCheck}
            />
          </div>

          {o.policy.rosterPolicy === 'strict' && (
            <p className="-mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted">
              <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              Attendance percentages, absences and low-attendance lists need to know which students each class expects. Students are not linked to
              divisions yet, so those figures show “Not available”. Present marks and session counts are exact.
            </p>
          )}

          {/* Attendance overview */}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Section title={`Attendance · ${periodLabel}`} icon={<BarChart3 aria-hidden="true" className="size-4 text-navy" />}>
              <AttendanceTrend overview={o} />
            </Section>
            <Section title="Period summary" icon={<ClipboardList aria-hidden="true" className="size-4 text-navy" />}>
              <dl className="divide-y divide-line">
                {[
                  ['Completed sessions', String(o.period.completedSessions)],
                  ['Attendance records', String(o.period.records)],
                  ['Present marks', String(o.period.attendedMarks)],
                  ['Expected marks', o.period.eligibleMarks === null ? 'Not available' : String(o.period.eligibleMarks)],
                  ['Attendance', formatPercentage(o.period.percentage)],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-baseline justify-between px-5 py-2.5">
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd className={cn('text-sm font-semibold tabular-nums', value === 'Not available' ? 'text-muted' : 'text-ink')}>{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="border-t border-line px-5 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Recorded statuses</p>
                <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  {(['PRESENT', 'LATE', 'EXCUSED', 'ABSENT'] as const).map((s) => (
                    <li key={s} className="flex justify-between">
                      <span className="text-muted">{s.charAt(0) + s.slice(1).toLowerCase()}</span>
                      <span className="font-semibold tabular-nums text-ink">{o.period.statusCounts[s]}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[11px] text-muted">Records saved in completed sessions. Missing records are not counted as absences.</p>
              </div>
            </Section>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <ActiveSessions />
            <Section
              title="Low attendance"
              icon={<TriangleAlert aria-hidden="true" className="size-4 text-crimson" />}
              action={
                o.lowAttendance.available ? <span className="text-xs text-muted">{o.lowAttendance.total} below threshold</span> : undefined
              }
            >
              {!o.lowAttendance.available ? (
                <p className="px-5 py-10 text-center text-sm text-muted">{o.lowAttendance.reason}</p>
              ) : o.lowAttendance.preview.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-muted">No students are below the configured threshold for this period.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {o.lowAttendance.preview.map((row) => (
                    <li key={`${row.student.id}-${row.subject.id}`}>
                      <Link to={`/admin/students/${row.student.id}`} className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-canvas/60">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">{row.student.name}</p>
                          <p className="truncate text-xs text-muted">
                            <span className="font-mono">{row.student.prn}</span> · {row.subject.name} · {row.tally.attended}/{row.tally.eligible} classes
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-semibold tabular-nums text-crimson">{formatPercentage(row.tally.percentage)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <p className="border-t border-line px-5 py-2.5 text-[11px] text-muted">
                Threshold {o.policy.goodThreshold}% with at least {o.policy.minSessionsForStatus} completed classes, over the selected period — a configurable
                dashboard setting (<code>ATTENDANCE_GOOD_THRESHOLD</code>), not official RCPIT policy.
              </p>
            </Section>
          </div>

          <Section title={`Subjects · ${periodLabel}`} icon={<GraduationCap aria-hidden="true" className="size-4 text-navy" />}>
            {o.period.subjects.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-muted">No attendance records match the selected filters.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                      <th className="px-5 py-2.5 font-semibold">Subject</th>
                      <th className="px-5 py-2.5 text-right font-semibold">Completed sessions</th>
                      <th className="px-5 py-2.5 text-right font-semibold">Present marks</th>
                      <th className="px-5 py-2.5 text-right font-semibold">Attendance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {o.period.subjects.map((row) => (
                      <tr key={row.subject.id} className="border-b border-line last:border-0">
                        <td className="px-5 py-2.5">
                          <Link to={`/admin/subjects/${row.subject.id}`} className="font-semibold text-ink hover:underline">{row.subject.name}</Link>
                          <span className="ml-1.5 font-mono text-xs text-muted">{row.subject.code}</span>
                        </td>
                        <td className="px-5 py-2.5 text-right tabular-nums">{row.completedSessions}</td>
                        <td className="px-5 py-2.5 text-right tabular-nums">{row.attendedMarks}</td>
                        <td className={cn('px-5 py-2.5 text-right tabular-nums', row.percentage === null && 'text-xs text-muted')}>{formatPercentage(row.percentage)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start">
            <Section title="Academic configuration" icon={<Building2 aria-hidden="true" className="size-4 text-navy" />}>
              <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3">
                {[
                  ['Departments', String(o.inventory.departments), '/admin/departments'],
                  ['Courses', String(o.inventory.courses), '/admin/courses'],
                  ['Academic years', `${o.inventory.academicYears.total}`, '/admin/academic-years'],
                  ['Divisions', `${o.inventory.divisions.active}`, '/admin/divisions'],
                  ['Subjects', `${o.inventory.subjects.active}`, '/admin/subjects'],
                  ['Timetable entries', String(o.inventory.activeTimetableEntries), '/admin/timetable'],
                ].map(([label, value, to]) => (
                  <Link key={label} to={to as string} className="bg-surface px-4 py-3 hover:bg-canvas">
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd className="text-xl font-bold tabular-nums text-navy">{value}</dd>
                  </Link>
                ))}
              </dl>
              <p className="border-t border-line px-5 py-2.5 text-[11px] leading-relaxed text-muted">
                Active records only; active academic year: {o.inventory.academicYears.active ?? 'not set'}. Counts reflect exactly what has been
                configured — currently the Department of Applied Sciences &amp; Humanities and first-year B.Tech, not all of RCPIT.
                {o.inventory.divisions.total === 0 && ' No divisions are configured yet.'}
              </p>
            </Section>
            <RecentActivity />
          </div>

          <Section title="Quick access" icon={<ArrowRight aria-hidden="true" className="size-4 text-navy" />}>
            <div className="flex flex-wrap gap-2 p-4">
              {QUICK_LINKS.map(({ label, to, icon: Icon }) => (
                <Link key={to} to={to} className="inline-flex items-center gap-1.5 rounded-[--radius-field] border border-line-strong px-3 py-1.5 text-sm font-medium text-navy hover:bg-navy-50">
                  <Icon aria-hidden="true" className="size-4" />
                  {label}
                </Link>
              ))}
            </div>
          </Section>
        </>
      )}
    </div>
  );
}
