import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, Clock, DoorOpen, Play, QrCode, RefreshCw, Users } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/hooks/useToast';
import { ApiRequestError } from '@/lib/api';
import { liveAttendanceApi } from '@/lib/attendanceApi';
import { cn } from '@/lib/cn';
import { DAY_LABELS } from '@/types/timetable';
import type { EligibleTimetableEntry, EligibleTimetablesResult } from '@/types/attendance';

const YEAR_LABELS: Record<string, string> = { FIRST: 'First Year', SECOND: 'Second Year', THIRD: 'Third Year', FOURTH: 'Fourth Year' };

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-0.5 truncate text-sm text-ink">{children}</dd>
    </div>
  );
}

function ClassAttendanceCard({
  entry,
  isStarting,
  disabled,
  onStart,
  onResume,
}: {
  entry: EligibleTimetableEntry;
  isStarting: boolean;
  disabled: boolean;
  onStart: () => void;
  onResume: (sessionId: string) => void;
}) {
  const canStart = entry.isToday && entry.blockers.length === 0;

  return (
    <article
      className={cn(
        'flex flex-col gap-4 rounded-[--radius-card] border bg-surface p-5 shadow-[0_1px_2px_rgba(11,42,74,0.04)]',
        entry.activeSession ? 'border-success/40' : 'border-line',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">{entry.subject.name}</h2>
          <p className="font-mono text-xs text-muted">{entry.subject.code}</p>
        </div>
        {entry.activeSession ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-success-50 px-2.5 py-1 text-xs font-semibold text-success">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
            Session active
          </span>
        ) : entry.isToday ? (
          <span className="shrink-0 rounded-full bg-gold-50 px-2.5 py-1 text-xs font-semibold text-gold-600">Today</span>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink">
        <span className="inline-flex items-center gap-1.5">
          <CalendarClock aria-hidden="true" className="size-4 text-muted" />
          {DAY_LABELS[entry.dayOfWeek]}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock aria-hidden="true" className="size-4 text-muted" />
          {entry.startTime} – {entry.endTime}
        </span>
        {entry.classroom && (
          <span className="inline-flex items-center gap-1.5">
            <DoorOpen aria-hidden="true" className="size-4 text-muted" />
            {entry.classroom}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <Users aria-hidden="true" className="size-4 text-muted" />
          {entry.division ? `Division ${entry.division.name}` : 'All divisions'}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-4">
        <Detail label="Course">{entry.course.name}</Detail>
        <Detail label="Year">{YEAR_LABELS[entry.yearOfStudy] ?? entry.yearOfStudy}</Detail>
        <Detail label="Semester">{entry.semester}</Detail>
        <Detail label="Academic year">{entry.academicSession.label}</Detail>
      </dl>

      {entry.blockers.length > 0 && (
        <Alert tone="warning" title="Attendance cannot be started for this class">
          <ul className="list-disc space-y-0.5 pl-4">
            {entry.blockers.map((blocker) => (
              <li key={blocker}>{blocker}</li>
            ))}
          </ul>
        </Alert>
      )}

      {entry.activeSession ? (
        <Button onClick={() => entry.activeSession && onResume(entry.activeSession.id)} fullWidth>
          <QrCode aria-hidden="true" className="size-4" />
          Open Active Session
        </Button>
      ) : canStart ? (
        <Button
          onClick={onStart}
          isLoading={isStarting}
          loadingLabel="Starting…"
          disabled={disabled}
          fullWidth
          className="min-h-12 text-base"
        >
          <Play aria-hidden="true" className="size-4" />
          START ATTENDANCE
        </Button>
      ) : entry.blockers.length === 0 ? (
        <p className="rounded-[--radius-field] bg-canvas px-3 py-2.5 text-center text-sm text-muted">
          Attendance can be started on {DAY_LABELS[entry.dayOfWeek]}.
        </p>
      ) : null}
    </article>
  );
}

export default function TeacherAttendancePage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [result, setResult] = useState<EligibleTimetablesResult | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [startingId, setStartingId] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

  const load = useCallback(() => {
    setStatus('loading');
    liveAttendanceApi
      .eligibleTimetables()
      .then((data) => {
        setResult(data);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleStart = async (entry: EligibleTimetableEntry) => {
    setStartingId(entry.id);
    setStartError(null);
    try {
      const { session, resumed, message } = await liveAttendanceApi.startSession(entry.id);
      showToast(resumed ? message : `Attendance started for ${session.subject.name}.`, 'success');
      navigate(`/teacher/attendance/session/${session.id}`);
    } catch (error) {
      setStartError(error instanceof ApiRequestError ? error.message : 'Unable to start attendance. Please try again.');
      // The server may know something this page doesn't (e.g. another session became active).
      load();
    } finally {
      setStartingId(null);
    }
  };

  const today = result?.entries.filter((entry) => entry.isToday) ?? [];
  const otherDays = result?.entries.filter((entry) => !entry.isToday) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Take Attendance</h1>
          <p className="mt-1 text-sm text-muted">
            Start a dynamic QR attendance session for one of your scheduled classes
            {result ? ` · Today is ${DAY_LABELS[result.today]}` : ''}.
          </p>
        </div>
        {status === 'ready' && (
          <Button variant="secondary" onClick={load}>
            <RefreshCw aria-hidden="true" className="size-4" />
            Refresh
          </Button>
        )}
      </div>

      {startError && (
        <Alert tone="error" title="Attendance was not started">
          {startError}
        </Alert>
      )}

      {status === 'loading' && (
        <div className="rounded-[--radius-card] border border-line bg-surface px-6 py-16 text-center text-sm text-muted">
          Loading your classes…
        </div>
      )}

      {status === 'error' && (
        <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface px-6 py-16 text-center">
          <p className="font-semibold text-ink">Unable to load your classes.</p>
          <Button variant="secondary" onClick={load}>
            <RefreshCw aria-hidden="true" className="size-4" />
            Try Again
          </Button>
        </div>
      )}

      {status === 'ready' && result && !result.teacherLinked && (
        <Alert tone="warning" title="No faculty profile linked">
          Your account is not linked to a faculty profile, so no classes can be shown. Please contact the
          administrator.
        </Alert>
      )}

      {status === 'ready' && result?.teacherLinked && result.entries.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-navy-50">
            <QrCode aria-hidden="true" className="size-6 text-navy" />
          </span>
          <p className="font-semibold text-ink">No eligible classes are available for attendance.</p>
          <p className="max-w-sm text-sm text-muted">
            Classes appear here once an administrator assigns you to an active timetable entry.
          </p>
        </div>
      )}

      {status === 'ready' && result?.teacherLinked && result.entries.length > 0 && (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Today’s classes</h2>
            {today.length === 0 ? (
              <p className="rounded-[--radius-card] border border-line bg-surface px-5 py-6 text-sm text-muted">
                You have no classes scheduled for today.
              </p>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {today.map((entry) => (
                  <ClassAttendanceCard
                    key={entry.id}
                    entry={entry}
                    isStarting={startingId === entry.id}
                    disabled={startingId !== null}
                    onStart={() => void handleStart(entry)}
                    onResume={(sessionId) => navigate(`/teacher/attendance/session/${sessionId}`)}
                  />
                ))}
              </div>
            )}
          </section>

          {otherDays.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Other days</h2>
              <div className="grid gap-4 lg:grid-cols-2">
                {otherDays.map((entry) => (
                  <ClassAttendanceCard
                    key={entry.id}
                    entry={entry}
                    isStarting={false}
                    disabled
                    onStart={() => undefined}
                    onResume={(sessionId) => navigate(`/teacher/attendance/session/${sessionId}`)}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
