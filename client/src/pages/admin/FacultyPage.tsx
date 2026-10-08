import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDownAZ, ArrowUpAZ, Plus, RefreshCw, Search, UserX } from 'lucide-react';
import { AddFacultyForm, EditFacultyForm } from '@/components/faculty/FacultyForm';
import { EntityActionMenu } from '@/components/academic/EntityActionMenu';
import { RecordStatusBadge } from '@/components/academic/RecordStatusBadge';
import { StudentAvatar } from '@/components/students/StudentAvatar';
import { TemporaryPasswordDialog } from '@/components/students/TemporaryPasswordDialog';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/hooks/useToast';
import { facultyApi } from '@/lib/facultyApi';
import type {
  CreateFacultyResponse,
  Faculty,
  FacultyListQuery,
  FacultyListResult,
  FacultyOptions,
} from '@/types/academic';

const DEFAULT_QUERY: FacultyListQuery = { sortBy: 'name', sortDir: 'asc', page: 1, pageSize: 10 };
const SEARCH_DEBOUNCE_MS = 350;

function labelFor(options: FacultyOptions | null, list: 'departments' | 'designations', value: string): string {
  return options?.[list]?.find((option) => option.value === value)?.label ?? value;
}

type DrawerState = { mode: 'add' } | { mode: 'edit'; faculty: Faculty } | null;

