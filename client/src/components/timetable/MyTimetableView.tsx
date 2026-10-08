import { useCallback, useEffect, useState } from 'react';
import { CalendarOff, RefreshCw } from 'lucide-react';
import { NextClassCard } from '@/components/timetable/NextClassCard';
import { TodayClasses } from '@/components/timetable/TodayClasses';
import { WeeklyGrid } from '@/components/timetable/WeeklyGrid';
import { timetableApi } from '@/lib/timetableApi';
import type { TimetableListResult } from '@/types/timetable';

interface MyTimetableViewProps {
  notAvailableMessage: string;
  /** Teacher (spec §24) collapses "resolved but zero entries" into the same message as "couldn't resolve who you are"; Student (spec §25) only shows it for the latter. */
  collapseWhenEmpty?: boolean;
}

/** Shared by /teacher/timetable and /student/timetable — the API scopes results by caller role automatically. */
export function MyTimetableView({ notAvailableMessage, collapseWhenEmpty = false }: MyTimetableViewProps) {
  const [result, setResult] = useState<TimetableListResult | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const load = useCallback(() => {
    setStatus('loading');
    timetableApi
      .list({})
      .then((data) => {
        setResult(data);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center rounded-[--radius-card] border border-line bg-surface py-24 text-sm text-muted">
        Loading your timetable…
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface py-16 text-center">
        <p className="font-semibold text-ink">Unable to load your timetable.</p>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-2 rounded-[--radius-field] border border-line-strong px-4 py-2 text-sm font-semibold text-navy transition-colors hover:bg-navy-50"
        >
          <RefreshCw aria-hidden="true" className="size-4" />
          Try Again
        </button>
      </div>
    );
  }

  const entries = result?.timetable ?? [];
  const notAvailable = result?.matched === false || (collapseWhenEmpty && entries.length === 0);

  if (notAvailable) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-dashed border-line-strong bg-canvas px-6 py-16 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-navy-50">
          <CalendarOff aria-hidden="true" className="size-6 text-navy" />
        </span>
        <p className="max-w-sm text-sm font-semibold text-ink">{notAvailableMessage}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <NextClassCard entries={entries} />
      <TodayClasses entries={entries} />

      <div>
        <h2 className="text-sm font-bold uppercase tracking-wide text-navy">This Week</h2>
        <div className="mt-3 rounded-[--radius-card] border border-line bg-surface p-4 sm:p-5">
          <WeeklyGrid entries={entries} />
        </div>
      </div>
    </div>
  );
}
