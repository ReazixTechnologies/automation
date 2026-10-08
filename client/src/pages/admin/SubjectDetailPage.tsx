import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, CalendarClock, ClipboardCheck, Users } from 'lucide-react';
import { RecordStatusBadge } from '@/components/academic/RecordStatusBadge';
import { SourceBadge } from '@/components/academic/SourceBadge';
import { attendanceApi } from '@/lib/adminApi';
import { subjectApi } from '@/lib/academicApi';
import { facultyAssignmentApi } from '@/lib/facultyApi';
import { timetableApi } from '@/lib/timetableApi';
import type { FacultyAssignment, Subject } from '@/types/academic';
import type { AttendanceSessionEntry } from '@/types/admin';
import { DAY_LABELS } from '@/types/timetable';
import type { TimetableEntry } from '@/types/timetable';

const SUBJECT_TYPE_LABELS: Record<Subject['subjectType'], string> = {
  THEORY: 'Theory',
  PRACTICAL: 'Practical',
  TUTORIAL: 'Tutorial',
};

export default function SubjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [subject, setSubject] = useState<Subject | null | undefined>(undefined);
  const [assignments, setAssignments] = useState<FacultyAssignment[] | null>(null);
  const [entries, setEntries] = useState<TimetableEntry[] | null>(null);
  const [sessions, setSessions] = useState<AttendanceSessionEntry[] | null>(null);

  useEffect(() => {
    if (!id) return;
    subjectApi
      .getById(id)
      .then(({ subject }) => setSubject(subject))
      .catch(() => setSubject(null));
    facultyAssignmentApi
      .list({ subjectId: id, page: 1, pageSize: 50 })
      .then((data) => setAssignments(data.assignments))
      .catch(() => setAssignments([]));
    timetableApi
      .list({ subjectId: id, page: 1, pageSize: 50 })
      .then((data) => setEntries(data.timetable))
      .catch(() => setEntries([]));
    attendanceApi
      .listSessions({ subjectId: id, page: 1, pageSize: 50 })
      .then((data) => setSessions(data.sessions))
      .catch(() => setSessions([]));
  }, [id]);

  if (subject === undefined) {
    return <div className="px-6 py-16 text-center text-sm text-muted">Loading subject…</div>;
  }

  if (subject === null) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <p className="font-semibold text-ink">Subject not found.</p>
        <Link to="/admin/subjects" className="text-sm font-semibold text-navy hover:underline">
          Back to Subjects
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link to="/admin/subjects" className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to Subjects
        </Link>
      </div>

      <div className="rounded-[--radius-card] border border-line bg-surface p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex size-11 items-center justify-center rounded-full bg-navy-50 text-navy">
              <BookOpen aria-hidden="true" className="size-6" />
            </span>
            <div>
              <h1 className="text-xl font-bold text-navy">{subject.name}</h1>
              <p className="text-sm text-muted">
                {subject.code} · {subject.department.name} · {subject.course.name} · Sem {subject.semester}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <RecordStatusBadge status={subject.status} />
            <SourceBadge source={subject.source} sourceUrl={subject.sourceUrl} />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 sm:grid-cols-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Type</p>
            <p className="mt-0.5 text-sm text-ink">{SUBJECT_TYPE_LABELS[subject.subjectType]}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Credits</p>
            <p className="mt-0.5 text-sm text-ink">{subject.credits}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Category</p>
            <p className="mt-0.5 text-sm text-ink">{subject.courseCategory ?? 'Not published'}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Teaching Scheme</p>
            <p className="mt-0.5 text-sm text-ink">{subject.teachingScheme ?? 'Not published'}</p>
          </div>
        </div>
      </div>

      <div className="rounded-[--radius-card] border border-line bg-surface p-5">
        <div className="flex items-center gap-2 text-navy">
          <Users aria-hidden="true" className="size-4" />
          <h2 className="text-sm font-bold uppercase tracking-wide">Assigned Faculty</h2>
        </div>
        {assignments === null && <p className="mt-3 text-sm text-muted">Loading…</p>}
        {assignments !== null && assignments.length === 0 && (
          <p className="mt-3 text-sm text-muted">No faculty currently assigned to this subject.</p>
        )}
        {assignments !== null && assignments.length > 0 && (
          <div className="mt-3 flex flex-col divide-y divide-line">
            {assignments.map((assignment) => (
              <div key={assignment.id} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                <div>
                  <p className="text-sm font-semibold text-ink">{assignment.teacher.name}</p>
                  <p className="text-xs text-muted">
                    {assignment.teacher.department.name} · {assignment.academicSession.label}
                  </p>
                </div>
                <RecordStatusBadge status={assignment.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-[--radius-card] border border-line bg-surface p-5">
        <div className="flex items-center gap-2 text-navy">
          <CalendarClock aria-hidden="true" className="size-4" />
          <h2 className="text-sm font-bold uppercase tracking-wide">Timetable Entries</h2>
        </div>
        {entries === null && <p className="mt-3 text-sm text-muted">Loading…</p>}
        {entries !== null && entries.length === 0 && (
          <p className="mt-3 text-sm text-muted">No timetable entries scheduled for this subject.</p>
        )}
        {entries !== null && entries.length > 0 && (
          <div className="mt-3 flex flex-col divide-y divide-line">
            {entries.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {DAY_LABELS[entry.dayOfWeek]} · {entry.startTime}–{entry.endTime}
                  </p>
                  <p className="text-xs text-muted">
                    {entry.division?.name ?? 'No division'} · {entry.teacher?.name ?? 'No teacher assigned'} ·{' '}
                    {entry.classroom ?? 'Not assigned'}
                  </p>
                </div>
                <RecordStatusBadge status={entry.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-[--radius-card] border border-line bg-surface p-5">
        <div className="flex items-center gap-2 text-navy">
          <ClipboardCheck aria-hidden="true" className="size-4" />
          <h2 className="text-sm font-bold uppercase tracking-wide">Attendance Sessions</h2>
        </div>
        {sessions === null && <p className="mt-3 text-sm text-muted">Loading…</p>}
        {sessions !== null && sessions.length === 0 && (
          <p className="mt-3 text-sm text-muted">No attendance sessions recorded for this subject yet.</p>
        )}
        {sessions !== null && sessions.length > 0 && (
          <div className="mt-3 flex flex-col divide-y divide-line">
            {sessions.map((session) => (
              <div key={session.id} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {new Date(session.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                  <p className="text-xs text-muted">
                    {session.startTime}–{session.endTime} · {session.presentCount} present
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
