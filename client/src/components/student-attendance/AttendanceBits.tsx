import { Link } from 'react-router-dom';
import { RefreshCw, ShieldAlert, UserX, WifiOff } from 'lucide-react';
import { ApiRequestError } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { AttendanceStanding, RecordStatusValue } from '@/types/attendance';

/**
 * Module 7 — small, shared pieces of the student attendance screens. Colours
 * come from the existing semantic tokens; "Not available" is always rendered
 * as muted text, never as a zero.
 */

const STANDING: Record<AttendanceStanding, { label: string; className: string; bar: string }> = {
  GOOD: { label: 'Good Standing', className: 'bg-success-50 text-success', bar: 'bg-success' },
  ATTENTION: { label: 'Needs Attention', className: 'bg-warning-50 text-ink', bar: 'bg-warning' },
  LOW: { label: 'Low Attendance', className: 'bg-crimson-50 text-crimson', bar: 'bg-crimson' },
};

export function StandingBadge({ standing, className }: { standing: AttendanceStanding | null; className?: string }) {
  if (!standing) {
    return (
      <span className={cn('inline-flex rounded-full bg-canvas px-2.5 py-1 text-xs font-semibold text-muted', className)}>
        Not enough data
      </span>
    );
  }
  const style = STANDING[standing];
  return (
    <span className={cn('inline-flex rounded-full px-2.5 py-1 text-xs font-semibold', style.className, className)}>
      {style.label}
    </span>
  );
}

/** A progress bar only when there is a real percentage; otherwise an empty track with no implied value. */
export function AttendanceProgress({ percentage, standing }: { percentage: number | null; standing: AttendanceStanding | null }) {
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-navy-50"
      role={percentage === null ? undefined : 'progressbar'}
      aria-valuenow={percentage ?? undefined}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      {percentage !== null && (
        <div
          className={cn('h-full rounded-full', standing ? STANDING[standing].bar : 'bg-navy')}
          style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
        />
      )}
    </div>
  );
}

const STATUS_PILL: Record<RecordStatusValue, string> = {
  PRESENT: 'bg-success-50 text-success',
  LATE: 'bg-warning-50 text-ink',
  EXCUSED: 'bg-navy-50 text-navy',
  ABSENT: 'bg-crimson-50 text-crimson',
};

export function RecordStatusPill({ status, inProgress = false }: { status: RecordStatusValue; inProgress?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', STATUS_PILL[status] ?? 'bg-canvas text-muted')}>
        {status.charAt(0) + status.slice(1).toLowerCase()}
      </span>
      {inProgress && <span className="text-[11px] font-medium text-muted">class in progress</span>}
    </span>
  );
}

/** One place that turns any failed request into an honest, non-technical message. */
export function LoadErrorPanel({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const apiError = error instanceof ApiRequestError ? error : null;

  if (apiError?.status === 401) {
    return (
      <Panel icon={<ShieldAlert aria-hidden="true" className="size-7 text-crimson" />} title="Your sign-in has expired.">
        <Link to="/login" className="text-sm font-semibold text-navy hover:underline">
          Sign in again
        </Link>
      </Panel>
    );
  }
  if (apiError?.status === 403) {
    return (
      <Panel
        icon={<ShieldAlert aria-hidden="true" className="size-7 text-crimson" />}
        title="You do not have permission to view this page."
      />
    );
  }
  if (apiError?.status === 422) {
    return (
      <Panel icon={<UserX aria-hidden="true" className="size-7 text-warning" />} title={apiError.message}>
        <p className="max-w-md text-sm text-muted">
          Your sign-in works, but it isn’t linked to a student record yet, so there is no attendance to show.
        </p>
      </Panel>
    );
  }
  return (
    <Panel
      icon={<WifiOff aria-hidden="true" className="size-7 text-warning" />}
      title={apiError?.isNetworkError ? 'Unable to reach the server.' : 'Unable to load your attendance.'}
    >
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 rounded-[--radius-field] border border-line-strong px-4 py-2 text-sm font-semibold text-navy transition-colors hover:bg-navy-50"
      >
        <RefreshCw aria-hidden="true" className="size-4" />
        Try Again
      </button>
    </Panel>
  );
}

function Panel({ icon, title, children }: { icon: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface px-6 py-14 text-center"
    >
      {icon}
      <p className="font-semibold text-ink">{title}</p>
      {children}
    </div>
  );
}

export function SkeletonBlock({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-[--radius-card] bg-navy-50/70', className)} />;
}
