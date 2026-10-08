import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, RefreshCw, UserX } from 'lucide-react';
import { AddStudentForm, EditStudentForm } from '@/components/students/StudentForm';
import { StudentFilters } from '@/components/students/StudentFilters';
import { StudentStats } from '@/components/students/StudentStats';
import { StudentTable, StudentTableSkeleton } from '@/components/students/StudentTable';
import { TemporaryPasswordDialog } from '@/components/students/TemporaryPasswordDialog';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/hooks/useToast';
import { studentApi } from '@/lib/studentApi';
import type {
  CreateStudentResponse,
  Student,
  StudentListQuery,
  StudentListResult,
  StudentOptions,
  StudentStats as StudentStatsData,
} from '@/types/student';

const DEFAULT_QUERY: StudentListQuery = {
  sortBy: 'name',
  sortDir: 'asc',
  page: 1,
  pageSize: 10,
};

type DrawerState = { mode: 'add' } | { mode: 'edit'; student: Student } | null;

export default function StudentsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [options, setOptions] = useState<StudentOptions | null>(null);
  const [stats, setStats] = useState<StudentStatsData | null>(null);
  const [query, setQuery] = useState<StudentListQuery>(DEFAULT_QUERY);
  const [result, setResult] = useState<StudentListResult | null>(null);
  const [listStatus, setListStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [statusTarget, setStatusTarget] = useState<Student | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [tempPasswordInfo, setTempPasswordInfo] = useState<{
    personName: string;
    email: string;
    temporaryPassword: string;
  } | null>(null);

  const requestIdRef = useRef(0);

  const refreshStats = useCallback(() => {
    studentApi
      .getStats()
      .then(setStats)
      .catch(() => {
        // The stats strip is a convenience; a failure there shouldn't block the page.
      });
  }, []);

  const fetchStudents = useCallback((activeQuery: StudentListQuery) => {
    const requestId = ++requestIdRef.current;
    setListStatus('loading');

    studentApi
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
    studentApi.getOptions().then(setOptions).catch(() => setOptions(null));
    refreshStats();
  }, [refreshStats]);

  useEffect(() => {
    fetchStudents(query);
  }, [query, fetchStudents]);

  const patchQuery = (patch: Partial<StudentListQuery>) =>
    setQuery((current) => ({ ...current, ...patch }));

  const closeDrawer = () => setDrawer(null);

  const handleCreated = (result: CreateStudentResponse) => {
    closeDrawer();
    showToast(result.message, 'success');
    setTempPasswordInfo({
      personName: result.student.user.name,
      email: result.student.user.email,
      temporaryPassword: result.temporaryPassword,
    });
    fetchStudents(query);
    refreshStats();
  };

  const handleUpdated = (message: string) => {
    closeDrawer();
    showToast(message, 'success');
    fetchStudents(query);
    refreshStats();
  };

  const confirmStatusChange = async () => {
    if (!statusTarget) return;
    const nextStatus = statusTarget.enrollmentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

    setIsTogglingStatus(true);
    try {
      const { message } = await studentApi.setStatus(statusTarget.id, nextStatus);
      showToast(message, 'success');
      setStatusTarget(null);
      fetchStudents(query);
      refreshStats();
    } catch {
      showToast('Could not update the student status. Please try again.', 'error');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  const hasActiveFilters = Boolean(
    query.search || query.department || query.year || query.division || query.status,
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy">Student Management</h1>
          <p className="mt-1 text-sm text-muted">
            Manage student records, enrollment details and academic information.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDrawer({ mode: 'add' })}
          disabled={!options}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[--radius-field] border border-navy bg-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Plus aria-hidden="true" className="size-4" />
          Add Student
        </button>
      </div>

      {stats && <StudentStats stats={stats} />}

      <div className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
        <StudentFilters query={query} options={options} onChange={patchQuery} />

        {listStatus === 'loading' && <StudentTableSkeleton />}

        {listStatus === 'error' && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-danger-50">
              <UserX aria-hidden="true" className="size-6 text-danger" />
            </span>
            <p className="font-semibold text-ink">Unable to load students.</p>
            <button
              type="button"
              onClick={() => fetchStudents(query)}
              className="inline-flex items-center gap-2 rounded-[--radius-field] border border-line-strong px-4 py-2 text-sm font-semibold text-navy transition-colors hover:bg-navy-50"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Try Again
            </button>
          </div>
        )}

        {listStatus === 'ready' && result && result.students.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-navy-50">
              <UserX aria-hidden="true" className="size-6 text-navy" />
            </span>
            <p className="font-semibold text-ink">No Students Found</p>
            <p className="max-w-xs text-sm text-muted">
              {hasActiveFilters
                ? 'Try changing your filters or add a new student.'
                : 'Get started by adding your first student record.'}
            </p>
            <button
              type="button"
              onClick={() => setDrawer({ mode: 'add' })}
              className="mt-1 inline-flex items-center gap-2 rounded-[--radius-field] border border-navy bg-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-navy-700"
            >
              <Plus aria-hidden="true" className="size-4" />
              Add Student
            </button>
          </div>
        )}

        {listStatus === 'ready' && result && result.students.length > 0 && options && (
          <>
            <StudentTable
              students={result.students}
              options={options}
              onView={(student) => navigate(`/admin/students/${student.id}`)}
              onEdit={(student) => setDrawer({ mode: 'edit', student })}
              onToggleStatus={(student) => setStatusTarget(student)}
            />

            <Pagination
              page={result.pagination.page}
              pageSize={result.pagination.pageSize}
              total={result.pagination.total}
              totalPages={result.pagination.totalPages}
              onPageChange={(page) => patchQuery({ page })}
            />
          </>
        )}
      </div>

      <Drawer
        isOpen={drawer !== null}
        onClose={closeDrawer}
        title={drawer?.mode === 'edit' ? 'Edit Student' : 'Add Student'}
        description={
          drawer?.mode === 'edit'
            ? 'Update this student’s academic and contact details.'
            : 'Create a new student record and sign-in account.'
        }
      >
        {drawer?.mode === 'add' && options && (
          <AddStudentForm options={options} onCancel={closeDrawer} onCreated={handleCreated} />
        )}
        {drawer?.mode === 'edit' && options && (
          <EditStudentForm
            student={drawer.student}
            options={options}
            onCancel={closeDrawer}
            onUpdated={(result) => handleUpdated(result.message)}
          />
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={statusTarget !== null}
        title={statusTarget?.enrollmentStatus === 'ACTIVE' ? 'Deactivate Student?' : 'Reactivate Student?'}
        description={
          statusTarget?.enrollmentStatus === 'ACTIVE' ? (
            <>
              <strong className="font-semibold text-ink">{statusTarget?.user.name}</strong> will no
              longer be considered an active student. They will keep their historical records but
              will be marked inactive.
            </>
          ) : (
            <>
              <strong className="font-semibold text-ink">{statusTarget?.user.name}</strong> will be
              marked active again and regain access to their account.
            </>
          )
        }
        confirmLabel={statusTarget?.enrollmentStatus === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
        confirmVariant={statusTarget?.enrollmentStatus === 'ACTIVE' ? 'danger' : 'primary'}
        isConfirming={isTogglingStatus}
        onConfirm={confirmStatusChange}
        onCancel={() => setStatusTarget(null)}
      />

      {tempPasswordInfo && (
        <TemporaryPasswordDialog
          personName={tempPasswordInfo.personName}
          email={tempPasswordInfo.email}
          temporaryPassword={tempPasswordInfo.temporaryPassword}
          onClose={() => setTempPasswordInfo(null)}
        />
      )}
    </div>
  );
}
