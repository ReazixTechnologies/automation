import { useCallback, useEffect, useState } from 'react';
import { Check, GraduationCap, Inbox, Presentation, RefreshCw, X } from 'lucide-react';
import { StudentAvatar } from '@/components/students/StudentAvatar';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/hooks/useToast';
import { ApiRequestError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { REGISTRATIONS_CHANGED_EVENT, registrationsApi } from '@/lib/registrationsApi';
import type { RegistrationRequest } from '@/types/registrations';

type RoleFilter = 'ALL' | 'STUDENT' | 'TEACHER';

const FILTERS: { value: RoleFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'STUDENT', label: 'Students' },
  { value: 'TEACHER', label: 'Teachers' },
];

function formatSubmitted(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="truncate font-semibold text-ink">{value}</p>
    </div>
  );
}

export default function RegistrationRequestsPage() {
  const { showToast } = useToast();

  const [filter, setFilter] = useState<RoleFilter>('ALL');
  const [requests, setRequests] = useState<RegistrationRequest[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<RegistrationRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(() => {
    setStatus('loading');
    registrationsApi
      .list()
      .then(({ requests: rows }) => {
        setRequests(rows);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const removeFromList = (id: string) => {
    setRequests((current) => current.filter((r) => r.id !== id));
    window.dispatchEvent(new Event(REGISTRATIONS_CHANGED_EVENT));
  };

  const handleError = (error: unknown, fallback: string) => {
    showToast(error instanceof ApiRequestError ? error.message : fallback, 'error');
    // A 404 means someone else already handled it — refresh to stay in sync.
    if (error instanceof ApiRequestError && error.status === 404) load();
  };

  const approve = async (request: RegistrationRequest) => {
    setBusyId(request.id);
    try {
      const { message } = await registrationsApi.approve(request.id);
      showToast(message, 'success');
      removeFromList(request.id);
    } catch (error) {
      handleError(error, 'Could not approve this request. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const confirmReject = async () => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    try {
      const { message } = await registrationsApi.reject(rejectTarget.id, rejectReason.trim() || undefined);
      showToast(message, 'success');
      removeFromList(rejectTarget.id);
      setRejectTarget(null);
      setRejectReason('');
    } catch (error) {
      handleError(error, 'Could not reject this request. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const visible = filter === 'ALL' ? requests : requests.filter((r) => r.role === filter);
  const countFor = (value: RoleFilter) =>
    value === 'ALL' ? requests.length : requests.filter((r) => r.role === value).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Registration Requests</h1>
          <p className="mt-1 text-sm text-muted">
            New sign-ups wait here until you confirm they are genuine. Approved accounts can sign in; rejected ones
            are removed.
          </p>
        </div>
        <Button variant="secondary" onClick={load}>
          <RefreshCw aria-hidden="true" className="size-4" />
          Refresh
        </Button>
      </div>

      <div role="tablist" aria-label="Filter by role" className="flex gap-2">
        {FILTERS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            onClick={() => setFilter(value)}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors',
              filter === value ? 'border-navy bg-navy text-white' : 'border-line-strong bg-surface text-ink hover:bg-navy-50',
            )}
          >
            {label}
            {status === 'ready' && (
              <span
                className={cn(
                  'rounded-full px-1.5 text-xs',
                  filter === value ? 'bg-white/20 text-white' : 'bg-navy-50 text-navy',
                )}
              >
                {countFor(value)}
              </span>
            )}
          </button>
        ))}
      </div>

      {status === 'loading' && (
        <div className="rounded-[--radius-card] border border-line bg-surface px-6 py-16 text-center text-sm text-muted">
          Loading requests…
        </div>
      )}

      {status === 'error' && (
        <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface px-6 py-16 text-center">
          <p className="font-semibold text-ink">Unable to load registration requests.</p>
          <Button variant="secondary" onClick={load}>
            <RefreshCw aria-hidden="true" className="size-4" />
            Try Again
          </Button>
        </div>
      )}

      {status === 'ready' && visible.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-navy-50">
            <Inbox aria-hidden="true" className="size-6 text-navy" />
          </span>
          <p className="font-semibold text-ink">No pending requests.</p>
          <p className="text-sm text-muted">New registrations will appear here for review.</p>
        </div>
      )}

      {status === 'ready' && visible.length > 0 && (
        <ul className="flex flex-col gap-4">
          {visible.map((request) => {
            const RoleIcon = request.role === 'STUDENT' ? GraduationCap : Presentation;
            const isBusy = busyId === request.id;
            return (
              <li key={request.id} className="rounded-[--radius-card] border border-line bg-surface p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <StudentAvatar name={request.name} size="md" />
                    <div className="min-w-0">
                      <p className="truncate font-bold text-ink">{request.name}</p>
                      <p className="truncate text-sm text-muted">{request.email}</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 text-right">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-navy-50 px-2.5 py-1 text-xs font-semibold text-navy">
                      <RoleIcon aria-hidden="true" className="size-3.5" />
                      {request.role === 'STUDENT' ? 'Student' : 'Teacher'}
                    </span>
                    <span className="text-xs text-muted">Submitted {formatSubmitted(request.submittedAt)}</span>
                  </div>
                </div>

                {request.student && (
                  <div className="mt-4 grid grid-cols-2 gap-4 rounded-[--radius-field] border border-line-strong bg-canvas p-4 text-sm sm:grid-cols-4">
                    <Detail label="PRN" value={request.student.prn} />
                    <Detail label="Roll Number" value={request.student.rollNumber} />
                    <Detail label="Mobile" value={request.student.mobile} />
                    <Detail label="Course" value={request.student.course} />
                    <div className="col-span-2">
                      <Detail label="Department" value={request.student.department} />
                    </div>
                    <Detail label="Year" value={request.student.year} />
                    <Detail label="Division" value={request.student.division} />
                  </div>
                )}

                {request.warnings.length > 0 && (
                  <Alert tone="warning" className="mt-4">
                    <ul className="flex flex-col gap-1">
                      {request.warnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  </Alert>
                )}

                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setRejectReason('');
                      setRejectTarget(request);
                    }}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[--radius-field] border border-danger/30 px-4 text-sm font-semibold text-danger transition-colors hover:bg-danger-50 disabled:opacity-50"
                  >
                    <X aria-hidden="true" className="size-4" />
                    Reject
                  </button>
                  <Button onClick={() => approve(request)} isLoading={isBusy && !rejectTarget} loadingLabel="Approving…">
                    <Check aria-hidden="true" className="size-4" />
                    Approve
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        isOpen={rejectTarget !== null}
        title="Reject Registration?"
        description={
          <div className="flex flex-col gap-3">
            <p>
              <strong className="font-semibold text-ink">{rejectTarget?.name}</strong>&rsquo;s account will be
              deleted. Their email{rejectTarget?.student ? ' and PRN' : ''} can then be used to register again.
            </p>
            <label className="flex flex-col gap-1.5 text-left">
              <span className="text-xs font-medium text-muted">Reason (optional, saved in Activity Logs)</span>
              <textarea
                value={rejectReason}
                onChange={(event) => setRejectReason(event.target.value)}
                maxLength={300}
                rows={2}
                placeholder="e.g. PRN does not match college records"
                className="rounded-[--radius-field] border border-line-strong bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-navy"
              />
            </label>
          </div>
        }
        confirmLabel="Reject"
        confirmVariant="danger"
        isConfirming={rejectTarget !== null && busyId === rejectTarget.id}
        onConfirm={confirmReject}
        onCancel={() => setRejectTarget(null)}
      />
    </div>
  );
}
