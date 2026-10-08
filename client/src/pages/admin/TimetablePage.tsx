import { useCallback, useEffect, useRef, useState } from 'react';
import { CalendarDays, LayoutGrid, List, Plus, RefreshCw, Search } from 'lucide-react';
import { EntityActionMenu } from '@/components/academic/EntityActionMenu';
import { RecordStatusBadge } from '@/components/academic/RecordStatusBadge';
import { TimetableForm } from '@/components/timetable/TimetableForm';
import { WeeklyGrid } from '@/components/timetable/WeeklyGrid';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { academicSessionApi, courseApi, departmentApi } from '@/lib/academicApi';
import { ApiRequestError } from '@/lib/api';
import { facultyApi } from '@/lib/facultyApi';
import { timetableApi } from '@/lib/timetableApi';
import { useToast } from '@/hooks/useToast';
import type { AcademicSession, Course, Department, Faculty } from '@/types/academic';
import { DAYS_OF_WEEK, DAY_LABELS, type TimetableEntry, type TimetableListQuery, type TimetableListResult } from '@/types/timetable';

const DEFAULT_QUERY: TimetableListQuery = { page: 1, pageSize: 100 };
const SEARCH_DEBOUNCE_MS = 350;
const SEMESTER_OPTIONS = Array.from({ length: 8 }, (_, i) => ({ value: String(i + 1), label: `Semester ${i + 1}` }));
const YEAR_OPTIONS = [
  { value: 'FIRST', label: 'First Year' },
  { value: 'SECOND', label: 'Second Year' },
  { value: 'THIRD', label: 'Third Year' },
  { value: 'FOURTH', label: 'Fourth Year' },
];
const DAY_OPTIONS = DAYS_OF_WEEK.map((day) => ({ value: day, label: DAY_LABELS[day] }));
const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

type DrawerState = { mode: 'add' } | { mode: 'edit'; entry: TimetableEntry } | null;
type ViewMode = 'grid' | 'list';

