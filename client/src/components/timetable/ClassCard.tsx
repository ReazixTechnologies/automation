import { Clock, DoorOpen, User } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { TimetableEntry } from '@/types/timetable';

interface ClassCardProps {
  entry: TimetableEntry;
  /** Shows division/course context — useful on admin/teacher views, redundant on a student's own timetable. */
  showContext?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * The one card component every timetable view (admin grid/list, teacher,
 * student, "today") renders — see spec §28. Always says "Not assigned" for a
 * missing faculty/room rather than omitting the row or inventing one.
 */
export function ClassCard({ entry, showContext = false, onClick, className }: ClassCardProps) {
  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'flex w-full flex-col gap-1.5 rounded-[--radius-field] border border-line bg-surface p-3 text-left shadow-[0_1px_2px_rgba(11,42,74,0.04)]',
        onClick && 'transition-colors hover:border-navy-100 hover:bg-navy-50/40',
        entry.status === 'INACTIVE' && 'opacity-60',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{entry.subject.name}</p>
          <p className="font-mono text-[11px] text-muted">{entry.subject.code}</p>
        </div>
        {entry.status === 'INACTIVE' && (
          <span className="shrink-0 rounded-full border border-line-strong bg-canvas px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
            Inactive
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 text-xs text-muted">
        <Clock aria-hidden="true" className="size-3.5 shrink-0" />
        {entry.startTime} – {entry.endTime}
      </div>

      <div className="flex items-center gap-1.5 text-xs text-muted">
        <User aria-hidden="true" className="size-3.5 shrink-0" />
        {entry.teacher ? entry.teacher.name : <span className="italic text-muted/80">Not assigned</span>}
      </div>

      <div className="flex items-center gap-1.5 text-xs text-muted">
        <DoorOpen aria-hidden="true" className="size-3.5 shrink-0" />
        {entry.classroom ? entry.classroom : <span className="italic text-muted/80">Not assigned</span>}
      </div>

      {showContext && (
        <p className="mt-0.5 truncate text-[11px] text-muted/80">
          {entry.course.name} · {entry.division ? `Division ${entry.division.name}` : 'All divisions'}
        </p>
      )}
    </Wrapper>
  );
}
