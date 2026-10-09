import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Radio, RefreshCw, ShieldAlert, WifiOff } from 'lucide-react';
import { LiveConnectionBadge } from '@/components/attendance/LiveConnectionBadge';
import { Alert } from '@/components/ui/Alert';
import { useLivePoll } from '@/hooks/useLivePoll';
import { liveAttendanceApi } from '@/lib/attendanceApi';
import type { LiveOverview } from '@/types/attendance';

const POLL_MS = 5000;
const REQUEST_TIMEOUT_MS = 8000;

function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function minutesLeft(expiresAt: string | null, serverNow: string): string {
  if (!expiresAt) return '—';
  const minutes = Math.max(0, Math.ceil((Date.parse(expiresAt) - Date.parse(serverNow)) / 60_000));
  return `${minutes} min`;
}

/**
 * Admin — what is happening across the institution right now. Every figure is
 * counted from real rows by GET /attendance/live; this is deliberately not
 * the Module 10 analytics dashboard (no charts, no trends).
 */
export default function AttendanceLivePage() {
  const [overview, setOverview] = useState<LiveOverview | null>(null);

  const { connection, failure } = useLivePoll({
    fetcher: useCallback(
      (signal: AbortSignal) => liveAttendanceApi.liveOverview({ signal, timeoutMs: REQUEST_TIMEOUT_MS }),
      [],
    ),
    onData: setOverview,
    intervalMs: POLL_MS,
    enabled: true,
  });

  const header = (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Live Attendance Monitor</h1>
        <p className="mt-1 text-sm text-muted">
          Active attendance sessions across the institute, refreshed every {POLL_MS / 1000} seconds from the database.
        </p>
      </div>
      <LiveConnectionBadge connection={connection} className="self-start" />
    </div>
  );

  if (failure) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface px-6 py-16 text-center">
          <ShieldAlert aria-hidden="true" className="size-8 text-crimson" />
          <p className="font-semibold text-ink">
            {failure === 'forbidden'
              ? 'You do not have permission to view live attendance.'
              : 'Your sign-in has expired. Please sign in again.'}
          </p>
        </div>
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <div
          role="status"
          className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface px-6 py-16 text-center text-sm text-muted"
        >
          {connection === 'reconnecting' || connection === 'error' ? (
            <>
              <WifiOff aria-hidden="true" className="size-6 text-warning" />
              Unable to refresh attendance data. Retrying...
            </>
          ) : (
            <>
              <RefreshCw aria-hidden="true" className="size-5 animate-spin text-navy" />
              Loading live attendance…
            </>
          )}
        </div>
      </div>
    );
  }

  const { summary, activeSessions } = overview;
  const tiles = [
    { label: 'Active sessions', value: summary.activeSessions },
    { label: 'Closed today', value: summary.closedToday },
    { label: 'Expired today', value: summary.expiredToday },
    { label: 'Attendance records today', value: summary.recordsToday },
    { label: 'Subjects with active sessions', value: summary.subjectsWithActiveSessions },
    { label: 'Teachers with active sessions', value: summary.teachersWithActiveSessions },
  ];

  return (
    <div className="flex flex-col gap-6">
      {header}

      {(connection === 'reconnecting' || connection === 'error') && (
        <Alert tone={connection === 'error' ? 'error' : 'warning'}>
          Unable to refresh attendance data. Retrying... Figures below are from the last successful update.
        </Alert>
      )}

      {!overview.hasAnyActivity ? (
        <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-navy-50">
            <Radio aria-hidden="true" className="size-6 text-navy" />
          </span>
          <p className="font-semibold text-ink">No attendance activity recorded yet.</p>
          <p className="max-w-sm text-sm text-muted">
            This page fills in automatically once a teacher starts an attendance session.
          </p>
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {tiles.map((tile) => (
              <div key={tile.label} className="rounded-[--radius-card] border border-line bg-surface p-4">
                <dt className="text-xs font-semibold uppercase leading-snug tracking-wide text-muted">{tile.label}</dt>
                <dd className="mt-1.5 text-2xl font-bold tabular-nums text-navy">{tile.value}</dd>
              </div>
            ))}
          </dl>
          <p className="-mt-3 text-xs text-muted">“Today” is the institute’s calendar day.</p>

          <section className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 className="font-semibold text-ink">Active sessions</h2>
              <Link to="/admin/attendance/sessions" className="text-sm font-semibold text-navy hover:underline">
                All sessions
              </Link>
            </div>

            {activeSessions.length === 0 ? (
              <p className="px-6 py-12 text-center text-sm text-muted">No active attendance sessions.</p>
            ) : (
              <>
                <ul className="divide-y divide-line md:hidden">
                  {activeSessions.map((session) => (
                    <li key={session.id}>
                      <Link
                        to={`/admin/attendance/sessions/${session.id}`}
                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-canvas/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">{session.subject.name}</p>
                          <p className="truncate text-xs text-muted">
                            {session.teacher?.name ?? 'No teacher'} · started {formatClock(session.startedAt)} ·{' '}
                            {minutesLeft(session.expiresAt, overview.serverNow)} left
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-lg font-bold tabular-nums text-success">{session.presentCount}</span>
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
                        <th className="px-4 py-3 font-semibold">Teacher</th>
                        <th className="px-4 py-3 font-semibold">Division</th>
                        <th className="px-4 py-3 font-semibold">Classroom</th>
                        <th className="px-4 py-3 font-semibold">Started</th>
                        <th className="px-4 py-3 font-semibold">Time left</th>
                        <th className="px-4 py-3 font-semibold">Present</th>
                        <th className="px-4 py-3 font-semibold">Last attendance</th>
                        <th className="px-4 py-3 font-semibold">
                          <span className="sr-only">Details</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeSessions.map((session) => (
                        <tr key={session.id} className="border-b border-line last:border-0">
                          <td className="px-4 py-3 font-semibold text-ink">
                            {session.subject.name}{' '}
                            <span className="font-normal text-muted">({session.subject.code})</span>
                          </td>
                          <td className="px-4 py-3 text-ink">{session.teacher?.name ?? '—'}</td>
                          <td className="px-4 py-3 text-ink">{session.division?.name ?? 'All'}</td>
                          <td className="px-4 py-3 text-ink">{session.classroom ?? '—'}</td>
                          <td className="px-4 py-3 tabular-nums text-ink">{formatClock(session.startedAt)}</td>
                          <td className="px-4 py-3 tabular-nums text-ink">
                            {minutesLeft(session.expiresAt, overview.serverNow)}
                          </td>
                          <td className="px-4 py-3 font-semibold tabular-nums text-success">{session.presentCount}</td>
                          <td className="px-4 py-3 tabular-nums text-ink">
                            {session.lastMarkedAt ? formatClock(session.lastMarkedAt) : '—'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Link
                              to={`/admin/attendance/sessions/${session.id}`}
                              className="text-sm font-semibold text-navy hover:underline"
                            >
                              View details
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
