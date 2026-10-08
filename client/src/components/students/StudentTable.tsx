import { StudentActionMenu } from '@/components/students/StudentActionMenu';
import { StudentAvatar } from '@/components/students/StudentAvatar';
import { StudentStatusBadge } from '@/components/students/StudentStatusBadge';
import type { Student, StudentOption, StudentOptions } from '@/types/student';

interface StudentTableProps {
  students: Student[];
  options: StudentOptions | null;
  onView: (student: Student) => void;
  onEdit: (student: Student) => void;
  onToggleStatus: (student: Student) => void;
}

function labelFor<T extends string>(list: StudentOption<T>[] | undefined, value: T): string {
  return list?.find((option) => option.value === value)?.label ?? value;
}

const COLUMN_COUNT = 9;

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 6 }).map((_, index) => (
        <tr key={index} className="animate-pulse border-b border-line last:border-0">
          {Array.from({ length: COLUMN_COUNT }).map((__, cell) => (
            <td key={cell} className="px-4 py-3.5">
              <div className="h-4 rounded bg-line" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function StudentTable({ students, options, onView, onEdit, onToggleStatus }: StudentTableProps) {
  return (
    <>
      {/* Desktop / tablet table — horizontally scrollable rather than overflowing the page (spec §32). */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[860px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-canvas text-left text-xs font-semibold uppercase tracking-wide text-muted">
              <th className="px-4 py-3 font-semibold">Student</th>
              <th className="px-4 py-3 font-semibold">PRN</th>
              <th className="px-4 py-3 font-semibold">Roll No.</th>
              <th className="px-4 py-3 font-semibold">Department</th>
              <th className="px-4 py-3 font-semibold">Year</th>
              <th className="px-4 py-3 font-semibold">Division</th>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => (
              <tr key={student.id} className="border-b border-line last:border-0 hover:bg-canvas/60">
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onView(student)}
                    className="flex items-center gap-3 text-left"
                  >
                    <StudentAvatar name={student.user.name} photoUrl={student.profilePhoto} size="sm" />
                    <span className="font-semibold text-ink hover:text-navy hover:underline">
                      {student.user.name}
                    </span>
                  </button>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-ink">{student.prn}</td>
                <td className="px-4 py-3 text-ink">{student.rollNumber}</td>
                <td className="px-4 py-3 text-ink">{labelFor(options?.departments, student.department)}</td>
                <td className="px-4 py-3 text-ink">{labelFor(options?.years, student.year)}</td>
                <td className="px-4 py-3 text-ink">{student.division}</td>
                <td className="max-w-[200px] truncate px-4 py-3 text-muted">{student.user.email}</td>
                <td className="px-4 py-3">
                  <StudentStatusBadge status={student.enrollmentStatus} />
                </td>
                <td className="px-4 py-3 text-right">
                  <StudentActionMenu
                    status={student.enrollmentStatus}
                    onView={() => onView(student)}
                    onEdit={() => onEdit(student)}
                    onToggleStatus={() => onToggleStatus(student)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile — cards instead of a cramped table (spec §11, §32). */}
      <div className="flex flex-col divide-y divide-line sm:hidden">
        {students.map((student) => (
          <div key={student.id} className="flex items-start gap-3 p-4">
            <button type="button" onClick={() => onView(student)} className="shrink-0">
              <StudentAvatar name={student.user.name} photoUrl={student.profilePhoto} />
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <button type="button" onClick={() => onView(student)} className="text-left">
                  <p className="font-semibold text-ink">{student.user.name}</p>
                </button>
                <StudentActionMenu
                  status={student.enrollmentStatus}
                  onView={() => onView(student)}
                  onEdit={() => onEdit(student)}
                  onToggleStatus={() => onToggleStatus(student)}
                />
              </div>

              <p className="mt-0.5 text-xs text-muted">
                {student.prn} · Roll {student.rollNumber}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {labelFor(options?.departments, student.department)} · {labelFor(options?.years, student.year)} · Div {student.division}
              </p>

              <div className="mt-2">
                <StudentStatusBadge status={student.enrollmentStatus} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export function StudentTableSkeleton() {
  return (
    <>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[860px] border-collapse text-sm">
          <tbody>
            <SkeletonRows />
          </tbody>
        </table>
      </div>

      <div className="flex flex-col divide-y divide-line sm:hidden">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="flex animate-pulse items-center gap-3 p-4">
            <div className="size-11 shrink-0 rounded-full bg-line" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 rounded bg-line" />
              <div className="h-3 w-1/2 rounded bg-line" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
