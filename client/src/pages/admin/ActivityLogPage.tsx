import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, RefreshCw, Search } from 'lucide-react';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { auditLogApi } from '@/lib/adminApi';
import type { AuditLogEntry, AuditLogListQuery, AuditLogListResult } from '@/types/admin';

const DEFAULT_QUERY: AuditLogListQuery = { page: 1, pageSize: 20 };
const SEARCH_DEBOUNCE_MS = 350;

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function actionLabel(action: string): string {
  return action
    .split('_')
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(' ');
}

export default function ActivityLogPage() {
  const [actions, setActions] = useState<string[]>([]);
  const [query, setQuery] = useState<AuditLogListQuery>(DEFAULT_QUERY);
  const [searchDraft, setSearchDraft] = useState('');
  const [result, setResult] = useState<AuditLogListResult | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const requestIdRef = useRef(0);

  const patchQuery = (patch: Partial<AuditLogListQuery>) => setQuery((current) => ({ ...current, ...patch }));

  const fetchList = useCallback((activeQuery: AuditLogListQuery) => {
    const requestId = ++requestIdRef.current;
    setStatus('loading');
    auditLogApi
      .list(activeQuery)
      .then((data) => {
        if (requestId !== requestIdRef.current) return;
        setResult(data);
        setStatus('ready');
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setStatus('error');
      });
  }, []);

  useEffect(() => {
    auditLogApi.getActions().then((data) => setActions(data.actions)).catch(() => setActions([]));
  }, []);

  useEffect(() => {
    fetchList(query);
  }, [query, fetchList]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (searchDraft !== (query.search ?? '')) patchQuery({ search: searchDraft, page: 1 });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  const renderLog = (log: AuditLogEntry) => (
    <div key={log.id} className="flex items-start gap-3 border-b border-line px-4 py-3.5 last:border-0 sm:px-5">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-navy-50 text-navy">
        <Activity aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-ink">{log.description}</p>
        <p className="mt-0.5 text-xs text-muted">
          {log.userName} · {actionLabel(log.action)} · {formatTimestamp(log.createdAt)}
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Activity Logs</h1>
        <p className="mt-1 text-sm text-muted">Every create, update and status change recorded across the admin panel.</p>
      </div>

      <div className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex flex-1 items-center gap-2 rounded-[--radius-field] border border-line-strong bg-surface px-3 transition-colors focus-within:border-navy">
            <Search aria-hidden="true" className="size-4 shrink-0 text-muted" />
            <input
              type="search"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Search activity…"
              aria-label="Search activity logs"
              className="min-h-11 w-full bg-transparent py-2 text-sm text-ink outline-none placeholder:text-muted/70"
            />
          </div>
          <div className="sm:w-56">
            <Select
              label="Action"
              hideLabel
              value={query.action ?? ''}
              onChange={(e) => patchQuery({ action: e.target.value || undefined, page: 1 })}
              options={actions.map((action) => ({ value: action, label: actionLabel(action) }))}
              placeholder="All actions"
            />
          </div>
        </div>

        {status === 'loading' && (
          <div className="flex items-center justify-center px-6 py-16 text-sm text-muted">Loading activity…</div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <p className="font-semibold text-ink">Unable to load activity logs.</p>
            <button
              type="button"
              onClick={() => fetchList(query)}
              className="inline-flex items-center gap-2 rounded-[--radius-field] border border-line-strong px-4 py-2 text-sm font-semibold text-navy transition-colors hover:bg-navy-50"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Try Again
            </button>
          </div>
        )}

        {status === 'ready' && result && result.logs.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-navy-50">
              <Activity aria-hidden="true" className="size-6 text-navy" />
            </span>
            <p className="font-semibold text-ink">No activity has been recorded yet.</p>
          </div>
        )}

        {status === 'ready' && result && result.logs.length > 0 && (
          <>
            <div className="flex flex-col">{result.logs.map(renderLog)}</div>
            <Pagination
              page={result.pagination.page}
              pageSize={result.pagination.pageSize}
              total={result.pagination.total}
              totalPages={result.pagination.totalPages}
              onPageChange={(page) => patchQuery({ page })}
              itemLabel="log entries"
            />
          </>
        )}
      </div>
    </div>
  );
}