export default function TimetablePage() {
  const { showToast } = useToast();

  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [academicSessions, setAcademicSessions] = useState<AcademicSession[]>([]);
  const [faculty, setFaculty] = useState<Faculty[]>([]);

  const [query, setQuery] = useState<TimetableListQuery>(DEFAULT_QUERY);
  const [searchDraft, setSearchDraft] = useState('');
  const [result, setResult] = useState<TimetableListResult | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [view, setView] = useState<ViewMode>('grid');

  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [statusTarget, setStatusTarget] = useState<TimetableEntry | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  const requestIdRef = useRef(0);

  const patchQuery = (patch: Partial<TimetableListQuery>) => setQuery((current) => ({ ...current, ...patch }));

  const fetchList = useCallback((activeQuery: TimetableListQuery) => {
    const requestId = ++requestIdRef.current;
    setStatus('loading');
    timetableApi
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
    departmentApi.listAll().then((d) => setDepartments(d.departments)).catch(() => setDepartments([]));
    courseApi.listAll().then((c) => setCourses(c.courses)).catch(() => setCourses([]));
    academicSessionApi.listAll().then((a) => setAcademicSessions(a.academicSessions)).catch(() => setAcademicSessions([]));
    facultyApi
      .list({ status: 'ACTIVE', sortBy: 'name', sortDir: 'asc', page: 1, pageSize: 50 })
      .then((f) => setFaculty(f.faculty))
      .catch(() => setFaculty([]));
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
      const { message } = await timetableApi.setStatus(statusTarget.id, nextStatus);
      showToast(message, 'success');
      setStatusTarget(null);
      fetchList(query);
    } catch (error) {
      // Surfaces the real conflict message when reactivating collides with something scheduled in the meantime.
      const message = error instanceof ApiRequestError ? error.message : 'Could not update the schedule status. Please try again.';
      showToast(message, 'error');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  const coursesForFilter = query.departmentId ? courses.filter((c) => c.department.id === query.departmentId) : courses;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Timetable & Class Scheduling</h1>
          <p className="mt-1 text-sm text-muted">Create and manage academic class schedules.</p>
        </div>
        <button
          type="button"
          onClick={() => setDrawer({ mode: 'add' })}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[--radius-field] border border-navy bg-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
        >
          <Plus aria-hidden="true" className="size-4" />
          Create Schedule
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
              placeholder="Search by subject, faculty, course, division or classroom…"
              aria-label="Search timetable"
              className="min-h-11 w-full bg-transparent py-2 text-sm text-ink outline-none placeholder:text-muted/70"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Select
              label="Academic Year"
              hideLabel
              value={query.academicSessionId ?? ''}
              onChange={(e) => patchQuery({ academicSessionId: e.target.value || undefined, page: 1 })}
              options={academicSessions.map((s) => ({ value: s.id, label: s.label }))}
              placeholder="All academic years"
            />
            <Select
              label="Department"
              hideLabel
              value={query.departmentId ?? ''}
              onChange={(e) => patchQuery({ departmentId: e.target.value || undefined, courseId: undefined, page: 1 })}
              options={departments.map((d) => ({ value: d.id, label: d.name }))}
              placeholder="All departments"
            />
            <Select
              label="Course"
              hideLabel
              value={query.courseId ?? ''}
              onChange={(e) => patchQuery({ courseId: e.target.value || undefined, page: 1 })}
              options={coursesForFilter.map((c) => ({ value: c.id, label: c.name }))}
              placeholder="All courses"
            />
            <Select
              label="Year"
              hideLabel
              value={query.yearOfStudy ?? ''}
              onChange={(e) => patchQuery({ yearOfStudy: (e.target.value || undefined) as TimetableListQuery['yearOfStudy'], page: 1 })}
              options={YEAR_OPTIONS}
              placeholder="All years"
            />
            <Select
              label="Semester"
              hideLabel
              value={query.semester ? String(query.semester) : ''}
              onChange={(e) => patchQuery({ semester: e.target.value ? Number(e.target.value) : undefined, page: 1 })}
              options={SEMESTER_OPTIONS}
              placeholder="All semesters"
            />
            <Select
              label="Faculty"
              hideLabel
              value={query.teacherId ?? ''}
              onChange={(e) => patchQuery({ teacherId: e.target.value || undefined, page: 1 })}
              options={faculty.map((f) => ({ value: f.id, label: f.user.name }))}
              placeholder="All faculty"
            />
            <Select
              label="Day"
              hideLabel
              value={query.day ?? ''}
              onChange={(e) => patchQuery({ day: (e.target.value || undefined) as TimetableListQuery['day'], page: 1 })}
              options={DAY_OPTIONS}
              placeholder="All days"
            />
            <Select
              label="Status"
              hideLabel
              value={query.status ?? ''}
              onChange={(e) => patchQuery({ status: (e.target.value || undefined) as TimetableListQuery['status'], page: 1 })}
              options={STATUS_OPTIONS}
              placeholder="All statuses"
            />

            <div className="col-span-2 flex items-center gap-1 rounded-[--radius-field] border border-line-strong p-1 sm:col-span-1">
              <button
                type="button"
                onClick={() => setView('grid')}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-[calc(var(--radius-field)-4px)] py-1.5 text-xs font-semibold transition-colors ${view === 'grid' ? 'bg-navy text-white' : 'text-ink hover:bg-navy-50'}`}
              >
                <LayoutGrid aria-hidden="true" className="size-3.5" />
                Grid
              </button>
              <button
                type="button"
                onClick={() => setView('list')}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-[calc(var(--radius-field)-4px)] py-1.5 text-xs font-semibold transition-colors ${view === 'list' ? 'bg-navy text-white' : 'text-ink hover:bg-navy-50'}`}
              >
                <List aria-hidden="true" className="size-3.5" />
                List
              </button>
            </div>
          </div>
        </div>

        {status === 'loading' && (
          <div className="flex items-center justify-center px-6 py-16 text-sm text-muted">Loading timetable…</div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <p className="font-semibold text-ink">Unable to load timetable.</p>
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

        {status === 'ready' && result && result.timetable.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-navy-50">
              <CalendarDays aria-hidden="true" className="size-6 text-navy" />
            </span>
            <p className="font-semibold text-ink">No timetable entries yet.</p>
            <button
              type="button"
              onClick={() => setDrawer({ mode: 'add' })}
              className="mt-1 inline-flex items-center gap-2 rounded-[--radius-field] border border-navy bg-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
            >
              <Plus aria-hidden="true" className="size-4" />
              Create Schedule
            </button>
          </div>
        )}

        {status === 'ready' && result && result.timetable.length > 0 && view === 'grid' && (
          <div className="p-4 sm:p-5">
            <WeeklyGrid entries={result.timetable} showContext onSelect={(entry) => setDrawer({ mode: 'edit', entry })} />
          </div>
        )}

        {status === 'ready' && result && result.timetable.length > 0 && view === 'list' && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 font-semibold">Day</th>
                    <th className="px-4 py-3 font-semibold">Time</th>
                    <th className="px-4 py-3 font-semibold">Subject</th>
                    <th className="px-4 py-3 font-semibold">Faculty</th>
                    <th className="px-4 py-3 font-semibold">Division</th>
                    <th className="px-4 py-3 font-semibold">Classroom</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.timetable.map((entry) => (
                    <tr key={entry.id} className="border-b border-line last:border-0 hover:bg-canvas/60">
                      <td className="px-4 py-3 text-ink">{DAY_LABELS[entry.dayOfWeek]}</td>
                      <td className="px-4 py-3 font-mono text-xs text-ink">{entry.startTime}–{entry.endTime}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">{entry.subject.name}</p>
                        <p className="text-xs text-muted">{entry.subject.code}</p>
                      </td>
                      <td className="px-4 py-3 text-ink">
                        {entry.teacher ? entry.teacher.name : <span className="italic text-muted">Not assigned</span>}
                      </td>
                      <td className="px-4 py-3 text-ink">{entry.division ? `Division ${entry.division.name}` : 'All divisions'}</td>
                      <td className="px-4 py-3 text-ink">
                        {entry.classroom ?? <span className="italic text-muted">Not assigned</span>}
                      </td>
                      <td className="px-4 py-3">
                        <RecordStatusBadge status={entry.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <EntityActionMenu
                          status={entry.status}
                          onEdit={() => setDrawer({ mode: 'edit', entry })}
                          onToggleStatus={() => setStatusTarget(entry)}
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
              itemLabel="schedule entries"
            />
          </>
        )}
      </div>

      <Drawer
        isOpen={drawer !== null}
        onClose={closeDrawer}
        title={drawer?.mode === 'edit' ? 'Edit Schedule' : 'Create Schedule'}
        description={
          drawer?.mode === 'edit'
            ? 'Update this class schedule entry.'
            : 'Schedule a class using real academic records — faculty and classroom can be left "Not assigned".'
        }
      >
        {drawer !== null && (
          <TimetableForm entry={drawer.mode === 'edit' ? drawer.entry : undefined} onCancel={closeDrawer} onSaved={handleSaved} />
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={statusTarget !== null}
        title={statusTarget?.status === 'ACTIVE' ? 'Deactivate Schedule?' : 'Reactivate Schedule?'}
        description={
          statusTarget?.status === 'ACTIVE' ? (
            <>
              <strong className="font-semibold text-ink">{statusTarget?.subject.name}</strong> on{' '}
              {statusTarget && DAY_LABELS[statusTarget.dayOfWeek]} {statusTarget?.startTime}–{statusTarget?.endTime} will no
              longer be shown as an active class.
            </>
          ) : (
            <>This schedule entry will be marked active again — any time/faculty/room conflict will be re-checked.</>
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
