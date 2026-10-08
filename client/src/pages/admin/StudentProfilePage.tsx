import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Cake,
  Calendar,
  GraduationCap,
  Layers,
  Mail,
  MapPin,
  Pencil,
  Phone,
  RefreshCw,
  Users2,
} from 'lucide-react';
import { EditStudentForm } from '@/components/students/StudentForm';
import { StudentAvatar } from '@/components/students/StudentAvatar';
import { StudentStatusBadge } from '@/components/students/StudentStatusBadge';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Drawer } from '@/components/ui/Drawer';
import { useToast } from '@/hooks/useToast';
import { studentApi } from '@/lib/studentApi';
import type { Student, StudentOptions } from '@/types/student';

function labelFor<T extends string>(
  list: { value: T; label: string }[] | undefined,
  value: T,
): string {
  return list?.find((option) => option.value === value)?.label ?? value;
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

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

export default function StudentProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();

  const [student, setStudent] = useState<Student | null>(null);
  const [options, setOptions] = useState<StudentOptions | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    setStatus('loading');
    Promise.all([studentApi.getById(id), studentApi.getOptions()])
      .then(([{ student: loaded }, loadedOptions]) => {
        setStudent(loaded);
        setOptions(loadedOptions);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmStatusChange = async () => {
    if (!student) return;
    const nextStatus = student.enrollmentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

    setIsTogglingStatus(true);
    try {
      const { student: updated, message } = await studentApi.setStatus(student.id, nextStatus);
      setStudent(updated);
      showToast(message, 'success');
      setIsConfirmOpen(false);
    } catch {
      showToast('Could not update the student status. Please try again.', 'error');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-[--radius-card] border border-line bg-surface py-24 text-muted">
        Loading student profile…
      </div>
    );
  }

  if (status === 'error' || !student) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface py-16 text-center">
        <p className="font-semibold text-ink">Unable to load this student.</p>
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
      <Link
        to="/admin/students"
        className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-navy underline-offset-4 hover:underline"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Back to Student Management
      </Link>

      <div className="rounded-[--radius-card] border border-line bg-surface p-6 sm:p-8">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <StudentAvatar name={student.user.name} photoUrl={student.profilePhoto} size="lg" />
            <div>
              <h1 className="text-xl font-bold text-navy sm:text-2xl">{student.user.name}</h1>
              <p className="mt-1 text-sm text-muted">
                {labelFor(options?.departments, student.department)} ·{' '}
                {labelFor(options?.years, student.year)} · Division {student.division}
              </p>
              <div className="mt-2">
                <StudentStatusBadge status={student.enrollmentStatus} />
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
                (student.enrollmentStatus === 'ACTIVE'
                  ? 'border-danger/30 text-danger hover:bg-danger-50'
                  : 'border-success/30 text-success hover:bg-success-50')
              }
            >
              {student.enrollmentStatus === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
            </button>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <DetailRow icon={Mail} label="Email" value={student.user.email} />
          <DetailRow icon={Phone} label="Mobile" value={student.mobile} />
          <DetailRow icon={Layers} label="PRN" value={student.prn} />
          <DetailRow icon={Users2} label="Roll No." value={student.rollNumber} />
          <DetailRow icon={Cake} label="Date of Birth" value={formatDate(student.dateOfBirth)} />
          <DetailRow icon={MapPin} label="Address" value={student.address ?? '—'} />
        </div>

        <div className="mt-8 border-t border-line pt-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-navy">Academic Details</h2>
          <div className="mt-4 grid grid-cols-2 gap-5 sm:grid-cols-4">
            <DetailRow
              icon={Layers}
              label="Department"
              value={labelFor(options?.departments, student.department)}
            />
            <DetailRow icon={GraduationCap} label="Course" value={labelFor(options?.courses, student.course)} />
            <DetailRow icon={Calendar} label="Year" value={labelFor(options?.years, student.year)} />
            <DetailRow icon={Users2} label="Division" value={student.division} />
          </div>
        </div>

        <div className="mt-8 border-t border-line pt-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-navy">Attendance</h2>
          <div className="mt-3 rounded-[--radius-field] border border-dashed border-line-strong bg-canvas p-5">
            <p className="text-sm font-semibold text-ink">Not available yet</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Attendance tracking will be enabled once SmartAttend Pro's attendance modules are
              activated.
            </p>
          </div>
        </div>
      </div>

      <Drawer
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title="Edit Student"
        description="Update this student’s academic and contact details."
      >
        {options && (
          <EditStudentForm
            student={student}
            options={options}
            onCancel={() => setIsEditOpen(false)}
            onUpdated={(result) => {
              setStudent(result.student);
              setIsEditOpen(false);
              showToast(result.message, 'success');
            }}
          />
        )}
      </Drawer>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        title={student.enrollmentStatus === 'ACTIVE' ? 'Deactivate Student?' : 'Reactivate Student?'}
        description={
          student.enrollmentStatus === 'ACTIVE'
            ? 'This student will no longer be considered an active student.'
            : 'This student will be marked active again and regain access to their account.'
        }
        confirmLabel={student.enrollmentStatus === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
        confirmVariant={student.enrollmentStatus === 'ACTIVE' ? 'danger' : 'primary'}
        isConfirming={isTogglingStatus}
        onConfirm={confirmStatusChange}
        onCancel={() => setIsConfirmOpen(false)}
      />
    </div>
  );
}
