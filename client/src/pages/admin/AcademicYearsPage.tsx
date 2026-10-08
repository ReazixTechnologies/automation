import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarRange, CircleCheck, Plus, RefreshCw } from 'lucide-react';
import { AcademicYearForm } from '@/components/academic/AcademicYearForm';
import { EntityActionMenu } from '@/components/academic/EntityActionMenu';
import { RecordStatusBadge } from '@/components/academic/RecordStatusBadge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/hooks/useToast';
import { academicSessionApi } from '@/lib/academicApi';
import type { AcademicSession, AcademicSessionListQuery, AcademicSessionListResult } from '@/types/academic';

const DEFAULT_QUERY: AcademicSessionListQuery = { page: 1, pageSize: 10 };

type DrawerState = { mode: 'add' } | { mode: 'edit'; academicSession: AcademicSession } | null;

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function AcademicYearsPage() {
  const { showToast } = useToast();

  const [query, setQuery] = useState<AcademicSessionListQuery>(DEFAULT_QUERY);
  const [result, setResult] = useState<AcademicSessionListResult | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [statusTarget, setStatusTarget] = useState<AcademicSession | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [activatingId, setActivatingId] = useState<string | null>(null);

  const requestIdRef = useRef(0);

  const patchQuery = (patch: Partial<AcademicSessionListQuery>) => setQuery((current) => ({ ...current, ...patch }));

  const fetchList = useCallback((activeQuery: AcademicSessionListQuery) => {
    const requestId = ++requestIdRef.current;
    setStatus('loading');
    academicSessionApi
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
    fetchList(query);
  }, [query, fetchList]);

  const closeDrawer = () => setDrawer(null);

  const handleSaved = (message: string) => {
    closeDrawer();
    showToast(message, 'success');
    fetchList(query);
  };

  const confirmStatusChange = async () => {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setIsTogglingStatus(true);
    try {
      const { message } = await academicSessionApi.setStatus(statusTarget.id, nextStatus);
      showToast(message, 'success');
      setStatusTarget(null);
      fetchList(query);
    } catch {
      showToast('Could not update the academic year status. Please try again.', 'error');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  const handleSetActive = async (session: AcademicSession) => {
    setActivatingId(session.id);
    try {
      const { message } = await academicSessionApi.activate(session.id);
      showToast(message, 'success');
      fetchList(query);
    } catch {
      showToast('Could not set this as the active academic year. Please try again.', 'error');
    } finally {
      setActivatingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Academic Year Management</h1>
          <p className="mt-1 text-sm text-muted">Manage academic years and set which one is currently active.</p>
        </div>
        <button
          type="button"
          onClick={() => setDrawer({ mode: 'add' })}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[--radius-field] border border-navy bg-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
        >
          <Plus aria-hidden="true" className="size-4" />
          Add Academic Year
        </button>
      </div>

      <div className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
        <div className="flex items-center justify-end gap-3 border-b border-line p-4 sm:p-5">
          <div className="w-48">
            <Select
              label="Status"
              hideLabel
              value={query.status ?? ''}
              onChange={(e) => patchQuery({ status: (e.target.value || undefined) as AcademicSession['status'] | undefined, page: 1 })}
              options={[
                { value: 'ACTIVE', label: 'Active' },
                { value: 'INACTIVE', label: 'Inactive' },
              ]}
              placeholder="All statuses"
            />
          </div>
        </div>

        {status === 'loading' && (
          <div className="flex items-center justify-center px-6 py-16 text-sm text-muted">Loading academic years…</div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <p className="font-semibold text-ink">Unable to load academic years.</p>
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

        {status === 'ready' && result && result.academicSessions.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-navy-50">
              <CalendarRange aria-hidden="true" className="size-6 text-navy" />
            </span>
            <p className="font-semibold text-ink">No academic years found.</p>
            <button
              type="button"
              onClick={() => setDrawer({ mode: 'add' })}
              className="mt-1 inline-flex items-center gap-2 rounded-[--radius-field] border border-navy bg-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
            >
              <Plus aria-hidden="true" className="size-4" />
              Add Academic Year
            </button>
          </div>
        )}

        {status === 'ready' && result && result.academicSessions.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 font-semibold">Academic Year</th>
                    <th className="px-4 py-3 font-semibold">Start</th>
                    <th className="px-4 py-3 font-semibold">End</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.academicSessions.map((session) => (
                    <tr key={session.id} className="border-b border-line last:border-0 hover:bg-canvas/60">
                      <td className="px-4 py-3 font-semibold text-ink">{session.label}</td>
                      <td className="px-4 py-3 text-ink">{formatDate(session.startDate)}</td>
                      <td className="px-4 py-3 text-ink">{formatDate(session.endDate)}</td>
                      <td className="px-4 py-3">
                        <RecordStatusBadge status={session.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {session.status !== 'ACTIVE' && (
                            <button
                              type="button"
                              onClick={() => handleSetActive(session)}
                              disabled={activatingId === session.id}
                              className="inline-flex items-center gap-1.5 rounded-[--radius-field] border border-line-strong px-2.5 py-1.5 text-xs font-semibold text-navy transition-colors hover:bg-navy-50 disabled:opacity-60"
                            >
                              <CircleCheck aria-hidden="true" className="size-3.5" />
                              {activatingId === session.id ? 'Setting…' : 'Set Active'}
                            </button>
                          )}
                          <EntityActionMenu
                            status={session.status}
                            onEdit={() => setDrawer({ mode: 'edit', academicSession: session })}
                            onToggleStatus={() => setStatusTarget(session)}
                          />
                        </div>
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
              onPageChange={(page) => patchQuery({ page })}
              itemLabel="academic years"
            />
          </>
        )}
      </div>

      <Drawer
        isOpen={drawer !== null}
        onClose={closeDrawer}
        title={drawer?.mode === 'edit' ? 'Edit Academic Year' : 'Add Academic Year'}
        description={drawer?.mode === 'edit' ? 'Update this academic year.' : 'Create a new academic year.'}
      >
        {drawer !== null && (
          <AcademicYearForm
            academicSession={drawer.mode === 'edit' ? drawer.academicSession : undefined}
            onCancel={closeDrawer}
            onSaved={handleSaved}
          />
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={statusTarget !== null}
        title={statusTarget?.status === 'ACTIVE' ? 'Deactivate Academic Year?' : 'Reactivate Academic Year?'}
        description={
          statusTarget?.status === 'ACTIVE' ? (
            <>
              <strong className="font-semibold text-ink">{statusTarget?.label}</strong> will no longer be considered
              active.
            </>
          ) : (
            <>
              <strong className="font-semibold text-ink">{statusTarget?.label}</strong> will be marked active again.
            </>
          )
        }
        confirmLabel={statusTarget?.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
        confirmVariant={statusTarget?.status === 'ACTIVE' ? 'danger' : 'primary'}
        isConfirming={isTogglingStatus}
        onConfirm={confirmStatusChange}
        onCancel={() => setStatusTarget(null)}
      />
    </div>
  );
}
