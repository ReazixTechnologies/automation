import { ArrowRight, Clock, DoorOpen, User } from 'lucide-react';
import { findNextClass, todayAsDayOfWeek } from '@/lib/timetableSchedule';
import { DAY_LABELS, type TimetableEntry } from '@/types/timetable';

/** Spec §27 — "Next Class". Renders nothing invented when there truly is none. */
export function NextClassCard({ entries }: { entries: TimetableEntry[] }) {
  const next = findNextClass(entries);

  if (!next) {
    return (
      <div className="rounded-[--radius-card] border border-dashed border-line-strong bg-canvas p-5 text-center">
        <p className="text-sm font-semibold text-ink">No upcoming class.</p>
      </div>
    );
  }

  const isToday = next.dayOfWeek === todayAsDayOfWeek();

  return (
    <div className="rounded-[--radius-card] border border-gold-200 bg-gold-50 p-5">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-gold-600">
        <ArrowRight aria-hidden="true" className="size-3.5" />
        Next Class {isToday ? '· Today' : `· ${DAY_LABELS[next.dayOfWeek]}`}
      </div>

      <p className="mt-2 text-lg font-bold text-navy">{next.subject.name}</p>
      <p className="font-mono text-xs text-muted">{next.subject.code}</p>

      <div className="mt-3 flex flex-col gap-1.5 text-sm text-ink">
        <span className="flex items-center gap-2">
          <Clock aria-hidden="true" className="size-4 text-muted" />
          {next.startTime} – {next.endTime}
        </span>
        <span className="flex items-center gap-2">
          <User aria-hidden="true" className="size-4 text-muted" />
          {next.teacher ? next.teacher.name : <span className="italic text-muted">Not assigned</span>}
        </span>
        <span className="flex items-center gap-2">
          <DoorOpen aria-hidden="true" className="size-4 text-muted" />
          {next.classroom ?? <span className="italic text-muted">Not assigned</span>}
        </span>
      </div>
    </div>
  );
}
