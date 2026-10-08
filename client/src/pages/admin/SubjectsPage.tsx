import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Plus, RefreshCw, Search } from 'lucide-react';
import { EntityActionMenu } from '@/components/academic/EntityActionMenu';
import { RecordStatusBadge } from '@/components/academic/RecordStatusBadge';
import { SourceBadge } from '@/components/academic/SourceBadge';
import { SubjectForm } from '@/components/academic/SubjectForm';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/hooks/useToast';
import { departmentApi, subjectApi } from '@/lib/academicApi';
import type { Department, Subject, SubjectListQuery, SubjectListResult } from '@/types/academic';

const DEFAULT_QUERY: SubjectListQuery = { page: 1, pageSize: 10 };
const SEARCH_DEBOUNCE_MS = 350;

const SUBJECT_TYPE_LABELS: Record<Subject['subjectType'], string> = {
  THEORY: 'Theory',
  PRACTICAL: 'Practical',
  TUTORIAL: 'Tutorial',
};

type DrawerState = { mode: 'add' } | { mode: 'edit'; subject: Subject } | null;

export default function SubjectsPage() {
  const { showToast } = useToast();

  const [departments, setDepartments] = useState<Department[]>([]);
  const [query, setQuery] = useState<SubjectListQuery>(DEFAULT_QUERY);
  const [searchDraft, setSearchDraft] = useState('');
  const [result, setResult] = useState<SubjectListResult | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [statusTarget, setStatusTarget] = useState<Subject | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  const requestIdRef = useRef(0);

  const patchQuery = (patch: Partial<SubjectListQuery>) => setQuery((current) => ({ ...current, ...patch }));

  const fetchList = useCallback((activeQuery: SubjectListQuery) => {
    const requestId = ++requestIdRef.current;
    setStatus('loading');
    subjectApi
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
    departmentApi.listAll().then((data) => setDepartments(data.departments)).catch(() => setDepartments([]));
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
      const { message } = await subjectApi.setStatus(statusTarget.id, nextStatus);
      showToast(message, 'success');
      setStatusTarget(null);
      fetchList(query);
    } catch {
      showToast('Could not update the subject status. Please try again.', 'error');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Subject Management</h1>
          <p className="mt-1 text-sm text-muted">Manage subjects taught within each course and semester.</p>
        </div>
        <button
          type="button"
          onClick={() => setDrawer({ mode: 'add' })}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[--radius-field] border border-navy bg-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
        >
          <Plus aria-hidden="true" className="size-4" />
          Add Subject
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
              placeholder="Search subjects by name or code…"
              aria-label="Search subjects"
              className="min-h-11 w-full bg-transparent py-2 text-sm text-ink outline-none placeholder:text-muted/70"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:w-96">
            <Select
              label="Department"
              hideLabel
              value={query.departmentId ?? ''}
              onChange={(e) => patchQuery({ departmentId: e.target.value || undefined, page: 1 })}
              options={departments.map((d) => ({ value: d.id, label: d.name }))}
              placeholder="All departments"
            />
            <Select
              label="Status"
              hideLabel
              value={query.status ?? ''}
              onChange={(e) => patchQuery({ status: (e.target.value || undefined) as Subject['status'] | undefined, page: 1 })}
              options={[
                { value: 'ACTIVE', label: 'Active' },
                { value: 'INACTIVE', label: 'Inactive' },
              ]}
              placeholder="All statuses"
            />
          </div>
        </div>

        {status === 'loading' && (
          <div className="flex items-center justify-center px-6 py-16 text-sm text-muted">Loading subjects…</div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <p className="font-semibold text-ink">Unable to load subjects.</p>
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

        {status === 'ready' && result && result.subjects.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-navy-50">
              <BookOpen aria-hidden="true" className="size-6 text-navy" />
            </span>
            <p className="font-semibold text-ink">No subjects found.</p>
            <button
              type="button"
              onClick={() => setDrawer({ mode: 'add' })}
              className="mt-1 inline-flex items-center gap-2 rounded-[--radius-field] border border-navy bg-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
            >
              <Plus aria-hidden="true" className="size-4" />
              Add Subject
            </button>
          </div>
        )}

        {status === 'ready' && result && result.subjects.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 font-semibold">Subject</th>
                    <th className="px-4 py-3 font-semibold">Code</th>
                    <th className="px-4 py-3 font-semibold">Semester</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Credits</th>
                    <th className="px-4 py-3 font-semibold">Type</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Source</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.subjects.map((subject) => (
                    <tr key={subject.id} className="border-b border-line last:border-0 hover:bg-canvas/60">
                      <td className="px-4 py-3 font-semibold text-ink">
                        <Link to={`/admin/subjects/${subject.id}`} className="hover:underline">
                          {subject.name}
                        </Link>
                        <p className="mt-0.5 text-xs font-normal text-muted">
                          {subject.department.name} · {subject.course.name}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-ink">{subject.code}</td>
                      <td className="px-4 py-3 text-ink">Sem {subject.semester}</td>
                      <td className="px-4 py-3 text-ink">{subject.courseCategory ?? 'Not published'}</td>
                      <td className="px-4 py-3 text-ink">{subject.credits}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full border border-line-strong bg-canvas px-2.5 py-1 text-xs font-semibold text-ink">
                          {SUBJECT_TYPE_LABELS[subject.subjectType]}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <RecordStatusBadge status={subject.status} />
                      </td>
                      <td className="px-4 py-3">
                        <SourceBadge source={subject.source} sourceUrl={subject.sourceUrl} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <EntityActionMenu
                          status={subject.status}
                          onEdit={() => setDrawer({ mode: 'edit', subject })}
                          onToggleStatus={() => setStatusTarget(subject)}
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
              itemLabel="subjects"
            />
          </>
        )}
      </div>

      <Drawer
        isOpen={drawer !== null}
        onClose={closeDrawer}
        title={drawer?.mode === 'edit' ? 'Edit Subject' : 'Add Subject'}
        description={drawer?.mode === 'edit' ? 'Update this subject’s details.' : 'Create a new subject under a course.'}
      >
        {drawer !== null && (
          <SubjectForm subject={drawer.mode === 'edit' ? drawer.subject : undefined} onCancel={closeDrawer} onSaved={handleSaved} />
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={statusTarget !== null}
        title={statusTarget?.status === 'ACTIVE' ? 'Deactivate Subject?' : 'Reactivate Subject?'}
        description={
          statusTarget?.status === 'ACTIVE' ? (
            <>
              <strong className="font-semibold text-ink">{statusTarget?.name}</strong> will no longer be considered an
              active subject.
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
