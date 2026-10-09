import { cn } from '@/lib/cn';
import type { LiveConnection } from '@/hooks/useLivePoll';

const STYLES: Partial<Record<LiveConnection, { label: string; dot: string; className: string }>> = {
  connecting: { label: 'Connecting', dot: 'bg-muted', className: 'bg-canvas text-muted' },
  live: { label: 'LIVE', dot: 'bg-success', className: 'bg-success-50 text-success' },
  reconnecting: { label: 'RECONNECTING', dot: 'bg-warning', className: 'bg-warning-50 text-ink' },
  error: { label: 'CONNECTION ERROR', dot: 'bg-danger', className: 'bg-danger-50 text-danger' },
  paused: { label: 'Paused', dot: 'bg-muted', className: 'bg-canvas text-muted' },
};

/** Says whether the numbers on screen are current — never "LIVE" after a failed refresh. */
export function LiveConnectionBadge({ connection, className }: { connection: LiveConnection; className?: string }) {
  const style = STYLES[connection];
  if (!style) return null;
  return (
    <span
      role="status"
      title={connection === 'paused' ? 'Updates resume when this tab is visible again.' : undefined}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide',
        style.className,
        className,
      )}
    >
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', style.dot)} />
      {style.label}
    </span>
  );
}
