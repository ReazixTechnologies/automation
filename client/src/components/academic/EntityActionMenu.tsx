import { useEffect, useRef, useState } from 'react';
import { Ban, Eye, MoreVertical, Pencil, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { RecordStatus } from '@/types/academic';

interface EntityActionMenuProps {
  status: RecordStatus;
  onView?: () => void;
  onEdit: () => void;
  onToggleStatus: () => void;
  deactivateLabel?: string;
  reactivateLabel?: string;
}

/** A three-dot menu shared by every Module 3 table — see `StudentActionMenu` (Module 2) for the original pattern. */
export function EntityActionMenu({
  status,
  onView,
  onEdit,
  onToggleStatus,
  deactivateLabel = 'Deactivate',
  reactivateLabel = 'Reactivate',
}: EntityActionMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const onClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  const run = (action: () => void) => () => {
    setIsOpen(false);
    action();
  };

  return (
    <div ref={containerRef} className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="Actions"
        className="flex size-9 items-center justify-center rounded-[--radius-field] text-muted transition-colors hover:bg-navy-50 hover:text-navy"
      >
        <MoreVertical aria-hidden="true" className="size-4" />
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-[--radius-field] border border-line bg-surface py-1 shadow-[0_8px_24px_rgba(11,42,74,0.14)]"
        >
          {onView && (
            <button
              type="button"
              role="menuitem"
              onClick={run(onView)}
              className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-ink hover:bg-navy-50"
            >
              <Eye aria-hidden="true" className="size-4 text-muted" />
              View
            </button>
          )}

          <button
            type="button"
            role="menuitem"
            onClick={run(onEdit)}
            className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm text-ink hover:bg-navy-50"
          >
            <Pencil aria-hidden="true" className="size-4 text-muted" />
            Edit
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={run(onToggleStatus)}
            className={cn(
              'flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-sm hover:bg-navy-50',
              status === 'ACTIVE' ? 'text-danger' : 'text-success',
            )}
          >
            {status === 'ACTIVE' ? (
              <Ban aria-hidden="true" className="size-4" />
            ) : (
              <RotateCcw aria-hidden="true" className="size-4" />
            )}
            {status === 'ACTIVE' ? deactivateLabel : reactivateLabel}
          </button>
        </div>
      )}
    </div>
  );
}
