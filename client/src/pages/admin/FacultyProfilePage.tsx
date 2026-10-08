import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Clock, GraduationCap, Mail, Pencil, Phone, RefreshCw } from 'lucide-react';
import { EditFacultyForm } from '@/components/faculty/FacultyForm';
import { RecordStatusBadge } from '@/components/academic/RecordStatusBadge';
import { SourceBadge } from '@/components/academic/SourceBadge';
import { StudentAvatar } from '@/components/students/StudentAvatar';
import { WeeklyGrid } from '@/components/timetable/WeeklyGrid';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { useToast } from '@/hooks/useToast';
import { facultyApi } from '@/lib/facultyApi';
import { timetableApi } from '@/lib/timetableApi';
import type { Faculty, FacultyAssignmentSummary, FacultyOptions } from '@/types/academic';
import type { TimetableEntry } from '@/types/timetable';

interface DetailRowProps {
  icon: typeof Mail;
  label: string;
  value: string;
}

function DetailRow({ icon: Icon, label, value }: DetailRowProps) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[--radius-field] bg-navy-50 text-navy">
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted">{label}</p>
        <p className="break-words text-sm font-semibold text-ink">{value}</p>
      </div>
    </div>
  );
}

export default function FacultyProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();

  const [faculty, setFaculty] = useState<Faculty | null>(null);
  const [assignments, setAssignments] = useState<FacultyAssignmentSummary[]>([]);
  const [options, setOptions] = useState<FacultyOptions | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [timetableEntries, setTimetableEntries] = useState<TimetableEntry[] | null>(null);

  const load = useCallback(() => {
    if (!id) return;
    setStatus('loading');
    Promise.all([facultyApi.getById(id), facultyApi.getOptions()])
      .then(([profile, loadedOptions]) => {
        setFaculty(profile.faculty);
        setAssignments(profile.assignments);
        setOptions(loadedOptions);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
    timetableApi
      .list({ teacherId: id, page: 1, pageSize: 100 })
      .then((data) => setTimetableEntries(data.timetable))
      .catch(() => setTimetableEntries([]));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmStatusChange = async () => {
    if (!faculty) return;
    const nextStatus = faculty.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setIsTogglingStatus(true);
    try {
      const { faculty: updated, message } = await facultyApi.setStatus(faculty.id, nextStatus);
      setFaculty(updated);
      showToast(message, 'success');
      setIsConfirmOpen(false);
    } catch {
      showToast('Could not update the faculty status. Please try again.', 'error');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-[--radius-card] border border-line bg-surface py-24 text-muted">
        Loading faculty profile…
      </div>
    );
  }

  if (status === 'error' || !faculty) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface py-16 text-center">
        <p className="font-semibold text-ink">Unable to load this faculty member.</p>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-2 rounded-[--radius-field] border border-line-strong px-4 py-2 text-sm font-semibold text-navy transition-colors hover:bg-navy-50"
        >
          <RefreshCw aria-hidden="true" className="size-4" />
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Link to="/admin/faculty" className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-navy underline-offset-4 hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to Faculty Management
      </Link>

      <div className="rounded-[--radius-card] border border-line bg-surface p-6 sm:p-8">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <StudentAvatar name={faculty.user.name} photoUrl={faculty.profilePhoto} size="lg" />
            <div>
              <h1 className="text-xl font-bold text-navy sm:text-2xl">{faculty.user.name}</h1>
              <p className="mt-1 text-sm text-muted">
                {faculty.department.name} · {faculty.designation}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <RecordStatusBadge status={faculty.status} />
                <SourceBadge source={faculty.source} sourceUrl={faculty.sourceUrl} />
              </div>
            </div>
          </div>

          <div className="flex w-full gap-2 sm:w-auto">
            <button
              type="button"
              onClick={() => setIsEditOpen(true)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-[--radius-field] border border-line-strong px-4 py-2.5 text-sm font-semibold text-navy transition-colors hover:bg-navy-50 sm:flex-none"
            >
              <Pencil aria-hidden="true" className="size-4" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setIsConfirmOpen(true)}
              className={
                'inline-flex flex-1 items-center justify-center gap-2 rounded-[--radius-field] border px-4 py-2.5 text-sm font-semibold transition-colors sm:flex-none ' +
                (faculty.status === 'ACTIVE' ? 'border-danger/30 text-danger hover:bg-danger-50' : 'border-success/30 text-success hover:bg-success-50')
              }
            >
              {faculty.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
            </button>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <DetailRow icon={Mail} label="Email" value={faculty.user.email} />
          <DetailRow icon={Phone} label="Mobile" value={faculty.mobile ?? 'Not published'} />
          <DetailRow icon={GraduationCap} label="Employee ID" value={faculty.employeeId} />
          <DetailRow icon={GraduationCap} label="Qualification" value={faculty.qualification} />
          <DetailRow icon={BookOpen} label="Area of Expertise" value={faculty.specialization ?? 'Not published'} />
          <DetailRow icon={Clock} label="Experience" value={faculty.experience ?? 'Not published'} />
        </div>

        <div className="mt-8 border-t border-line pt-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-navy">Subject Assignments</h2>

          {assignments.length === 0 ? (
            <div className="mt-3 rounded-[--radius-field] border border-dashed border-line-strong bg-canvas p-5">
              <p className="text-sm font-semibold text-ink">Faculty assignment not published</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                RCPIT has not published which subjects this faculty member currently teaches. An admin can assign
                subjects from Faculty Subject Assignments once the real allocation is known.
              </p>
            </div>
          ) : (
            <div className="mt-3 flex flex-col divide-y divide-line rounded-[--radius-field] border border-line">
              {assignments.map((assignment) => (
                <div key={assignment.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{assignment.subject.name}</p>
                    <p className="text-xs text-muted">
                      {assignment.subject.code} · {assignment.academicSession.label}
                    </p>
                  </div>
                  <RecordStatusBadge status={assignment.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-8 border-t border-line pt-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-navy">Timetable</h2>
          {timetableEntries === null ? (
            <p className="mt-3 text-sm text-muted">Loading timetable…</p>
          ) : timetableEntries.length === 0 ? (
            <div className="mt-3 rounded-[--radius-field] border border-dashed border-line-strong bg-canvas p-5">
              <p className="text-sm font-semibold text-ink">No classes scheduled</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                This faculty member has no active timetable entries yet. Assign classes from the Timetable page.
              </p>
            </div>
          ) : (
            <div className="mt-3">
              <WeeklyGrid entries={timetableEntries} showContext />
            </div>
          )}
        </div>
      </div>

      <Drawer isOpen={isEditOpen} onClose={() => setIsEditOpen(false)} title="Edit Faculty" description="Update this faculty member’s details.">
        {options && (
          <EditFacultyForm
            faculty={faculty}
            options={options}
            onCancel={() => setIsEditOpen(false)}
            onUpdated={(result) => {
              setFaculty(result.faculty);
              setIsEditOpen(false);
              showToast(result.message, 'success');
            }}
          />
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        title={faculty.status === 'ACTIVE' ? 'Deactivate Faculty?' : 'Reactivate Faculty?'}
        description={
          faculty.status === 'ACTIVE'
            ? 'This faculty member will no longer be active in the system.'
            : 'This faculty member will be marked active again and regain access to their account.'
        }
        confirmLabel={faculty.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
        confirmVariant={faculty.status === 'ACTIVE' ? 'danger' : 'primary'}
        isConfirming={isTogglingStatus}
        onConfirm={confirmStatusChange}
        onCancel={() => setIsConfirmOpen(false)}
      />
    </div>
  );
}
