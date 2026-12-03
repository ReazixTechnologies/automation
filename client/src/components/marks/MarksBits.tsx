import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function PublishBadge({ published }: { published: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex rounded-full px-2.5 py-1 text-xs font-semibold',
        published ? 'bg-success-50 text-success' : 'bg-canvas text-muted',
      )}
    >
      {published ? 'Published' : 'Draft'}
    </span>
  );
}

export function StatTile({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-[--radius-card] border border-line bg-surface p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-navy">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}