export default function FacultyPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [options, setOptions] = useState<FacultyOptions | null>(null);
  const [query, setQuery] = useState<FacultyListQuery>(DEFAULT_QUERY);
  const [searchDraft, setSearchDraft] = useState('');
  const [result, setResult] = useState<FacultyListResult | null>(null);
  const [listStatus, setListStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [statusTarget, setStatusTarget] = useState<Faculty | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [tempPasswordInfo, setTempPasswordInfo] = useState<{ personName: string; email: string; temporaryPassword: string } | null>(null);

  const requestIdRef = useRef(0);

  const fetchFaculty = useCallback((activeQuery: FacultyListQuery) => {
    const requestId = ++requestIdRef.current;
    setListStatus('loading');
    facultyApi
      .list(activeQuery)
      .then((data) => {
        if (requestId !== requestIdRef.current) return;
        setResult(data);
        setListStatus('ready');
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setListStatus('error');
      });
  }, []);

  useEffect(() => {
    facultyApi.getOptions().then(setOptions).catch(() => setOptions(null));
  }, []);

  useEffect(() => {
    fetchFaculty(query);
  }, [query, fetchFaculty]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (searchDraft !== (query.search ?? '')) patchQuery({ search: searchDraft, page: 1 });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  const patchQuery = (patch: Partial<FacultyListQuery>) => setQuery((current) => ({ ...current, ...patch }));

  const closeDrawer = () => setDrawer(null);

  const handleCreated = (result: CreateFacultyResponse) => {
    closeDrawer();
    showToast(result.message, 'success');
    setTempPasswordInfo({
      personName: result.faculty.user.name,
      email: result.faculty.user.email,
      temporaryPassword: result.temporaryPassword,
    });
    fetchFaculty(query);
  };

  const handleUpdated = (message: string) => {
    closeDrawer();
    showToast(message, 'success');
    fetchFaculty(query);
  };

  const confirmStatusChange = async () => {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setIsTogglingStatus(true);
    try {
      const { message } = await facultyApi.setStatus(statusTarget.id, nextStatus);
      showToast(message, 'success');
      setStatusTarget(null);
      fetchFaculty(query);
    } catch {
      showToast('Could not update the faculty status. Please try again.', 'error');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  const hasActiveFilters = Boolean(query.search || query.departmentId || query.designation || query.status);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Faculty Management</h1>
          <p className="mt-1 text-sm text-muted">Manage faculty members and academic teaching assignments.</p>
        </div>

        <button
          type="button"
          onClick={() => setDrawer({ mode: 'add' })}
          disabled={!options}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[--radius-field] border border-navy bg-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Plus aria-hidden="true" className="size-4" />
          Add Faculty
        </button>
      </div>

      <div className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:p-5">
          <div className="flex items-center gap-2 rounded-[--radius-field] border border-line-strong bg-surface px-3 transition-colors focus-within:border-navy">
            <Search aria-hidden="true" className="size-4 shrink-0 text-muted" />
            <input
              type="search"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Search faculty by name, employee ID, email or department…"
              aria-label="Search faculty"
              className="min-h-11 w-full bg-transparent py-2 text-sm text-ink outline-none placeholder:text-muted/70"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Select
              label="Department"
              hideLabel
              value={query.departmentId ?? ''}
              onChange={(e) => patchQuery({ departmentId: e.target.value || undefined, page: 1 })}
              options={options?.departments ?? []}
              placeholder="All departments"
            />
            <Select
              label="Designation"
              hideLabel
              value={query.designation ?? ''}
              onChange={(e) => patchQuery({ designation: (e.target.value || undefined) as Faculty['designation'] | undefined, page: 1 })}
              options={options?.designations ?? []}
              placeholder="All designations"
            />
            <Select
              label="Status"
              hideLabel
              value={query.status ?? ''}
              onChange={(e) => patchQuery({ status: (e.target.value || undefined) as Faculty['status'] | undefined, page: 1 })}
              options={options?.statuses ?? []}
              placeholder="All statuses"
            />
            <button
              type="button"
              onClick={() => patchQuery({ sortDir: query.sortDir === 'asc' ? 'desc' : 'asc' })}
              className="flex min-h-11 items-center justify-center gap-2 rounded-[--radius-field] border border-line-strong bg-surface px-3 text-sm font-medium text-ink transition-colors hover:bg-navy-50"
            >
              {query.sortDir === 'asc' ? (
                <ArrowDownAZ aria-hidden="true" className="size-4 text-muted" />
              ) : (
                <ArrowUpAZ aria-hidden="true" className="size-4 text-muted" />
              )}
              {query.sortDir === 'asc' ? 'Ascending' : 'Descending'}
            </button>
          </div>
        </div>

        {listStatus === 'loading' && (
          <div className="flex items-center justify-center px-6 py-16 text-sm text-muted">Loading faculty…</div>
        )}

        {listStatus === 'error' && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-danger-50">
              <UserX aria-hidden="true" className="size-6 text-danger" />
            </span>
            <p className="font-semibold text-ink">Unable to load faculty.</p>
            <button
              type="button"
              onClick={() => fetchFaculty(query)}
              className="inline-flex items-center gap-2 rounded-[--radius-field] border border-line-strong px-4 py-2 text-sm font-semibold text-navy transition-colors hover:bg-navy-50"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Try Again
            </button>
          </div>
        )}

        {listStatus === 'ready' && result && result.faculty.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-navy-50">
              <UserX aria-hidden="true" className="size-6 text-navy" />
            </span>
            <p className="font-semibold text-ink">No faculty found.</p>
            <p className="max-w-xs text-sm text-muted">
              {hasActiveFilters ? 'Try changing your filters or add a new faculty member.' : 'Get started by adding your first faculty member.'}
            </p>
            <button
              type="button"
              onClick={() => setDrawer({ mode: 'add' })}
              className="mt-1 inline-flex items-center gap-2 rounded-[--radius-field] border border-navy bg-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
            >
              <Plus aria-hidden="true" className="size-4" />
              Add Faculty
            </button>
          </div>
        )}

        {listStatus === 'ready' && result && result.faculty.length > 0 && options && (
          <>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[880px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 font-semibold">Faculty</th>
                    <th className="px-4 py-3 font-semibold">Employee ID</th>
                    <th className="px-4 py-3 font-semibold">Department</th>
                    <th className="px-4 py-3 font-semibold">Designation</th>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.faculty.map((faculty) => (
                    <tr key={faculty.id} className="border-b border-line last:border-0 hover:bg-canvas/60">
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => navigate(`/admin/faculty/${faculty.id}`)} className="flex items-center gap-3 text-left">
                          <StudentAvatar name={faculty.user.name} photoUrl={faculty.profilePhoto} size="sm" />
                          <span className="font-semibold text-ink hover:text-navy hover:underline">{faculty.user.name}</span>
                        </button>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-ink">{faculty.employeeId}</td>
                      <td className="px-4 py-3 text-ink">{faculty.department.name}</td>
                      <td className="px-4 py-3 text-ink">{labelFor(options, 'designations', faculty.designation)}</td>
                      <td className="max-w-[200px] truncate px-4 py-3 text-muted">{faculty.user.email}</td>
                      <td className="px-4 py-3">
                        <RecordStatusBadge status={faculty.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <EntityActionMenu
                          status={faculty.status}
                          onView={() => navigate(`/admin/faculty/${faculty.id}`)}
                          onEdit={() => setDrawer({ mode: 'edit', faculty })}
                          onToggleStatus={() => setStatusTarget(faculty)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col divide-y divide-line sm:hidden">
              {result.faculty.map((faculty) => (
                <div key={faculty.id} className="flex items-start gap-3 p-4">
                  <button type="button" onClick={() => navigate(`/admin/faculty/${faculty.id}`)} className="shrink-0">
                    <StudentAvatar name={faculty.user.name} photoUrl={faculty.profilePhoto} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <button type="button" onClick={() => navigate(`/admin/faculty/${faculty.id}`)} className="text-left">
                        <p className="font-semibold text-ink">{faculty.user.name}</p>
                      </button>
                      <EntityActionMenu
                        status={faculty.status}
                        onView={() => navigate(`/admin/faculty/${faculty.id}`)}
                        onEdit={() => setDrawer({ mode: 'edit', faculty })}
                        onToggleStatus={() => setStatusTarget(faculty)}
                      />
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {faculty.employeeId} · {labelFor(options, 'designations', faculty.designation)}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">{faculty.department.name}</p>
                    <div className="mt-2">
                      <RecordStatusBadge status={faculty.status} />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <Pagination
              page={result.pagination.page}
              pageSize={result.pagination.pageSize}
              total={result.pagination.total}
              totalPages={result.pagination.totalPages}
              onPageChange={(page) => patchQuery({ page })}
              itemLabel="faculty"
            />
          </>
        )}
      </div>

      <Drawer
        isOpen={drawer !== null}
        onClose={closeDrawer}
        title={drawer?.mode === 'edit' ? 'Edit Faculty' : 'Add Faculty'}
        description={drawer?.mode === 'edit' ? 'Update this faculty member’s details.' : 'Create a new faculty record and sign-in account.'}
      >
        {drawer?.mode === 'add' && options && <AddFacultyForm options={options} onCancel={closeDrawer} onCreated={handleCreated} />}
        {drawer?.mode === 'edit' && options && (
          <EditFacultyForm faculty={drawer.faculty} options={options} onCancel={closeDrawer} onUpdated={(result) => handleUpdated(result.message)} />
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={statusTarget !== null}
        title={statusTarget?.status === 'ACTIVE' ? 'Deactivate Faculty?' : 'Reactivate Faculty?'}
        description={
          statusTarget?.status === 'ACTIVE' ? (
            <>
              <strong className="font-semibold text-ink">{statusTarget?.user.name}</strong> will no longer be active in
              the system.
            </>
          ) : (
            <>
              <strong className="font-semibold text-ink">{statusTarget?.user.name}</strong> will be marked active again
              and regain access to their account.
            </>
          )
        }
        confirmLabel={statusTarget?.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
        confirmVariant={statusTarget?.status === 'ACTIVE' ? 'danger' : 'primary'}
        isConfirming={isTogglingStatus}
        onConfirm={confirmStatusChange}
        onCancel={() => setStatusTarget(null)}
      />

      {tempPasswordInfo && (
        <TemporaryPasswordDialog
          roleLabel="faculty"
          personName={tempPasswordInfo.personName}
          email={tempPasswordInfo.email}
          temporaryPassword={tempPasswordInfo.temporaryPassword}
          onClose={() => setTempPasswordInfo(null)}
        />
      )}
    </div>
  );
}
