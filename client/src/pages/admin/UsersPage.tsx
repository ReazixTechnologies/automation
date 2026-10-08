import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyRound, RefreshCw, Search, UserCog } from 'lucide-react';
import { RecordStatusBadge } from '@/components/academic/RecordStatusBadge';
import { StudentAvatar } from '@/components/students/StudentAvatar';
import { TemporaryPasswordDialog } from '@/components/students/TemporaryPasswordDialog';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/hooks/useToast';
import { usersApi } from '@/lib/adminApi';
import { ApiRequestError } from '@/lib/api';
import type { AdminUser, UserListQuery, UserListResult } from '@/types/admin';

const DEFAULT_QUERY: UserListQuery = { sortBy: 'name', sortDir: 'asc', page: 1, pageSize: 10 };
const SEARCH_DEBOUNCE_MS = 350;

const ROLE_OPTIONS = [
  { value: 'ADMIN', label: 'Admin' },
  { value: 'TEACHER', label: 'Teacher' },
  { value: 'STUDENT', label: 'Student' },
];
const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function UsersPage() {
  const { showToast } = useToast();

  const [query, setQuery] = useState<UserListQuery>(DEFAULT_QUERY);
  const [searchDraft, setSearchDraft] = useState('');
  const [result, setResult] = useState<UserListResult | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const [viewTarget, setViewTarget] = useState<AdminUser | null>(null);
  const [statusTarget, setStatusTarget] = useState<AdminUser | null>(null);
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [tempPasswordInfo, setTempPasswordInfo] = useState<{ personName: string; email: string; temporaryPassword: string } | null>(null);

  const requestIdRef = useRef(0);

  const patchQuery = (patch: Partial<UserListQuery>) => setQuery((current) => ({ ...current, ...patch }));

  const fetchList = useCallback((activeQuery: UserListQuery) => {
    const requestId = ++requestIdRef.current;
    setStatus('loading');
    usersApi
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

  const confirmStatusChange = async () => {
    if (!statusTarget) return;
    const nextActive = !statusTarget.isActive;
    setIsTogglingStatus(true);
    try {
      const { message } = await usersApi.setStatus(statusTarget.id, nextActive);
      showToast(message, 'success');
      setStatusTarget(null);
      setViewTarget(null);
      fetchList(query);
    } catch (error) {
      const message = error instanceof ApiRequestError ? error.message : 'Could not update the account status. Please try again.';
      showToast(message, 'error');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  const confirmReset = async () => {
    if (!resetTarget) return;
    setIsResetting(true);
    try {
      const { temporaryPassword } = await usersApi.resetPassword(resetTarget.id);
      setTempPasswordInfo({ personName: resetTarget.name, email: resetTarget.email, temporaryPassword });
      setResetTarget(null);
      setViewTarget(null);
    } catch {
      showToast('Could not reset the password. Please try again.', 'error');
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Users &amp; Roles</h1>
        <p className="mt-1 text-sm text-muted">Manage every account in SmartAttend Pro across all three roles.</p>
      </div>

      <div className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:p-5">
          <div className="flex items-center gap-2 rounded-[--radius-field] border border-line-strong bg-surface px-3 transition-colors focus-within:border-navy">
            <Search aria-hidden="true" className="size-4 shrink-0 text-muted" />
            <input
              type="search"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Search users by name or email…"
              aria-label="Search users"
              className="min-h-11 w-full bg-transparent py-2 text-sm text-ink outline-none placeholder:text-muted/70"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:w-96">
            <Select
              label="Role"
              hideLabel
              value={query.role ?? ''}
              onChange={(e) => patchQuery({ role: (e.target.value || undefined) as UserListQuery['role'], page: 1 })}
              options={ROLE_OPTIONS}
              placeholder="All roles"
            />
            <Select
              label="Status"
              hideLabel
              value={query.status ?? ''}
              onChange={(e) => patchQuery({ status: (e.target.value || undefined) as UserListQuery['status'], page: 1 })}
              options={STATUS_OPTIONS}
              placeholder="All statuses"
            />
          </div>
        </div>

        {status === 'loading' && (
          <div className="flex items-center justify-center px-6 py-16 text-sm text-muted">Loading users…</div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <p className="font-semibold text-ink">Unable to load users.</p>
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

        {status === 'ready' && result && result.users.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-navy-50">
              <UserCog aria-hidden="true" className="size-6 text-navy" />
            </span>
            <p className="font-semibold text-ink">No users found.</p>
          </div>
        )}

        {status === 'ready' && result && result.users.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 font-semibold">User</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Created</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.users.map((user) => (
                    <tr key={user.id} className="border-b border-line last:border-0 hover:bg-canvas/60">
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => setViewTarget(user)} className="flex items-center gap-3 text-left">
                          <StudentAvatar name={user.name} size="sm" />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-ink hover:text-navy hover:underline">{user.name}</span>
                            <span className="block truncate text-xs text-muted">{user.email}</span>
                          </span>
                        </button>
                      </td>
                      <td className="px-4 py-3 text-ink">{user.role}</td>
                      <td className="px-4 py-3">
                        <RecordStatusBadge status={user.isActive ? 'ACTIVE' : 'INACTIVE'} />
                      </td>
                      <td className="px-4 py-3 text-ink">{formatDate(user.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setViewTarget(user)}
                          className="rounded-[--radius-field] border border-line-strong px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:bg-navy-50"
                        >
                          View
                        </button>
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
              itemLabel="users"
            />
          </>
        )}
      </div>

      <Drawer isOpen={viewTarget !== null} onClose={() => setViewTarget(null)} title="User Details" description="Account information and actions.">
        {viewTarget && (
          <div className="flex flex-col gap-5">
            <div className="flex items-center gap-3">
              <StudentAvatar name={viewTarget.name} size="lg" />
              <div>
                <p className="text-lg font-bold text-ink">{viewTarget.name}</p>
                <p className="text-sm text-muted">{viewTarget.email}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 rounded-[--radius-field] border border-line-strong bg-canvas p-4 text-sm">
              <div>
                <p className="text-xs font-medium text-muted">Role</p>
                <p className="font-semibold text-ink">{viewTarget.role}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted">Status</p>
                <RecordStatusBadge status={viewTarget.isActive ? 'ACTIVE' : 'INACTIVE'} />
              </div>
              <div>
                <p className="text-xs font-medium text-muted">Created</p>
                <p className="font-semibold text-ink">{formatDate(viewTarget.createdAt)}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted">Linked Profile</p>
                <p className="font-semibold text-ink">
                  {viewTarget.studentId ? 'Student record' : viewTarget.teacherId ? 'Faculty record' : 'None'}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Button variant="secondary" onClick={() => setResetTarget(viewTarget)}>
                <KeyRound aria-hidden="true" className="size-4" />
                Reset Password
              </Button>
              <button
                type="button"
                onClick={() => setStatusTarget(viewTarget)}
                className={
                  'inline-flex min-h-11 items-center justify-center gap-2 rounded-[--radius-field] border px-4 text-sm font-semibold transition-colors ' +
                  (viewTarget.isActive ? 'border-danger/30 text-danger hover:bg-danger-50' : 'border-success/30 text-success hover:bg-success-50')
                }
              >
                {viewTarget.isActive ? 'Deactivate Account' : 'Reactivate Account'}
              </button>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={statusTarget !== null}
        title={statusTarget?.isActive ? 'Deactivate Account?' : 'Reactivate Account?'}
        description={
          statusTarget?.isActive ? (
            <>
              <strong className="font-semibold text-ink">{statusTarget?.name}</strong> will no longer be able to sign
              in. Their linked Student/Faculty record (if any) is deactivated too.
            </>
          ) : (
            <>
              <strong className="font-semibold text-ink">{statusTarget?.name}</strong> will regain access to their
              account.
            </>
          )
        }
        confirmLabel={statusTarget?.isActive ? 'Deactivate' : 'Reactivate'}
        confirmVariant={statusTarget?.isActive ? 'danger' : 'primary'}
        isConfirming={isTogglingStatus}
        onConfirm={confirmStatusChange}
        onCancel={() => setStatusTarget(null)}
      />

      <ConfirmDialog
        isOpen={resetTarget !== null}
        title="Reset Password?"
        description={
          <>
            A new one-time password will be generated for{' '}
            <strong className="font-semibold text-ink">{resetTarget?.name}</strong>. Their current password stops
            working immediately.
          </>
        }
        confirmLabel="Reset Password"
        confirmVariant="danger"
        isConfirming={isResetting}
        onConfirm={confirmReset}
        onCancel={() => setResetTarget(null)}
      />

      {tempPasswordInfo && (
        <TemporaryPasswordDialog
          title="Password reset successfully"
          personName={tempPasswordInfo.personName}
          email={tempPasswordInfo.email}
          temporaryPassword={tempPasswordInfo.temporaryPassword}
          onClose={() => setTempPasswordInfo(null)}
        />
      )}
    </div>
  );
}
