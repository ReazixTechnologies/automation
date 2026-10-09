import { cn } from '@/lib/cn';
import type { AttendanceSessionStatus } from '@/types/admin';

const STYLES: Record<AttendanceSessionStatus, { label: string; className: string }> = {
  OPEN: { label: 'Active', className: 'bg-success-50 text-success' },
  EXPIRED: { label: 'Expired', className: 'bg-warning-50 text-ink' },
  CLOSED: { label: 'Closed', className: 'bg-navy-50 text-navy' },
};

/** One status pill for attendance sessions — shared by the teacher live screen and the admin pages. */
export function SessionStatusBadge({ status, className }: { status: AttendanceSessionStatus; className?: string }) {
  const style = STYLES[status];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
        style.className,
        className,
      )}
    >
      {status === 'OPEN' && <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />}
      {style.label}
    </span>
  );
}
