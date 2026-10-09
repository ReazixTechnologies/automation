import type { LiveSession } from '@/types/attendance';

function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/** The newest successful marks for one session, newest first — straight from the server. */
export function RecentActivity({ records, subjectName }: { records: LiveSession['recentRecords']; subjectName: string }) {
  if (records.length === 0) {
    return <p className="px-5 py-8 text-center text-sm text-muted">No students have marked attendance yet.</p>;
  }
  return (
    <ol className="divide-y divide-line" aria-live="polite">
      {records.map((record) => (
        <li key={record.id} className="flex items-start justify-between gap-3 px-5 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{record.studentName}</p>
            <p className="truncate text-xs text-muted">
              <span className="font-mono">{record.prn}</span> · {subjectName}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="text-xs tabular-nums text-muted">{formatClock(record.markedAt)}</span>
            <span className="rounded-full bg-success-50 px-2 py-0.5 text-[11px] font-semibold text-success">
              {record.status === 'PRESENT' ? 'Present' : record.status}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}
