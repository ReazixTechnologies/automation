import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, ClipboardList, FileSpreadsheet, History, Info, QrCode, TriangleAlert } from 'lucide-react';
import { SessionStatusBadge } from '@/components/attendance/SessionStatusBadge';
import { AttendanceProgress, LoadErrorPanel, SkeletonBlock, StandingBadge } from '@/components/student-attendance/AttendanceBits';
import { DateRangeFilter } from '@/components/teacher-reports/DateRangeFilter';
import { liveAttendanceApi } from '@/lib/attendanceApi';
import { formatDay, formatPercentage, greetingFor } from '@/lib/attendanceFormat';
import { cn } from '@/lib/cn';
import type { DateRange, TeacherDashboard, TeacherOptions } from '@/types/attendance';

const REQUEST_TIMEOUT_MS = 15_000;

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

function Stat({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div className="rounded-[--radius-card] border border-line bg-surface p-4">
      <p className="text-xs font-semibold uppercase leading-snug tracking-wide text-muted">{label}</p>
      <p className="mt-1.5 text-2xl font-bold tabular-nums text-navy">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

const REPORT_LINKS = [
  { type: 'summary', label: 'Subject summary' },
  { type: 'students', label: 'Student attendance' },
  { type: 'range', label: 'Date-range records' },
  { type: 'low', label: 'Low attendance' },
];

export default function TeacherDashboardPage() {
  const [options, setOptions] = useState<TeacherOptions | null>(null);
  const [range, setRange] = useState<DateRange>({});
  const [dashboard, setDashboard] = useState<TeacherDashboard | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    liveAttendanceApi.teacherOptions().then(setOptions).catch(setError);
  }, [retryKey]);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    liveAttendanceApi
      .teacherDashboard(range, { signal: controller.signal, timeoutMs: REQUEST_TIMEOUT_MS })
      .then((data) => !controller.signal.aborted && setDashboard(data))
      .catch((err) => !controller.signal.aborted && setError(err));
    return () => controller.abort();
  }, [range, retryKey]);

  const retry = useCallback(() => setRetryKey((k) => k + 1), []);

  if (error) return <LoadErrorPanel error={error} onRetry={retry} />;
  if (!dashboard) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading your dashboard">
        <SkeletonBlock className="h-32" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <SkeletonBlock key={i} className="h-24" />
          ))}
        </div>
        <SkeletonBlock className="h-64" />
      </div>
    );
  }

  const { teacher, summary } = dashboard;
  const rangeQuery = new URLSearchParams(Object.entries(range).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-[--radius-card] border border-line bg-surface p-5 sm:p-6">
        <h1 className="text-2xl font-bold tracking-tight text-navy">
          {greetingFor()}, {teacher.name}
        </h1>
        <p className="mt-1 text-sm text-muted">Here is your teaching and attendance overview.</p>
        <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
          {[
            ['Designation', teacher.designation],
            ['Department', teacher.department],
            ['Academic year', teacher.academicYear ?? 'Not available'],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</dt>
              <dd className="mt-0.5 text-sm font-medium text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="rounded-[--radius-card] border border-line bg-surface p-4 sm:p-5">
        <DateRangeFilter value={range} onChange={setRange} academicYear={options?.academicYear ?? null} />
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Assigned subjects" value={summary.assignedSubjects} />
        <Stat label="Weekly scheduled classes" value={summary.weeklyScheduledClasses} hint="Active timetable entries" />
        <Stat label="Completed sessions" value={summary.completedSessions} hint="In this period" />
        <Stat label="Attendance records" value={summary.attendanceRecords} hint="In this period" />
        <Stat label="Active sessions" value={summary.activeSessions} hint="Right now" />
        <Stat
          label="Students tracked"
          value={summary.studentsTracked}
          hint={summary.studentsTrackedBasis === 'roster' ? 'Expected in your classes' : 'With recorded attendance'}
        />
      </div>

      <Card
        title="Subject overview"
        icon={<BookOpen aria-hidden="true" className="size-5 text-navy" />}
        action={
          <Link to="/teacher/timetable" className="text-sm font-semibold text-navy hover:underline">
            My timetable
          </Link>
        }
      >
        {dashboard.subjects.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted">
            No subjects are assigned to you yet. They appear once an administrator adds you to a timetable entry or a
            subject assignment.
          </p>
        ) : (
          <ul className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
            {dashboard.subjects.map((row) => (
              <li key={row.subject.id} className="flex flex-col gap-3 rounded-[--radius-field] border border-line bg-surface p-4">
                <div>
                  <p className="font-semibold text-ink">{row.subject.name}</p>
                  <p className="text-xs text-muted">
                    <span className="font-mono">{row.subject.code}</span> · {row.subject.course.name} · Semester{' '}
                    {row.subject.semester}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{row.subject.divisions.join(', ') || 'Division not assigned'}</p>
                </div>
                <dl className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <dt className="text-xs text-muted">Sessions</dt>
                    <dd className="font-semibold tabular-nums text-ink">{row.sessionsConducted}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Present marks</dt>
                    <dd className="font-semibold tabular-nums text-ink">{row.attendanceMarks}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Attendance</dt>
                    <dd className={row.percentage === null ? 'text-xs text-muted' : 'font-semibold tabular-nums text-ink'}>
                      {formatPercentage(row.percentage)}
                    </dd>
                  </div>
                </dl>
                <AttendanceProgress percentage={row.percentage} standing={null} />
                <Link
                  to={`/teacher/reports?type=subject&subjectId=${row.subject.id}${rangeQuery ? `&${rangeQuery}` : ''}`}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-navy hover:underline"
                >
                  Subject report <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {dashboard.policy.rosterPolicy === 'strict' && dashboard.subjects.length > 0 && (
          <p className="flex items-start gap-1.5 border-t border-line px-5 py-3 text-xs text-muted">
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            Attendance percentages cannot be calculated because eligible session information is incomplete (students are
            not linked to divisions). Session and present counts are exact.
          </p>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Low attendance"
          icon={<TriangleAlert aria-hidden="true" className="size-5 text-crimson" />}
          action={
            <Link to={`/teacher/reports?type=low${rangeQuery ? `&${rangeQuery}` : ''}`} className="text-sm font-semibold text-navy hover:underline">
              Full list
            </Link>
          }
        >
          {!dashboard.lowAttendance.available ? (
            <p className="px-5 py-8 text-center text-sm text-muted">
              Attendance percentages cannot be calculated because eligible session information is incomplete.
            </p>
          ) : dashboard.lowAttendance.preview.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted">
              No students currently meet the configured low-attendance threshold based on available data.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {dashboard.lowAttendance.preview.map((row) => (
                <li key={`${row.student.id}-${row.subject.id}`}>
                  <Link
                    to={`/teacher/students/${row.student.id}/attendance`}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-canvas/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{row.student.name}</p>
                      <p className="truncate text-xs text-muted">
                        <span className="font-mono">{row.student.prn}</span> · {row.subject.name} · {row.tally.attended}/
                        {row.tally.eligible} classes
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-semibold tabular-nums text-ink">{formatPercentage(row.tally.percentage)}</span>
                      <StandingBadge standing={row.tally.standing} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {dashboard.lowAttendance.available && (
            <p className="border-t border-line px-5 py-3 text-xs text-muted">
              Below {dashboard.policy.goodThreshold}% with at least {dashboard.policy.minSessionsForStatus} completed classes —
              a configurable dashboard threshold, not an official RCPIT rule. {dashboard.lowAttendance.total} in total.
            </p>
          )}
        </Card>

        <Card
          title="Recent sessions"
          icon={<History aria-hidden="true" className="size-5 text-navy" />}
          action={
            <Link to="/teacher/attendance/history" className="text-sm font-semibold text-navy hover:underline">
              Session history
            </Link>
          }
        >
          {dashboard.recentSessions.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-5 py-8 text-center">
              <p className="text-sm text-muted">No attendance sessions are available yet.</p>
              <Link
                to="/teacher/attendance"
                className="inline-flex items-center gap-2 rounded-[--radius-field] bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy-700"
              >
                <QrCode aria-hidden="true" className="size-4" />
                Take Attendance
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {dashboard.recentSessions.map((session) => (
                <li key={session.id}>
                  <Link
                    to={`/teacher/attendance/session/${session.id}`}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-canvas/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{session.subject.name}</p>
                      <p className="text-xs text-muted">
                        {formatDay(session.date)} · {session.startTime}–{session.endTime} · {session.presentCount} present
                      </p>
                    </div>
                    <SessionStatusBadge status={session.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Reports" icon={<FileSpreadsheet aria-hidden="true" className="size-5 text-navy" />}>
        <div className="flex flex-wrap gap-2 p-5">
          {REPORT_LINKS.map((link) => (
            <Link
              key={link.type}
              to={`/teacher/reports?type=${link.type}${rangeQuery ? `&${rangeQuery}` : ''}`}
              className="inline-flex items-center gap-2 rounded-[--radius-field] border border-line-strong px-4 py-2 text-sm font-semibold text-navy hover:bg-navy-50"
            >
              <ClipboardList aria-hidden="true" className="size-4" />
              {link.label}
            </Link>
          ))}
          <p className="w-full text-xs text-muted">Every report can be previewed, exported to Excel or PDF, and printed.</p>
        </div>
      </Card>
    </div>
  );
}
