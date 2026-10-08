import { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, Plus, RefreshCw, Search } from 'lucide-react';
import { DepartmentForm } from '@/components/academic/DepartmentForm';
import { EntityActionMenu } from '@/components/academic/EntityActionMenu';
import { RecordStatusBadge } from '@/components/academic/RecordStatusBadge';
import { SourceBadge } from '@/components/academic/SourceBadge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/hooks/useToast';
import { departmentApi } from '@/lib/academicApi';
import type { Department, DepartmentListQuery, DepartmentListResult } from '@/types/academic';

const DEFAULT_QUERY: DepartmentListQuery = { page: 1, pageSize: 10 };
const SEARCH_DEBOUNCE_MS = 350;

type DrawerState = { mode: 'add' } | { mode: 'edit'; department: Department } | null;

export default function DepartmentsPage() {
  const { showToast } = useToast();

  const [query, setQuery] = useState<DepartmentListQuery>(DEFAULT_QUERY);
  const [searchDraft, setSearchDraft] = useState('');
  const [result, setResult] = useState<DepartmentListResult | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [statusTarget, setStatusTarget] = useState<Department | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  const requestIdRef = useRef(0);

  const patchQuery = (patch: Partial<DepartmentListQuery>) => setQuery((current) => ({ ...current, ...patch }));

  const fetchList = useCallback((activeQuery: DepartmentListQuery) => {
    const requestId = ++requestIdRef.current;
    setStatus('loading');
    departmentApi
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

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (searchDraft !== (query.search ?? '')) patchQuery({ search: searchDraft, page: 1 });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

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
      const { message } = await departmentApi.setStatus(statusTarget.id, nextStatus);
      showToast(message, 'success');
      setStatusTarget(null);
      fetchList(query);
    } catch {
      showToast('Could not update the department status. Please try again.', 'error');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Department Management</h1>
          <p className="mt-1 text-sm text-muted">Manage academic departments used across courses, subjects and faculty.</p>
        </div>
        <button
          type="button"
          onClick={() => setDrawer({ mode: 'add' })}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[--radius-field] border border-navy bg-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
        >
          <Plus aria-hidden="true" className="size-4" />
          Add Department
        </button>
      </div>

      <div className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex flex-1 items-center gap-2 rounded-[--radius-field] border border-line-strong bg-surface px-3 transition-colors focus-within:border-navy">
            <Search aria-hidden="true" className="size-4 shrink-0 text-muted" />
            <input
              type="search"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Search departments by name or code…"
              aria-label="Search departments"
              className="min-h-11 w-full bg-transparent py-2 text-sm text-ink outline-none placeholder:text-muted/70"
            />
          </div>
          <div className="sm:w-48">
            <Select
              label="Status"
              hideLabel
              value={query.status ?? ''}
              onChange={(e) => patchQuery({ status: (e.target.value || undefined) as Department['status'] | undefined, page: 1 })}
              options={[
                { value: 'ACTIVE', label: 'Active' },
                { value: 'INACTIVE', label: 'Inactive' },
              ]}
              placeholder="All statuses"
            />
          </div>
        </div>

        {status === 'loading' && (
          <div className="flex items-center justify-center px-6 py-16 text-sm text-muted">Loading departments…</div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <p className="font-semibold text-ink">Unable to load departments.</p>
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

        {status === 'ready' && result && result.departments.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-navy-50">
              <Building2 aria-hidden="true" className="size-6 text-navy" />
            </span>
            <p className="font-semibold text-ink">No departments found.</p>
            <button
              type="button"
              onClick={() => setDrawer({ mode: 'add' })}
              className="mt-1 inline-flex items-center gap-2 rounded-[--radius-field] border border-navy bg-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
            >
              <Plus aria-hidden="true" className="size-4" />
              Add Department
            </button>
          </div>
        )}

        {status === 'ready' && result && result.departments.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 font-semibold">Department</th>
                    <th className="px-4 py-3 font-semibold">Code</th>
                    <th className="px-4 py-3 font-semibold">Courses</th>
                    <th className="px-4 py-3 font-semibold">Faculty</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Source</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.departments.map((department) => (
                    <tr key={department.id} className="border-b border-line last:border-0 hover:bg-canvas/60">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">{department.name}</p>
                        {department.description && <p className="mt-0.5 max-w-sm text-xs text-muted line-clamp-2">{department.description}</p>}
                        {(department.establishedYear || department.intake || department.headOfDepartment) && (
                          <p className="mt-1 text-xs text-muted">
                            {department.establishedYear && <>Established {department.establishedYear}</>}
                            {department.establishedYear && department.intake && ' · '}
                            {department.intake && <>Intake {department.intake}</>}
                            {(department.establishedYear || department.intake) && department.headOfDepartment && ' · '}
                            {department.headOfDepartment && <>Head: {department.headOfDepartment}</>}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-ink">{department.code}</td>
                      <td className="px-4 py-3 text-ink">{department.courseCount}</td>
                      <td className="px-4 py-3 text-ink">{department.facultyCount}</td>
                      <td className="px-4 py-3">
                        <RecordStatusBadge status={department.status} />
                      </td>
                      <td className="px-4 py-3">
                        <SourceBadge source={department.source} sourceUrl={department.sourceUrl} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <EntityActionMenu
                          status={department.status}
                          onEdit={() => setDrawer({ mode: 'edit', department })}
                          onToggleStatus={() => setStatusTarget(department)}
                        />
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
              itemLabel="departments"
            />
          </>
        )}
      </div>

      <Drawer
        isOpen={drawer !== null}
        onClose={closeDrawer}
        title={drawer?.mode === 'edit' ? 'Edit Department' : 'Add Department'}
        description={drawer?.mode === 'edit' ? 'Update this department’s details.' : 'Create a new academic department.'}
      >
        {drawer !== null && (
          <DepartmentForm
            department={drawer.mode === 'edit' ? drawer.department : undefined}
            onCancel={closeDrawer}
            onSaved={handleSaved}
          />
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={statusTarget !== null}
        title={statusTarget?.status === 'ACTIVE' ? 'Deactivate Department?' : 'Reactivate Department?'}
        description={
          statusTarget?.status === 'ACTIVE' ? (
            <>
              <strong className="font-semibold text-ink">{statusTarget?.name}</strong> will no longer be considered an
              active department, but its historical courses, subjects and faculty links are preserved.
            </>
          ) : (
            <>
              <strong className="font-semibold text-ink">{statusTarget?.name}</strong> will be marked active again.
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
