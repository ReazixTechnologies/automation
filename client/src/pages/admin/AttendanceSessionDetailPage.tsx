import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Activity, ArrowLeft, RefreshCw, ShieldAlert, Table2, WifiOff } from 'lucide-react';
import { AttendanceSummary } from '@/components/attendance/AttendanceSummary';
import { LiveConnectionBadge } from '@/components/attendance/LiveConnectionBadge';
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
import type { LiveSession } from '@/types/attendance';

const POLL_MS = 5000;
const REQUEST_TIMEOUT_MS = 8000;

function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatDate(iso: string): string {
  // Session dates are the institute's calendar date stored at UTC midnight.
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, '0')}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="shrink-0 text-sm text-muted">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium text-ink">{children}</dd>
    </div>
  );
}

const missing = (text: string) => <span className="italic text-muted">{text}</span>;

/**
 * Admin — one attendance session, current or historical. Reads the same
 * endpoints the teacher's monitor uses (admins are authorized for any
 * session); the QR code itself is never requested or shown here.
 */
export default function AttendanceSessionDetailPage() {
  const { id = '' } = useParams();
  const { showToast } = useToast();
  const [session, setSession] = useState<LiveSession | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const clockOffsetRef = useRef(0);

  const isOpen = session?.status === 'OPEN';

  const { connection, failure, refreshNow } = useLivePoll({
    fetcher: useCallback(
      (signal: AbortSignal) => liveAttendanceApi.getSession(id, { signal, timeoutMs: REQUEST_TIMEOUT_MS }),
      [id],
    ),
    onData: ({ session: fresh }) => {
      clockOffsetRef.current = Date.parse(fresh.serverNow) - Date.now();
      setSession(fresh);
    },
    intervalMs: POLL_MS,
    enabled: session === null || isOpen,
  });

  useEffect(() => {
    if (!isOpen) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [isOpen]);

  const handleClose = async () => {
    setIsClosing(true);
    try {
      const { session: closed, message } = await liveAttendanceApi.closeSession(id);
      setSession(closed);
      setConfirmClose(false);
      showToast(message, 'success');
      refreshNow();
    } catch (error) {
      showToast(error instanceof ApiRequestError ? error.message : 'Unable to close the session.', 'error');
    } finally {
      setIsClosing(false);
    }
  };

  const backLink = (
    <Link
      to="/admin/attendance/sessions"
      className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-navy hover:underline"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      All sessions
    </Link>
  );

  if (failure) {
    return (
      <div className="flex flex-col gap-4">
        {backLink}
        <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface px-6 py-16 text-center">
          <ShieldAlert aria-hidden="true" className="size-8 text-crimson" />
          <p className="font-semibold text-ink">
            {failure === 'forbidden'
              ? 'This session does not exist, or you do not have permission to view this session.'
              : 'Your sign-in has expired. Please sign in again.'}
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex flex-col gap-4">
        {backLink}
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
              Loading session…
            </>
          )}
        </div>
      </div>
    );
  }

  const remaining = session.expiresAt ? Date.parse(session.expiresAt) - (now + clockOffsetRef.current) : 0;
  const tableRefreshKey = `${session.presentCount}|${session.lastMarkedAt ?? ''}|${session.status}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        {backLink}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-navy">{session.subject.name}</h1>
          <SessionStatusBadge status={session.status} />
          {isOpen && <LiveConnectionBadge connection={connection} />}
        </div>
        <p className="font-mono text-sm text-muted">{session.subject.code}</p>
      </div>

      {isOpen && (connection === 'reconnecting' || connection === 'error') && (
        <Alert tone={connection === 'error' ? 'error' : 'warning'}>Unable to refresh attendance data. Retrying...</Alert>
      )}
      {!isOpen && (
        <Alert tone={session.status === 'EXPIRED' ? 'warning' : 'info'}>
          {session.status === 'EXPIRED' ? 'This attendance session has expired.' : 'This attendance session is closed.'}{' '}
          Final recorded count: {session.presentCount}.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-[--radius-card] border border-line bg-surface p-5 sm:p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Session</h2>
          <dl className="mt-2 divide-y divide-line">
            <Row label="Status">
              <SessionStatusBadge status={session.status} />
            </Row>
            {isOpen && <Row label="Time remaining">{formatCountdown(remaining)}</Row>}
            <Row label="Teacher">{session.teacher?.name ?? missing('Not assigned')}</Row>
            <Row label="Date">{formatDate(session.date)}</Row>
            <Row label="Class time">
              {session.classStartTime}–{session.classEndTime}
            </Row>
            <Row label="Started">{formatClock(session.startedAt)}</Row>
            <Row label="Expires">{session.expiresAt ? formatClock(session.expiresAt) : missing('Not available')}</Row>
            {session.closedAt && <Row label="Closed">{formatClock(session.closedAt)}</Row>}
            <Row label="Last attendance">
              {session.lastMarkedAt ? formatClock(session.lastMarkedAt) : missing('None yet')}
            </Row>
          </dl>
        </section>

        <section className="rounded-[--radius-card] border border-line bg-surface p-5 sm:p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Academic context</h2>
          <dl className="mt-2 divide-y divide-line">
            <Row label="Course">{session.course?.name ?? missing('Not available')}</Row>
            <Row label="Academic year">{session.academicSession?.label ?? missing('Not available')}</Row>
            <Row label="Semester">{session.semester ?? missing('Not available')}</Row>
            <Row label="Division">{session.division?.name ?? missing('Not assigned')}</Row>
            <Row label="Classroom">{session.classroom ?? missing('Not assigned')}</Row>
          </dl>
          {isOpen && (
            <Button
              variant="secondary"
              onClick={() => setConfirmClose(true)}
              fullWidth
              className="mt-4 border-crimson/40 text-crimson hover:bg-crimson-50"
            >
              Close Session
            </Button>
          )}
        </section>
      </div>

      <AttendanceSummary presentCount={session.presentCount} eligibility={session.eligibility} isOpen={isOpen} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
          <div className="flex items-center gap-2 border-b border-line px-5 py-4">
            <Table2 aria-hidden="true" className="size-5 text-navy" />
            <h2 className="font-semibold text-ink">Attendance records</h2>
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

      <ConfirmDialog
        isOpen={confirmClose}
        title="Close this attendance session?"
        description="The QR code will stop working immediately and no further attendance can be marked."
        confirmLabel="Close Session"
        confirmVariant="danger"
        isConfirming={isClosing}
        onConfirm={() => void handleClose()}
        onCancel={() => setConfirmClose(false)}
      />
    </div>
  );
}
