import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Pencil, Search, Trash2 } from 'lucide-react';
import { AssessmentFormDrawer } from '@/components/marks/AssessmentFormDrawer';
import { PublishBadge, StatTile } from '@/components/marks/MarksBits';
import { formatMark } from '@/lib/marksFormat';
import { LoadErrorPanel, SkeletonBlock } from '@/components/student-attendance/AttendanceBits';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/hooks/useToast';
import { ApiRequestError } from '@/lib/api';
import { formatDay } from '@/lib/attendanceFormat';
import { cn } from '@/lib/cn';
import { marksApi } from '@/lib/marksApi';
import type { AssessmentDetail, MarkEntryInput, MarksOptions } from '@/types/marks';

interface Draft {
  marks: string;
  isAbsent: boolean;
  remarks: string;
}

const MARK_PATTERN = /^\d{0,4}(\.\d{0,2})?$/;

function draftFrom(detail: AssessmentDetail): Record<string, Draft> {
  return Object.fromEntries(
    detail.students.map((s) => [
      s.studentId,
      { marks: s.marksObtained === null ? '' : String(s.marksObtained), isAbsent: s.isAbsent, remarks: s.remarks },
    ]),
  );
}

/** One assessment: its details, class statistics and the marks-entry sheet. */
export default function AssessmentDetailPage({ role }: { role: 'ADMIN' | 'TEACHER' }) {
  const base = role === 'ADMIN' ? '/admin/marks' : '/teacher/marks';
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [detail, setDetail] = useState<AssessmentDetail | null>(null);
  const [options, setOptions] = useState<MarksOptions | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<'publish' | 'unpublish' | 'delete' | null>(null);
  const [acting, setActing] = useState(false);

  const load = useCallback(() => {
    setError(null);
    marksApi
      .get(id)
      .then((data) => {
        setDetail(data);
        setDrafts(draftFrom(data));
      })
      .catch(setError);
  }, [id]);

  useEffect(load, [load]);
  useEffect(() => {
    marksApi.options().then(setOptions).catch(() => setOptions(null));
  }, []);

  const original = useMemo(() => (detail ? draftFrom(detail) : {}), [detail]);
  const max = detail?.assessment.maxMarks ?? 0;

  const changed = useMemo(
    () =>
      Object.entries(drafts).filter(([sid, d]) => {
        const o = original[sid];
        return !o || o.marks !== d.marks || o.isAbsent !== d.isAbsent || o.remarks !== d.remarks;
      }),
    [drafts, original],
  );

  const invalidIds = useMemo(
    () =>
      new Set(
        Object.entries(drafts)
          .filter(([, d]) => !d.isAbsent && d.marks !== '' && (Number.isNaN(Number(d.marks)) || Number(d.marks) > max))
          .map(([sid]) => sid),
      ),
    [drafts, max],
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!detail) return [];
    if (!q) return detail.students;
    return detail.students.filter((s) => s.name.toLowerCase().includes(q) || s.prn.includes(q) || s.rollNumber.toLowerCase() === q);
  }, [detail, search]);

  const update = (sid: string, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [sid]: { ...d[sid], ...patch } }));

  async function save() {
    if (invalidIds.size) {
      setSaveError(`Some marks are above the maximum of ${max}. Fix the highlighted rows first.`);
      return;
    }
    const entries: MarkEntryInput[] = changed.map(([studentId, d]) => ({
      studentId,
      isAbsent: d.isAbsent,
      marksObtained: d.isAbsent || d.marks === '' ? null : Number(d.marks),
      remarks: d.remarks,
    }));
    setSaving(true);
    setSaveError(null);
    try {
      const result = await marksApi.saveMarks(id, entries);
      showToast(result.message);
      load();
    } catch (err) {
      setSaveError(err instanceof ApiRequestError ? err.message : 'Could not save marks. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function runConfirmed() {
    if (!confirm) return;
    setActing(true);
    try {
      if (confirm === 'delete') {
        const result = await marksApi.remove(id);
        showToast(result.message);
        navigate(base);
        return;
      }
      const result = await marksApi.publish(id, confirm === 'publish');
      showToast(result.message);
      load();
    } catch (err) {
      showToast(err instanceof ApiRequestError ? err.message : 'Something went wrong.', 'error');
    } finally {
      setActing(false);
      setConfirm(null);
    }
  }

  if (error) return <LoadErrorPanel error={error} onRetry={load} />;
  if (!detail) return <SkeletonBlock className="h-96" />;

  const { assessment: a, students } = detail;
  const stats = a.stats;

  return (
    <div className="flex flex-col gap-6 pb-20">
      <div>
        <Link to={base} className="inline-flex items-center gap-1 text-sm font-semibold text-navy hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" /> All assessments
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-navy">{a.title}</h1>
              <PublishBadge published={a.isPublished} />
            </div>
            <p className="mt-1 text-sm text-muted">
              {a.subject.name} ({a.subject.code}) · {a.typeLabel} · {a.departmentLabel}, {a.yearLabel}, {a.divisionLabel}
              {a.examDate ? ` · ${formatDay(a.examDate)}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <Pencil aria-hidden="true" className="size-4" /> Edit
            </Button>
            {a.isPublished ? (
              <Button variant="secondary" onClick={() => setConfirm('unpublish')}>
                <EyeOff aria-hidden="true" className="size-4" /> Unpublish
              </Button>
            ) : (
              <Button onClick={() => setConfirm('publish')} disabled={changed.length > 0}>
                <Eye aria-hidden="true" className="size-4" /> Publish
              </Button>
            )}
            <Button variant="ghost" className="text-danger hover:bg-danger-50" onClick={() => setConfirm('delete')}>
              <Trash2 aria-hidden="true" className="size-4" /> Delete
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatTile label="Out of" value={a.maxMarks} />
        <StatTile label="Entered" value={`${stats?.entered ?? 0}/${students.length}`} hint={stats?.absent ? `${stats.absent} absent` : undefined} />
        <StatTile label="Average" value={formatMark(stats?.average ?? null)} />
        <StatTile label="Highest" value={formatMark(stats?.highest ?? null)} />
        <StatTile label="Lowest" value={formatMark(stats?.lowest ?? null)} />
      </div>

      {!a.isPublished && (
        <Alert tone="info">Students can’t see these marks until you publish them. Students with an entry are notified on publish.</Alert>
      )}

      <section className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <h2 className="text-base font-semibold text-navy">Marks sheet · {students.length} students</h2>
          <label className="flex min-h-10 items-center gap-2 rounded-[--radius-field] border border-line-strong px-3 focus-within:border-navy">
            <Search aria-hidden="true" className="size-4 text-muted" />
            <span className="sr-only">Search students</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, PRN or roll no."
              className="w-48 bg-transparent text-sm text-ink outline-none placeholder:text-muted/70"
            />
          </label>
        </div>

        {students.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-muted">No active students are enrolled in this class.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-semibold">Roll</th>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Marks / {a.maxMarks}</th>
                  <th className="px-4 py-3 font-semibold">Absent</th>
                  <th className="hidden px-4 py-3 font-semibold sm:table-cell">Remarks</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((s) => {
                  const d = drafts[s.studentId];
                  if (!d) return null;
                  const invalid = invalidIds.has(s.studentId);
                  return (
                    <tr key={s.studentId} className="border-b border-line last:border-0">
                      <td className="px-4 py-2 tabular-nums text-ink">{s.rollNumber}</td>
                      <td className="px-4 py-2">
                        <p className="font-medium text-ink">{s.name}</p>
                        <p className="font-mono text-xs text-muted">
                          {s.prn}
                          {s.enrollmentStatus !== 'ACTIVE' && ' · inactive'}
                        </p>
                      </td>
                      <td className="px-4 py-2">
                        <input
                          aria-label={`Marks for ${s.name}`}
                          inputMode="decimal"
                          value={d.isAbsent ? '' : d.marks}
                          disabled={d.isAbsent}
                          placeholder={d.isAbsent ? 'AB' : '—'}
                          onChange={(e) => MARK_PATTERN.test(e.target.value) && update(s.studentId, { marks: e.target.value })}
                          className={cn(
                            'min-h-10 w-20 rounded-[--radius-field] border bg-surface px-2 text-right tabular-nums text-ink outline-none focus:border-navy disabled:bg-canvas',
                            invalid ? 'border-danger' : 'border-line-strong',
                          )}
                        />
                        {invalid && <p className="mt-1 text-xs text-danger">Max {a.maxMarks}</p>}
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="checkbox"
                          aria-label={`${s.name} was absent`}
                          checked={d.isAbsent}
                          onChange={(e) => update(s.studentId, { isAbsent: e.target.checked })}
                          className="size-4 accent-[var(--color-navy)]"
                        />
                      </td>
                      <td className="hidden px-4 py-2 sm:table-cell">
                        <input
                          aria-label={`Remarks for ${s.name}`}
                          value={d.remarks}
                          maxLength={200}
                          onChange={(e) => update(s.studentId, { remarks: e.target.value })}
                          className="min-h-10 w-full min-w-40 rounded-[--radius-field] border border-line-strong bg-surface px-2 text-ink outline-none focus:border-navy"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {changed.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink">
              {changed.length} unsaved change{changed.length === 1 ? '' : 's'}
              {saveError && <span className="ml-2 font-medium text-danger">{saveError}</span>}
            </p>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => { setDrafts(original); setSaveError(null); }}>
                Discard
              </Button>
              <Button onClick={save} isLoading={saving} loadingLabel="Saving…">
                Save marks
              </Button>
            </div>
          </div>
        </div>
      )}

      <AssessmentFormDrawer
        isOpen={editing}
        onClose={() => setEditing(false)}
        options={options}
        editing={a}
        onSaved={(_, message) => {
          setEditing(false);
          showToast(message);
          load();
        }}
      />

      <ConfirmDialog
        isOpen={confirm !== null}
        title={confirm === 'delete' ? 'Delete this assessment?' : confirm === 'publish' ? 'Publish marks?' : 'Unpublish marks?'}
        description={
          confirm === 'delete'
            ? 'The assessment and every mark entered in it will be permanently removed.'
            : confirm === 'publish'
              ? 'Students in this class will see their marks, and those with an entry will be notified.'
              : 'Students will no longer see these marks until you publish again.'
        }
        confirmLabel={confirm === 'delete' ? 'Delete' : confirm === 'publish' ? 'Publish' : 'Unpublish'}
        confirmVariant={confirm === 'delete' ? 'danger' : 'primary'}
        isConfirming={acting}
        onConfirm={runConfirmed}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
