import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, History } from 'lucide-react';
import { AttendanceProgress, LoadErrorPanel, RecordStatusPill, SkeletonBlock, StandingBadge } from '@/components/student-attendance/AttendanceBits';
import { DateRangeFilter } from '@/components/teacher-reports/DateRangeFilter';
import { liveAttendanceApi } from '@/lib/attendanceApi';
import { formatClock, formatCount, formatDay, formatPercentage } from '@/lib/attendanceFormat';
import type { DateRange, TeacherOptions, TeacherStudentDetail } from '@/types/attendance';

/**
 * One student's attendance in *this teacher's* classes only. The server
 * returns 404 unless the student has a record in one of the teacher's
 * sessions (or, under the year-wide policy, is on one of their rosters).
 */
export default function TeacherStudentAttendancePage() {
  const { id = '' } = useParams();
  const [options, setOptions] = useState<TeacherOptions | null>(null);
  const [range, setRange] = useState<DateRange>({});
  const [detail, setDetail] = useState<TeacherStudentDetail | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    liveAttendanceApi.teacherOptions().then(setOptions).catch(() => undefined);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    liveAttendanceApi
      .teacherStudent(id, range, { signal: controller.signal, timeoutMs: 15_000 })
      .then((data) => !controller.signal.aborted && setDetail(data))
      .catch((err) => !controller.signal.aborted && setError(err));
    return () => controller.abort();
  }, [id, range, retryKey]);

  const back = (
    <Link to="/teacher/reports?type=students" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-navy hover:underline">
      <ArrowLeft aria-hidden="true" className="size-4" />
      Student reports
    </Link>
  );

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <LoadErrorPanel error={error} onRetry={() => setRetryKey((k) => k + 1)} />
      </div>
    );
  }
  if (!detail) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <SkeletonBlock className="h-32" />
        <SkeletonBlock className="h-64" />
      </div>
    );
  }

  const { student } = detail;
  return (
    <div className="flex flex-col gap-6">
      {back}
      <section className="rounded-[--radius-card] border border-line bg-surface p-5 sm:p-6">
        <h1 className="text-2xl font-bold tracking-tight text-navy">{student.name}</h1>
        <p className="mt-1 text-sm text-muted">Attendance in your classes only.</p>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
          {[
            ['PRN', student.prn],
            ['Department', student.department],
            ['Course', `${student.course} · ${student.year}`],
            ['Division', student.division],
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

      <section className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
        <div className="flex items-center gap-2 border-b border-line px-5 py-4">
          <BookOpen aria-hidden="true" className="size-5 text-navy" />
          <h2 className="font-semibold text-ink">Subject-wise attendance</h2>
        </div>
        {detail.subjects.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted">No attendance records match the selected filters.</p>
        ) : (
          <ul className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
            {detail.subjects.map((row) => (
              <li key={row.subject.id} className="flex flex-col gap-3 rounded-[--radius-field] border border-line p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">{row.subject.name}</p>
                    <p className="font-mono text-xs text-muted">{row.subject.code}</p>
                  </div>
                  <StandingBadge standing={row.standing} />
                </div>
                <dl className="grid grid-cols-4 gap-2 text-sm">
                  {[
                    ['Present', String(row.attended)],
                    ['Eligible', formatCount(row.eligible)],
                    ['Absent', formatCount(row.absent)],
                    ['Attendance', formatPercentage(row.percentage)],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs text-muted">{label}</dt>
                      <dd className={value === 'Not available' ? 'text-xs text-muted' : 'font-semibold tabular-nums text-ink'}>{value}</dd>
                    </div>
                  ))}
                </dl>
                <AttendanceProgress percentage={row.percentage} standing={row.standing} />
              </li>
            ))}
          </ul>
        )}
        {detail.policy.rosterPolicy === 'strict' && (
          <p className="border-t border-line px-5 py-3 text-xs text-muted">
            Attendance percentages cannot be calculated because eligible session information is incomplete. Present counts are exact.
          </p>
        )}
      </section>

      <section className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
        <div className="flex items-center gap-2 border-b border-line px-5 py-4">
          <History aria-hidden="true" className="size-5 text-navy" />
          <h2 className="font-semibold text-ink">Attendance records</h2>
        </div>
        {detail.records.length === 0 && (detail.missed?.length ?? 0) === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted">No attendance records match the selected filters.</p>
        ) : (
          <ul className="divide-y divide-line">
            {detail.records.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{r.subject.name}</p>
                  <p className="text-xs text-muted">
                    {formatDay(r.date)} · class {r.classStartTime}–{r.classEndTime} · marked {formatClock(r.markedAt)}
                  </p>
                </div>
                <RecordStatusPill status={r.status} inProgress={r.sessionStatus === 'OPEN'} />
              </li>
            ))}
            {(detail.missed ?? []).map((m) => (
              <li key={m.sessionId} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{m.subject.name}</p>
                  <p className="text-xs text-muted">
                    {formatDay(m.date)} · class {m.classStartTime}–{m.classEndTime} · no attendance recorded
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
