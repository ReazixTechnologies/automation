import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { liveAttendanceApi } from '@/lib/attendanceApi';
import type { SessionRecordsQuery, SessionRecordsResult } from '@/types/attendance';

const PAGE_SIZE = 25;
const REQUEST_TIMEOUT_MS = 10_000;
const RETRY_MS = 5_000;

type SortOption = 'newest' | 'oldest' | 'name-asc' | 'name-desc';

const SORTS: Record<SortOption, Pick<SessionRecordsQuery, 'sortBy' | 'sortDir'>> = {
  newest: { sortBy: 'markedAt', sortDir: 'desc' },
  oldest: { sortBy: 'markedAt', sortDir: 'asc' },
  'name-asc': { sortBy: 'name', sortDir: 'asc' },
  'name-desc': { sortBy: 'name', sortDir: 'desc' },
};

function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function StatusPill({ status }: { status: string }) {
  return (
    <span className="rounded-full bg-success-50 px-2.5 py-1 text-xs font-semibold text-success">
      {status === 'PRESENT' ? 'Present' : status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

interface SessionRecordsTableProps {
  sessionId: string;
  /**
   * Changes whenever the session's live summary says the records changed
   * (present count / newest mark time). The table refetches only then, not
   * on every poll.
   */
  refreshKey: string;
}

/**
 * One session's actual attendance records — search, sort and server-side
 * pagination. A table on wider screens, stacked cards on a phone. There is no
 * status filter: Module 5 only ever records PRESENT, so it would filter nothing.
 */
export function SessionRecordsTable({ sessionId, refreshKey }: SessionRecordsTableProps) {
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortOption>('newest');
  const [page, setPage] = useState(1);
  const [retryKey, setRetryKey] = useState(0);

  const [result, setResult] = useState<SessionRecordsResult | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refreshFailed, setRefreshFailed] = useState(false);
  const hasResultRef = useRef(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchDraft.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [searchDraft]);

  useEffect(() => {
    const controller = new AbortController();
    let retryTimer: number | undefined;
    if (!hasResultRef.current) setStatus('loading');

    liveAttendanceApi
      .sessionRecords(
        sessionId,
        { search: search || undefined, ...SORTS[sort], page, pageSize: PAGE_SIZE },
        { signal: controller.signal, timeoutMs: REQUEST_TIMEOUT_MS },
      )
      .then((data) => {
        if (controller.signal.aborted) return;
        hasResultRef.current = true;
        setResult(data);
        setStatus('ready');
        setRefreshFailed(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        if (hasResultRef.current) {
          // Keep the last good rows on screen and try again shortly.
          setRefreshFailed(true);
          retryTimer = window.setTimeout(() => setRetryKey((key) => key + 1), RETRY_MS);
        } else {
          setStatus('error');
        }
      });

    return () => {
      controller.abort();
      window.clearTimeout(retryTimer);
    };
  }, [sessionId, search, sort, page, refreshKey, retryKey]);

  const records = result?.records ?? [];
  const isFiltered = search.length > 0;

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-end sm:p-5">
        <div className="flex-1">
          <TextField
            label="Search this session"
            placeholder="Student name or PRN…"
            value={searchDraft}
            onChange={(event) => setSearchDraft(event.target.value)}
            icon={<Search aria-hidden="true" className="size-4" />}
          />
        </div>
        <div className="sm:w-52">
          <Select
            label="Sort by"
            value={sort}
            onChange={(event) => {
              setSort(event.target.value as SortOption);
              setPage(1);
            }}
            options={[
              { value: 'newest', label: 'Newest first' },
              { value: 'oldest', label: 'Oldest first' },
              { value: 'name-asc', label: 'Name (A–Z)' },
              { value: 'name-desc', label: 'Name (Z–A)' },
            ]}
          />
        </div>
      </div>

      {refreshFailed && (
        <p role="status" className="border-b border-line bg-warning-50 px-5 py-2 text-xs text-ink">
          Unable to refresh attendance data. Retrying...
        </p>
      )}

      {status === 'loading' && (
        <div aria-label="Loading attendance records" className="flex flex-col gap-2 p-5">
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-10 animate-pulse rounded-[--radius-field] bg-navy-50/70" />
          ))}
        </div>
      )}

      {status === 'error' && (
        <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
          <p className="text-sm font-semibold text-ink">Unable to load attendance records.</p>
          <button
            type="button"
            onClick={() => setRetryKey((key) => key + 1)}
            className="inline-flex items-center gap-2 rounded-[--radius-field] border border-line-strong px-4 py-2 text-sm font-semibold text-navy transition-colors hover:bg-navy-50"
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            Try Again
          </button>
        </div>
      )}

      {status === 'ready' && records.length === 0 && (
        <p className="px-6 py-12 text-center text-sm text-muted">
          {isFiltered ? 'No students match your search.' : 'No students have marked attendance yet.'}
        </p>
      )}

      {status === 'ready' && records.length > 0 && result && (
        <>
          {/* Phone: one readable card per student instead of a squeezed table. */}
          <ul className="divide-y divide-line sm:hidden">
            {records.map((record) => (
              <li key={record.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{record.studentName}</p>
                  <p className="font-mono text-xs text-muted">{record.prn}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-xs tabular-nums text-muted">{formatClock(record.markedAt)}</span>
                  <StatusPill status={record.status} />
                </div>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                  <th className="px-5 py-3 font-semibold">Student</th>
                  <th className="px-5 py-3 font-semibold">PRN</th>
                  <th className="px-5 py-3 font-semibold">Attendance time</th>
                  <th className="px-5 py-3 font-semibold">Method</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id} className="border-b border-line last:border-0">
                    <td className="px-5 py-3 font-semibold text-ink">{record.studentName}</td>
                    <td className="px-5 py-3 font-mono text-xs text-ink">{record.prn}</td>
                    <td className="px-5 py-3 tabular-nums text-ink">{formatClock(record.markedAt)}</td>
                    <td className="px-5 py-3 text-ink">{record.method ?? '—'}</td>
                    <td className="px-5 py-3">
                      <StatusPill status={record.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={result.pagination.page}
            pageSize={result.pagination.pageSize}
            total={result.pagination.total}
            totalPages={result.pagination.totalPages}
            onPageChange={setPage}
            itemLabel="records"
          />
        </>
      )}
    </div>
  );
}
