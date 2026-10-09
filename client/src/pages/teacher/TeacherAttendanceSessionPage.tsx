import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Activity, ArrowLeft, Maximize2, RefreshCw, ShieldAlert, Square, Table2, WifiOff } from 'lucide-react';
import { AttendanceSummary } from '@/components/attendance/AttendanceSummary';
import { LiveConnectionBadge } from '@/components/attendance/LiveConnectionBadge';
import { QrCodeCanvas } from '@/components/attendance/QrCodeCanvas';
import { RecentActivity } from '@/components/attendance/RecentActivity';
import { SessionRecordsTable } from '@/components/attendance/SessionRecordsTable';
import { SessionStatusBadge } from '@/components/attendance/SessionStatusBadge';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useLivePoll } from '@/hooks/useLivePoll';
import { useToast } from '@/hooks/useToast';
import { ApiRequestError } from '@/lib/api';
import { liveAttendanceApi } from '@/lib/attendanceApi';
import type { LiveSession, QrState } from '@/types/attendance';

// Module 6: the session summary is polled every 4 s while the session is open.
const SESSION_POLL_MS = 4000;
const REQUEST_TIMEOUT_MS = 8000;
const QR_RETRY_MS = 2000;

function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC', // the session date is stored as the institute's calendar date at UTC midnight
  });
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="shrink-0 text-sm text-muted">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium text-ink">{children}</dd>
    </div>
  );
}

function usePageVisible(): boolean {
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const onChange = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return visible;
}

