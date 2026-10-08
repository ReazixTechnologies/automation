import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** Plural noun for the "Showing X–Y of Z ___" label. Defaults to "students" for Module 2 call sites. */
  itemLabel?: string;
}

/** Compresses a long page range to first/last plus a window around the current page. */
function buildPageList(page: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);

  const pages = new Set<number>([1, totalPages, page, page - 1, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);

  const result: (number | 'ellipsis')[] = [];
  sorted.forEach((p, index) => {
    if (index > 0 && p - sorted[index - 1] > 1) result.push('ellipsis');
    result.push(p);
  });
  return result;
}

export function Pagination({ page, pageSize, total, totalPages, onPageChange, itemLabel = 'students' }: PaginationProps) {
  if (total === 0) return null;

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const pages = buildPageList(page, totalPages);

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3.5 sm:flex-row sm:px-6">
      <p className="text-sm text-muted">
        Showing <span className="font-semibold text-ink">{from}–{to}</span> of{' '}
        <span className="font-semibold text-ink">{total}</span> {itemLabel}
      </p>

      <nav aria-label="Pagination" className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
          className="flex size-9 items-center justify-center rounded-[--radius-field] border border-line-strong text-muted transition-colors hover:bg-navy-50 hover:text-navy disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
        </button>

        {pages.map((entry, index) =>
          entry === 'ellipsis' ? (
            <span key={`ellipsis-${index}`} className="px-1.5 text-sm text-muted">
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              onClick={() => onPageChange(entry)}
              aria-current={entry === page ? 'page' : undefined}
              className={cn(
                'flex size-9 items-center justify-center rounded-[--radius-field] text-sm font-semibold transition-colors',
                entry === page
                  ? 'bg-navy text-white'
                  : 'border border-line-strong text-ink hover:bg-navy-50',
              )}
            >
              {entry}
            </button>
          ),
        )}

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
          className="flex size-9 items-center justify-center rounded-[--radius-field] border border-line-strong text-muted transition-colors hover:bg-navy-50 hover:text-navy disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>
      </nav>
    </div>
  );
}
