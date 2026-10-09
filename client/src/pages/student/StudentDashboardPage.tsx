import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarClock, History, Info, ScanLine, TrendingUp, TriangleAlert } from 'lucide-react';
import {
  AttendanceProgress,
  LoadErrorPanel,
  RecordStatusPill,
  SkeletonBlock,
  StandingBadge,
} from '@/components/student-attendance/AttendanceBits';
import { liveAttendanceApi } from '@/lib/attendanceApi';
import { formatClock, formatCount, formatDay, formatPercentage, greetingFor } from '@/lib/attendanceFormat';
import { timetableApi } from '@/lib/timetableApi';
import { upcomingClasses } from '@/lib/timetableSchedule';
import { cn } from '@/lib/cn';
import { DAY_LABELS, type TimetableEntry } from '@/types/timetable';
import type { StudentSummary } from '@/types/attendance';

const REQUEST_TIMEOUT_MS = 10_000;

function Card({ title, icon, action, children, className }: { title: string; icon: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('overflow-hidden rounded-[--radius-card] border border-line bg-surface', className)}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="flex items-center gap-2">
          {icon}
          <h2 className="font-semibold text-ink">{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const unavailable = value === 'Not available';
  return (
    <div className="rounded-[--radius-card] border border-line bg-surface p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className={unavailable ? 'mt-2 text-sm font-medium text-muted' : 'mt-1 text-2xl font-bold tabular-nums text-navy'}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function Welcome({ summary }: { summary: StudentSummary }) {
  const { student } = summary;
  const facts: Array<[string, string]> = [
    ['PRN', student.prn],
    ['Roll No.', student.rollNumber],
    ['Department', student.department],
    ['Course', `${student.course} · ${student.year}`],
    ['Division', student.division],
    ['Academic year', student.academicYear ?? 'Not available'],
  ];
  return (
    <section className="rounded-[--radius-card] border border-line bg-surface p-5 sm:p-6">
      <h1 className="text-2xl font-bold tracking-tight text-navy">
        {greetingFor()}, {student.name}
      </h1>
      <p className="mt-1 text-sm text-muted">Here’s your attendance overview.</p>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 xl:grid-cols-6">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</dt>
            <dd className="mt-0.5 break-words text-sm font-medium text-ink">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Overview({ summary }: { summary: StudentSummary }) {
  const { overall, policy } = summary;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)]">
      <section className="flex flex-col gap-3 rounded-[--radius-card] border border-line bg-surface p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Overall attendance</p>
          <StandingBadge standing={overall.standing} />
        </div>
        <p
          className={
            overall.percentage === null
              ? 'text-lg font-semibold text-muted'
              : 'text-4xl font-bold tabular-nums text-navy'
          }
        >
          {formatPercentage(overall.percentage)}
        </p>
        <AttendanceProgress percentage={overall.percentage} standing={overall.standing} />
        <p className="text-xs leading-relaxed text-muted">
          {policy.totalsAvailable
            ? `Attended ÷ completed classes you were expected at${overall.excused ? ', excluding excused classes' : ''}. Classes still in progress aren’t counted yet.`
            : policy.totalsUnavailableReason}
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Classes attended" value={String(overall.attended)} hint="Completed classes" />
        <StatTile label="Classes held" value={formatCount(overall.eligible)} hint={overall.eligible === null ? undefined : 'Completed, for you'} />
        <StatTile label="Absences" value={formatCount(overall.absent)} />
        <StatTile label="Subjects tracked" value={String(overall.subjectsTracked)} />
        {summary.inProgress > 0 && (
          <p className="col-span-full flex items-center gap-1.5 text-xs text-muted">
            <Info aria-hidden="true" className="size-3.5" />
            {summary.inProgress} {summary.inProgress === 1 ? 'class is' : 'classes are'} still in progress and will
            count once {summary.inProgress === 1 ? 'it ends' : 'they end'}.
          </p>
        )}
      </div>
    </div>
  );
}

function Warnings({ summary }: { summary: StudentSummary }) {
  const flagged = summary.subjects.filter((row) => row.standing === 'LOW' || row.standing === 'ATTENTION');
  if (flagged.length === 0) return null;
  return (
    <section role="status" className="rounded-[--radius-card] border border-crimson/25 bg-crimson-50 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-crimson" />
        <div className="min-w-0 text-sm text-ink">
          <ul className="space-y-1">
            {flagged.map((row) => (
              <li key={row.subject.id}>
                Your attendance in <strong>{row.subject.name}</strong> is {formatPercentage(row.percentage)}, below the
                configured {row.standing === 'LOW' ? summary.policy.warningThreshold : summary.policy.goodThreshold}%
                threshold.
              </li>
            ))}
          </ul>
          <p className="mt-2 text-muted">
            Please review your attendance and contact your faculty if you believe a record is incorrect.
          </p>
        </div>
      </div>
    </section>
  );
}

function SubjectAttendance({ summary }: { summary: StudentSummary }) {
  return (
    <Card title="Subject-wise attendance" icon={<BookOpen aria-hidden="true" className="size-5 text-navy" />}>
      {summary.subjects.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted">No subject attendance records are available.</p>
      ) : (
        <ul className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
          {summary.subjects.map((row) => (
            <li key={row.subject.id} className="flex flex-col gap-3 rounded-[--radius-field] border border-line bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{row.subject.name}</p>
                  <p className="font-mono text-xs text-muted">{row.subject.code}</p>
                </div>
                <StandingBadge standing={row.standing} className="shrink-0" />
              </div>
              <dl className="grid grid-cols-3 gap-2 text-sm">
                <div>
                  <dt className="text-xs text-muted">Attended</dt>
                  <dd className="font-semibold tabular-nums text-ink">{row.attended}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Held</dt>
                  <dd className={row.eligible === null ? 'text-xs text-muted' : 'font-semibold tabular-nums text-ink'}>
                    {formatCount(row.eligible)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Attendance</dt>
                  <dd className={row.percentage === null ? 'text-xs text-muted' : 'font-semibold tabular-nums text-ink'}>
                    {formatPercentage(row.percentage)}
                  </dd>
                </div>
              </dl>
              <AttendanceProgress percentage={row.percentage} standing={row.standing} />
            </li>
          ))}
        </ul>
      )}
      <p className="border-t border-line px-5 py-3 text-xs text-muted">
        Bands: {summary.policy.goodThreshold}% and above good, {summary.policy.warningThreshold}–
        {summary.policy.goodThreshold}% needs attention, below {summary.policy.warningThreshold}% low. These are
        dashboard guidance thresholds, not official RCPIT rules, and need at least {summary.policy.minSessionsForStatus}{' '}
        completed classes.
      </p>
    </Card>
  );
}

function Trend({ summary }: { summary: StudentSummary }) {
  const weeks = summary.trend;
  const usePercent = summary.policy.totalsAvailable;
  const max = Math.max(1, ...weeks.map((w) => (usePercent ? 100 : w.attended)));

  return (
    <Card title="Weekly attendance" icon={<TrendingUp aria-hidden="true" className="size-5 text-navy" />}>
      {weeks.length < 2 ? (
        <p className="px-5 py-10 text-center text-sm text-muted">
          Attendance trends will appear as more attendance data becomes available.
        </p>
      ) : (
        <div className="px-5 py-5">
          <p className="mb-4 text-xs text-muted">
            {usePercent ? 'Attendance % per week (completed classes).' : 'Classes attended per week (completed classes).'}
          </p>
          <ol className="flex h-40 items-end gap-2" aria-label="Weekly attendance chart">
            {weeks.map((week) => {
              const value = usePercent ? week.percentage : week.attended;
              const label = new Date(`${week.weekStart}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
              return (
                <li key={week.weekStart} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="text-[11px] font-semibold tabular-nums text-ink">
                    {value === null ? '—' : usePercent ? `${Math.round(value)}%` : value}
                  </span>
                  <div
                    className="w-full max-w-10 rounded-t-md bg-navy"
                    style={{ height: `${value === null ? 0 : Math.max(2, (value / max) * 100)}%` }}
                    title={`Week of ${label}: ${value === null ? 'no completed classes' : usePercent ? `${value}%` : `${value} attended`}`}
                  />
                  <span className="w-full truncate text-center text-[10px] text-muted">{label}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </Card>
  );
}

function RecentActivity({ summary }: { summary: StudentSummary }) {
  return (
    <Card
      title="Recent attendance"
      icon={<History aria-hidden="true" className="size-5 text-navy" />}
      action={
        <Link to="/student/attendance/history" className="inline-flex items-center gap-1 text-sm font-semibold text-navy hover:underline">
          Full history <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      }
    >
      {summary.recent.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted">No attendance activity recorded yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {summary.recent.map((record) => (
            <li key={record.id} className="flex items-center justify-between gap-3 px-5 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{record.subject.name}</p>
                <p className="text-xs text-muted">
                  {formatDay(record.date)} · {formatClock(record.markedAt)}
                </p>
              </div>
              <RecordStatusPill status={record.status} inProgress={record.sessionStatus === 'OPEN'} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function UpcomingClasses() {
  const [entries, setEntries] = useState<TimetableEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // The existing role-scoped timetable endpoint (Module 4) — only this student's resolvable classes.
    timetableApi
      .list({ pageSize: 100 })
      .then((data) => setEntries(data.timetable))
      .catch(() => setFailed(true));
  }, []);

  const upcoming = entries ? upcomingClasses(entries, 4) : [];

  return (
    <Card
      title="Upcoming classes"
      icon={<CalendarClock aria-hidden="true" className="size-5 text-navy" />}
      action={
        <Link to="/student/timetable" className="text-sm font-semibold text-navy hover:underline">
          Timetable
        </Link>
      }
    >
      {failed ? (
        <p className="px-5 py-10 text-center text-sm text-muted">Unable to load your timetable right now.</p>
      ) : entries === null ? (
        <div className="space-y-2 p-5">
          <SkeletonBlock className="h-10" />
          <SkeletonBlock className="h-10" />
        </div>
      ) : upcoming.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted">No upcoming classes are available.</p>
      ) : (
        <ul className="divide-y divide-line">
          {upcoming.map(({ entry, dayOffset }) => (
            <li key={`${entry.id}-${dayOffset}`} className="flex items-start justify-between gap-3 px-5 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{entry.subject.name}</p>
                <p className="truncate text-xs text-muted">
                  {entry.teacher?.name ?? 'Faculty not assigned'}
                  {entry.classroom ? ` · ${entry.classroom}` : ''}
                </p>
              </div>
              <div className="shrink-0 text-right text-xs">
                <p className="font-semibold text-ink">
                  {dayOffset === 0 ? 'Today' : dayOffset === 1 ? 'Tomorrow' : DAY_LABELS[entry.dayOfWeek]}
                </p>
                <p className="tabular-nums text-muted">
                  {entry.startTime}–{entry.endTime}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function StudentDashboardPage() {
  const [summary, setSummary] = useState<StudentSummary | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    setError(null);
    setSummary(null);
    liveAttendanceApi
      .mySummary({ timeoutMs: REQUEST_TIMEOUT_MS })
      .then(setSummary)
      .catch(setError);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <LoadErrorPanel error={error} onRetry={load} />;

  if (!summary) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading your attendance">
        <SkeletonBlock className="h-36" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)]">
          <SkeletonBlock className="h-44" />
          <SkeletonBlock className="h-44" />
        </div>
        <SkeletonBlock className="h-64" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Welcome summary={summary} />

      {!summary.hasAnyData && (
        <div className="flex flex-col items-start gap-3 rounded-[--radius-card] border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink">
            <span className="font-semibold">No attendance data is available yet.</span>{' '}
            <span className="text-muted">Scan your teacher’s QR code in class and it will appear here.</span>
          </p>
          <Link
            to="/student/attendance"
            className="inline-flex shrink-0 items-center gap-2 rounded-[--radius-field] bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy-700"
          >
            <ScanLine aria-hidden="true" className="size-4" />
            Scan Attendance
          </Link>
        </div>
      )}

      <Warnings summary={summary} />
      <Overview summary={summary} />
      <SubjectAttendance summary={summary} />

      <div className="grid gap-6 lg:grid-cols-2">
        <RecentActivity summary={summary} />
        <UpcomingClasses />
      </div>

      <Trend summary={summary} />

      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
        <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        You can’t edit attendance records yourself. If you think a record is wrong, contact the faculty member who
        took that class (shown in your attendance history) or the department office.
      </p>
    </div>
  );
}
