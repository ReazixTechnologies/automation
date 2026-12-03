import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, ClipboardPen, Plus } from 'lucide-react';
import { AssessmentFormDrawer } from '@/components/marks/AssessmentFormDrawer';
import { PublishBadge } from '@/components/marks/MarksBits';
import { LoadErrorPanel, SkeletonBlock } from '@/components/student-attendance/AttendanceBits';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/hooks/useToast';
import { formatDay } from '@/lib/attendanceFormat';
import { marksApi } from '@/lib/marksApi';
import type { AssessmentListResult, MarksOptions } from '@/types/marks';

interface Props {
  /** ADMIN sees every assessment and the class filters; TEACHER sees their own. */
  role: 'ADMIN' | 'TEACHER';
}

/** Marks — the list of assessments (tests, exams, assignments) and their entry progress. */
export default function AssessmentsPage({ role }: Props) {
  const base = role === 'ADMIN' ? '/admin/marks' : '/teacher/marks';
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [options, setOptions] = useState<MarksOptions | null>(null);
  const [filters, setFilters] = useState({ subjectId: '', department: '', year: '', division: '', type: '', published: '' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<AssessmentListResult | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    marksApi.options().then(setOptions).catch(setError);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    marksApi
      .list(
        { ...filters, published: (filters.published || undefined) as 'true' | 'false' | undefined, page, pageSize: 20 },
        controller.signal,
      )
      .then((data) => !controller.signal.aborted && setResult(data))
      .catch((err) => !controller.signal.aborted && setError(err));
    return () => controller.abort();
  }, [filters, page, retryKey]);

  const setFilter = (key: keyof typeof filters) => (e: { target: { value: string } }) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }));
    setPage(1);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Marks</h1>
          <p className="mt-1 text-sm text-muted">
            {role === 'ADMIN'
              ? 'Every assessment across the institute. Open one to enter or review marks.'
              : 'Your tests, exams and assignments. Open one to enter marks, then publish them to students.'}
          </p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus aria-hidden="true" className="size-4" />
          New assessment
        </Button>
      </div>

      <section className="grid gap-3 rounded-[--radius-card] border border-line bg-surface p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3">
        <Select
          label="Subject"
          value={filters.subjectId}
          onChange={setFilter('subjectId')}
          placeholder={role === 'ADMIN' ? 'All subjects' : 'All your subjects'}
          options={(options?.subjects ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
        />
        {role === 'ADMIN' && (
          <Select label="Department" value={filters.department} onChange={setFilter('department')} placeholder="All departments" options={options?.departments ?? []} />
        )}
        <Select label="Year" value={filters.year} onChange={setFilter('year')} placeholder="All years" options={options?.years ?? []} />
        <Select label="Division" value={filters.division} onChange={setFilter('division')} placeholder="All divisions" options={options?.divisions ?? []} />
        <Select label="Type" value={filters.type} onChange={setFilter('type')} placeholder="All types" options={options?.types ?? []} />
        <Select
          label="Status"
          value={filters.published}
          onChange={setFilter('published')}
          placeholder="All statuses"
          options={[
            { value: 'true', label: 'Published' },
            { value: 'false', label: 'Draft' },
          ]}
        />
      </section>

      {error ? (
        <LoadErrorPanel error={error} onRetry={() => setRetryKey((k) => k + 1)} />
      ) : !result ? (
        <SkeletonBlock className="h-64" />
      ) : result.assessments.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface px-6 py-14 text-center">
          <ClipboardPen aria-hidden="true" className="size-7 text-navy" />
          <p className="text-sm text-muted">No assessments yet. Create one to start entering marks.</p>
        </div>
      ) : (
        <section className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
          <ul className="divide-y divide-line md:hidden">
            {result.assessments.map((a) => (
              <li key={a.id}>
                <Link to={`${base}/${a.id}`} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {a.title} · {a.subject.name}
                    </p>
                    <p className="text-xs text-muted">
                      {a.yearLabel}, {a.divisionLabel} · {a.stats?.entered ?? 0}/{a.rosterSize ?? 0} entered · out of {a.maxMarks}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <PublishBadge published={a.isPublished} />
                    <ChevronRight aria-hidden="true" className="size-4 text-muted" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-semibold">Assessment</th>
                  <th className="px-4 py-3 font-semibold">Subject</th>
                  <th className="px-4 py-3 font-semibold">Class</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 text-right font-semibold">Max</th>
                  <th className="px-4 py-3 text-right font-semibold">Entered</th>
                  <th className="px-4 py-3 text-right font-semibold">Average</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  {role === 'ADMIN' && <th className="px-4 py-3 font-semibold">Created by</th>}
                </tr>
              </thead>
              <tbody>
                {result.assessments.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => navigate(`${base}/${a.id}`)}
                    className="cursor-pointer border-b border-line last:border-0 hover:bg-navy-50/50"
                  >
                    <td className="px-4 py-3">
                      <Link to={`${base}/${a.id}`} className="font-semibold text-ink hover:underline" onClick={(e) => e.stopPropagation()}>
                        {a.title}
                      </Link>
                      <p className="text-xs text-muted">{a.typeLabel}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-ink">{a.subject.name}</p>
                      <p className="font-mono text-xs text-muted">{a.subject.code}</p>
                    </td>
                    <td className="px-4 py-3 text-ink">
                      {a.yearLabel}, Div {a.division}
                      {role === 'ADMIN' && <p className="text-xs text-muted">{a.departmentLabel}</p>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink">{a.examDate ? formatDay(a.examDate) : '—'}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-ink">{a.maxMarks}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-ink">
                      {a.stats?.entered ?? 0}/{a.rosterSize ?? 0}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-ink">{a.stats?.average ?? '—'}</td>
                    <td className="px-4 py-3">
                      <PublishBadge published={a.isPublished} />
                    </td>
                    {role === 'ADMIN' && <td className="px-4 py-3 text-ink">{a.createdBy?.name ?? 'Admin'}</td>}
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
            itemLabel="assessments"
          />
        </section>
      )}

      <AssessmentFormDrawer
        isOpen={creating}
        onClose={() => setCreating(false)}
        options={options}
        onSaved={(assessment, message) => {
          setCreating(false);
          showToast(message);
          navigate(`${base}/${assessment.id}`);
        }}
      />
    </div>
  );
}
