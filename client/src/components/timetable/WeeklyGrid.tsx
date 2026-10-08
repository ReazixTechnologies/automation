import { useState } from 'react';
import { ClassCard } from '@/components/timetable/ClassCard';
import { cn } from '@/lib/cn';
import { DAY_SHORT_LABELS, DAY_LABELS, GRID_DAYS, type TimetableEntry } from '@/types/timetable';

interface WeeklyGridProps {
  entries: TimetableEntry[];
  onSelect?: (entry: TimetableEntry) => void;
  showContext?: boolean;
}

/**
 * Desktop: a six-column Monday-Saturday grid (spec §5/§6). Mobile: a day
 * selector above a vertical list for that day — never a squeezed 6-column
 * grid on a phone (spec §31).
 */
export function WeeklyGrid({ entries, onSelect, showContext }: WeeklyGridProps) {
  const [mobileDay, setMobileDay] = useState(GRID_DAYS[0]);

  const byDay = (day: (typeof GRID_DAYS)[number]) =>
    entries.filter((entry) => entry.dayOfWeek === day).sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <div>
      {/* Desktop / tablet grid */}
      <div className="hidden gap-3 sm:grid sm:grid-cols-6">
        {GRID_DAYS.map((day) => {
          const dayEntries = byDay(day);
          return (
            <div key={day} className="flex min-w-0 flex-col gap-2">
              <p className="rounded-[--radius-field] bg-canvas px-2 py-1.5 text-center text-xs font-bold uppercase tracking-wide text-navy">
                {DAY_LABELS[day]}
              </p>
              {dayEntries.length === 0 ? (
                <p className="rounded-[--radius-field] border border-dashed border-line-strong px-2 py-4 text-center text-[11px] text-muted">
                  No classes
                </p>
              ) : (
                dayEntries.map((entry) => (
                  <ClassCard
                    key={entry.id}
                    entry={entry}
                    showContext={showContext}
                    onClick={onSelect ? () => onSelect(entry) : undefined}
                  />
                ))
              )}
            </div>
          );
        })}
      </div>

      {/* Mobile day selector */}
      <div className="sm:hidden">
        <div role="tablist" aria-label="Day of week" className="flex gap-1.5 overflow-x-auto pb-1">
          {GRID_DAYS.map((day) => (
            <button
              key={day}
              type="button"
              role="tab"
              aria-selected={mobileDay === day}
              onClick={() => setMobileDay(day)}
              className={cn(
                'shrink-0 rounded-[--radius-field] border px-3.5 py-2 text-xs font-semibold transition-colors',
                mobileDay === day ? 'border-navy bg-navy text-white' : 'border-line-strong bg-surface text-ink hover:bg-navy-50',
              )}
            >
              {DAY_SHORT_LABELS[day]}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-col gap-2">
          {byDay(mobileDay).length === 0 ? (
            <p className="rounded-[--radius-field] border border-dashed border-line-strong px-3 py-6 text-center text-sm text-muted">
              No classes scheduled.
            </p>
          ) : (
            byDay(mobileDay).map((entry) => (
              <ClassCard
                key={entry.id}
                entry={entry}
                showContext={showContext}
                onClick={onSelect ? () => onSelect(entry) : undefined}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
