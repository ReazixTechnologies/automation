import { CalendarCheck } from 'lucide-react';
import { ClassCard } from '@/components/timetable/ClassCard';
import { classesForDay, todayAsDayOfWeek } from '@/lib/timetableSchedule';
import { DAY_LABELS, type TimetableEntry } from '@/types/timetable';

/** Spec §26 — "Today's Classes". Only ever renders real database rows; never seeds anything to fill the space. */
export function TodayClasses({ entries }: { entries: TimetableEntry[] }) {
  const today = todayAsDayOfWeek();
  const todaysClasses = classesForDay(entries, today);

  return (
    <div>
      <div className="flex items-center gap-2">
        <CalendarCheck aria-hidden="true" className="size-4 text-navy" />
        <h2 className="text-sm font-bold uppercase tracking-wide text-navy">Today · {DAY_LABELS[today]}</h2>
      </div>

      {todaysClasses.length === 0 ? (
        <p className="mt-3 rounded-[--radius-field] border border-dashed border-line-strong bg-canvas px-4 py-6 text-center text-sm text-muted">
          No classes scheduled today.
        </p>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {todaysClasses.map((entry) => (
            <ClassCard key={entry.id} entry={entry} />
          ))}
        </div>
      )}
    </div>
  );
}