export default function TeacherAttendanceSessionPage() {
  const { id = '' } = useParams();
  const { showToast } = useToast();
  const pageVisible = usePageVisible();

  const [session, setSession] = useState<LiveSession | null>(null);
  const [qr, setQr] = useState<QrState | null>(null);
  const [qrFailing, setQrFailing] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Server time minus browser time. Every countdown is computed against the
  // server's clock — the browser only decides when to redraw — so a refresh
  // never resets or skews it.
  const clockOffsetRef = useRef(0);
  const qrPanelRef = useRef<HTMLDivElement>(null);
  const serverNow = now + clockOffsetRef.current;

  const isOpen = session?.status === 'OPEN';

  // The live summary (status, present count, newest marks). The first poll is
  // also how a browser refresh resumes the session — nothing is created here.
  // Polling stops once the server reports the session closed or expired.
  const { connection, failure, refreshNow } = useLivePoll({
    fetcher: useCallback(
      (signal: AbortSignal) => liveAttendanceApi.getSession(id, { signal, timeoutMs: REQUEST_TIMEOUT_MS }),
      [id],
    ),
    onData: ({ session: fresh }) => {
      clockOffsetRef.current = Date.parse(fresh.serverNow) - Date.now();
      setSession(fresh);
    },
    intervalMs: SESSION_POLL_MS,
    enabled: session === null || isOpen,
  });

  // QR rotation loop. Each request is scheduled only after the previous one
  // finishes, for the moment the server says the current code expires — so
  // requests never overlap, and the server alone decides when a code changes.
  // Paused while the tab is hidden: nobody can scan a code that isn't shown.
  useEffect(() => {
    if (!isOpen || !pageVisible) return;
    let cancelled = false;
    let timer: number | undefined;

    const tick = async () => {
      try {
        const { qr: state } = await liveAttendanceApi.getQr(id);
        if (cancelled) return;
        clockOffsetRef.current = Date.parse(state.serverNow) - Date.now();
        setQr(state);
        setQrFailing(false);

        if (state.status !== 'OPEN' || !state.token || !state.qrExpiresAt) {
          refreshNow();
          return;
        }
        const delay = Math.max(500, Date.parse(state.qrExpiresAt) - Date.parse(state.serverNow));
        timer = window.setTimeout(() => void tick(), delay);
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiRequestError && [401, 403, 404].includes(error.status)) {
          refreshNow(); // let the summary poll surface the real reason
          return;
        }
        setQrFailing(true);
        timer = window.setTimeout(() => void tick(), QR_RETRY_MS);
      }
    };

    void tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [id, isOpen, pageVisible, refreshNow]);

  // Redraw countdowns.
  useEffect(() => {
    if (!isOpen) return;
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, [isOpen]);

  // Module 5's close endpoint — the only way a session is closed.
  const handleClose = async () => {
    setIsClosing(true);
    try {
      const { session: closed, message } = await liveAttendanceApi.closeSession(id);
      setSession(closed);
      setQr(null);
      setConfirmClose(false);
      showToast(message, 'success');
    } catch (error) {
      showToast(error instanceof ApiRequestError ? error.message : 'Unable to close the session.', 'error');
    } finally {
      setIsClosing(false);
    }
  };

  const showFullscreen = () => {
    void qrPanelRef.current?.requestFullscreen?.().catch(() => undefined);
  };

  if (failure) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface px-6 py-16 text-center">
        <ShieldAlert aria-hidden="true" className="size-8 text-crimson" />
        <p className="font-semibold text-ink">
          {failure === 'forbidden'
            ? 'You do not have permission to view this session.'
            : 'Your sign-in has expired. Please sign in again.'}
        </p>
        <Link
          to={failure === 'forbidden' ? '/teacher/attendance' : '/login'}
          className="inline-flex min-h-11 items-center gap-2 rounded-[--radius-field] px-5 text-sm font-semibold text-navy hover:bg-navy-50"
        >
          {failure === 'forbidden' ? 'Back to classes' : 'Sign in'}
        </Link>
      </div>
    );
  }

  if (!session) {
    return (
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
            Loading attendance session…
          </>
        )}
      </div>
    );
  }

  const sessionRemaining = session.expiresAt ? Date.parse(session.expiresAt) - serverNow : 0;
  const qrRemaining = qr?.qrExpiresAt ? Date.parse(qr.qrExpiresAt) - serverNow : 0;
  const rotationMs = session.qrRotationSeconds * 1000;
  const qrUsable = isOpen && qr?.token && qrRemaining > 0 && sessionRemaining > 0;
  const tableRefreshKey = `${session.presentCount}|${session.lastMarkedAt ?? ''}|${session.status}`;
  const endedMessage =
    session.status === 'EXPIRED' ? 'This attendance session has expired.' : 'This attendance session is closed.';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          to="/teacher/attendance"
          className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-navy hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          All classes
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-navy">Attendance Session</h1>
          <SessionStatusBadge status={session.status} />
          {isOpen && <LiveConnectionBadge connection={connection} />}
        </div>
      </div>

      {isOpen && (connection === 'reconnecting' || connection === 'error') && (
        <Alert tone={connection === 'error' ? 'error' : 'warning'}>
          Unable to refresh attendance data. Retrying... The figures below are from the last successful update.
        </Alert>
      )}

      {!isOpen && (
        <Alert tone={session.status === 'EXPIRED' ? 'warning' : 'info'} title={endedMessage}>
          No further attendance can be marked. The final recorded count is {session.presentCount}{' '}
          {session.presentCount === 1 ? 'student' : 'students'} present.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* Left — session details and controls */}
        <section className="flex flex-col gap-5 rounded-[--radius-card] border border-line bg-surface p-5 sm:p-6">
          <div>
            <h2 className="text-xl font-semibold text-ink">{session.subject.name}</h2>
            <p className="font-mono text-sm text-muted">{session.subject.code}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-[--radius-field] border border-line bg-canvas p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Time remaining</p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-navy" aria-live="off">
                {isOpen ? formatCountdown(sessionRemaining) : '00:00'}
              </p>
            </div>
            <div className="rounded-[--radius-field] border border-line bg-canvas p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Present</p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-success">{session.presentCount}</p>
            </div>
          </div>

          <dl className="divide-y divide-line">
            <InfoRow label="Teacher">{session.teacher?.name ?? '—'}</InfoRow>
            {session.course && <InfoRow label="Course">{session.course.name}</InfoRow>}
            {session.semester !== null && <InfoRow label="Semester">{session.semester}</InfoRow>}
            <InfoRow label="Division">{session.division ? session.division.name : 'All divisions'}</InfoRow>
            {session.classroom && <InfoRow label="Classroom">{session.classroom}</InfoRow>}
            <InfoRow label="Date">{formatDate(session.date)}</InfoRow>
            <InfoRow label="Class time">
              {session.classStartTime} – {session.classEndTime}
            </InfoRow>
            <InfoRow label="Session started">{formatClock(session.startedAt)}</InfoRow>
            {session.expiresAt && <InfoRow label="Session ends">{formatClock(session.expiresAt)}</InfoRow>}
            {session.closedAt && <InfoRow label="Closed at">{formatClock(session.closedAt)}</InfoRow>}
          </dl>

          {isOpen && (
            <Button
              variant="secondary"
              onClick={() => setConfirmClose(true)}
              fullWidth
              className="border-crimson/40 text-crimson hover:bg-crimson-50"
            >
              <Square aria-hidden="true" className="size-4" />
              Close Session
            </Button>
          )}
        </section>

        {/* Right — the QR code */}
        <section
          ref={qrPanelRef}
          className="flex flex-col items-center justify-center gap-4 rounded-[--radius-card] border border-line bg-surface p-5 sm:p-6 [&:fullscreen]:bg-white"
        >
          {isOpen ? (
            <>
              <div className="flex w-full items-center justify-between gap-3">
                <p className="text-sm font-semibold text-ink">Scan to mark attendance</p>
                <button
                  type="button"
                  onClick={showFullscreen}
                  className="inline-flex items-center gap-1.5 rounded-[--radius-field] px-2.5 py-1.5 text-xs font-semibold text-navy hover:bg-navy-50"
                >
                  <Maximize2 aria-hidden="true" className="size-3.5" />
                  Full screen
                </button>
              </div>

              <div className="relative w-full max-w-[min(100%,560px)]">
                {qr?.token ? (
                  <QrCodeCanvas
                    value={qr.token}
                    label="Attendance QR code. It changes automatically every few seconds."
                    className={qrUsable ? undefined : 'opacity-15 blur-[2px]'}
                  />
                ) : (
                  <div className="aspect-square w-full rounded-[--radius-field] bg-canvas" />
                )}
                {!qrUsable && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm font-semibold text-navy shadow">
                      <RefreshCw aria-hidden="true" className="size-4 animate-spin" />
                      {qrFailing ? 'Reconnecting…' : 'Generating new code…'}
                    </span>
                  </div>
                )}
              </div>

              <div className="w-full max-w-[min(100%,560px)]">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-navy-50">
                  <div
                    className="h-full rounded-full bg-gold transition-[width] duration-200 ease-linear"
                    style={{ width: `${qrUsable ? Math.min(100, (qrRemaining / rotationMs) * 100) : 0}%` }}
                  />
                </div>
                <p className="mt-2 text-center text-xs text-muted">
                  {qrUsable
                    ? `New code in ${Math.ceil(qrRemaining / 1000)}s · codes change every ${session.qrRotationSeconds}s and old codes stop working immediately`
                    : 'Waiting for the server to issue the next code'}
                </p>
              </div>
            </>
          ) : (
            <div className="flex max-w-sm flex-col items-center gap-3 py-10 text-center">
              <SessionStatusBadge status={session.status} />
              <p className="text-lg font-semibold text-ink">{endedMessage}</p>
              <p className="text-sm text-muted">
                Final count: {session.presentCount} {session.presentCount === 1 ? 'student' : 'students'} present.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Module 6 — live monitoring */}
      <AttendanceSummary presentCount={session.presentCount} eligibility={session.eligibility} isOpen={isOpen} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
          <div className="flex items-center gap-2 border-b border-line px-5 py-4">
            <Table2 aria-hidden="true" className="size-5 text-navy" />
            <h2 className="font-semibold text-ink">Attendance</h2>
          </div>
          <SessionRecordsTable sessionId={session.id} refreshKey={tableRefreshKey} />
        </section>

        <section className="h-fit overflow-hidden rounded-[--radius-card] border border-line bg-surface">
          <div className="flex items-center gap-2 border-b border-line px-5 py-4">
            <Activity aria-hidden="true" className="size-5 text-navy" />
            <h2 className="font-semibold text-ink">Recent activity</h2>
          </div>
          <RecentActivity records={session.recentRecords} subjectName={session.subject.name} />
        </section>
      </div>

      <section className="rounded-[--radius-card] border border-line bg-surface px-5 py-4">
        <h2 className="text-sm font-semibold text-ink">Students who have not marked attendance</h2>
        <p className="mt-1 text-sm text-muted">
          {session.eligibility.known
            ? `${Math.max(0, session.eligibility.eligibleCount - session.presentCount)} eligible students have not marked attendance${isOpen ? ' yet' : ''}.`
            : session.eligibility.reason}
        </p>
      </section>

      <ConfirmDialog
        isOpen={confirmClose}
        title="Close this attendance session?"
        description="The QR code will stop working immediately and no further attendance can be marked for this session."
        confirmLabel="Close Session"
        confirmVariant="danger"
        isConfirming={isClosing}
        onConfirm={() => void handleClose()}
        onCancel={() => setConfirmClose(false)}
      />
    </div>
  );
}
