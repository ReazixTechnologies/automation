import { Ban, CircleCheck } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { RecordStatus } from '@/types/academic';

/** Shared by every Module 3 table (Department/Course/Subject/Division/Faculty/Assignment). */
export function RecordStatusBadge({ status }: { status: RecordStatus }) {
  const isActive = status === 'ACTIVE';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
        isActive ? 'border-success/25 bg-success-50 text-success' : 'border-line-strong bg-canvas text-muted',
      )}
    >
      {isActive ? (
        <CircleCheck aria-hidden="true" className="size-3.5" />
      ) : (
        <Ban aria-hidden="true" className="size-3.5" />
      )}
      {isActive ? 'Active' : 'Inactive'}
    </span>
  );
}
