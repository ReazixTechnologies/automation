import { Info } from 'lucide-react';
import type { EligiblePopulation } from '@/types/attendance';

interface AttendanceSummaryProps {
  presentCount: number;
  eligibility: EligiblePopulation;
  /** While a session is still open, nobody is "absent" yet — only "not yet marked". */
  isOpen: boolean;
}

/**
 * Present count always; eligible total, not-yet-marked and percentage only
 * when the server reports a reliable roster — never divided by a guess.
 */
export function AttendanceSummary({ presentCount, eligibility, isOpen }: AttendanceSummaryProps) {
  const known = eligibility.known;
  const notMarked = known ? Math.max(0, eligibility.eligibleCount - presentCount) : null;
  const percentage =
    known && eligibility.eligibleCount > 0 ? Math.round((presentCount / eligibility.eligibleCount) * 1000) / 10 : null;

  const tiles = [
    { label: 'Present', value: String(presentCount), tone: 'text-success' },
    { label: 'Eligible students', value: known ? String(eligibility.eligibleCount) : 'Not available', tone: 'text-ink' },
    { label: isOpen ? 'Not yet marked' : 'Not marked', value: notMarked === null ? 'Not available' : String(notMarked), tone: 'text-ink' },
    { label: 'Attendance', value: percentage === null ? 'Not available' : `${percentage}%`, tone: 'text-ink' },
  ];

  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-[--radius-field] border border-line bg-surface p-4">
            <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{tile.label}</dt>
            <dd
              className={
                tile.value === 'Not available'
                  ? 'mt-1.5 text-sm font-medium text-muted'
                  : `mt-1 text-2xl font-bold tabular-nums ${tile.tone}`
              }
            >
              {tile.value}
            </dd>
          </div>
        ))}
      </dl>
      {!known && (
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          The present count is exact. The class total and percentage are shown only once students are linked to this
          class’s division — they are never estimated.
        </p>
      )}
    </div>
  );
}
