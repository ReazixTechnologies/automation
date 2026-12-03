import { useCallback, useEffect, useState } from 'react';
import { ClipboardPen } from 'lucide-react';
import { StatTile } from '@/components/marks/MarksBits';
import { formatMark, percentTone } from '@/lib/marksFormat';
import { LoadErrorPanel, SkeletonBlock } from '@/components/student-attendance/AttendanceBits';
import { formatDay } from '@/lib/attendanceFormat';
import { cn } from '@/lib/cn';
import { marksApi } from '@/lib/marksApi';
import type { MyMarks } from '@/types/marks';

/** The signed-in student's published marks, grouped by subject. */
export default function StudentMarksPage() {
  const [data, setData] = useState<MyMarks | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    setError(null);
    marksApi.mine().then(setData).catch(setError);
  }, []);
  useEffect(load, [load]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">My Marks</h1>
        <p className="mt-1 text-sm text-muted">Marks your teachers have published, by subject.</p>
      </div>

      {error ? (
        <LoadErrorPanel error={error} onRetry={load} />
      ) : !data ? (
        <SkeletonBlock className="h-72" />
      ) : data.subjects.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[--radius-card] border border-line bg-surface px-6 py-14 text-center">
          <ClipboardPen aria-hidden="true" className="size-7 text-navy" />
          <p className="text-sm text-muted">No marks have been published yet.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <StatTile
              label="Overall"
              value={<span className={percentTone(data.overall.percentage)}>{data.overall.percentage === null ? '—' : `${data.overall.percentage}%`}</span>}
              hint={`${formatMark(data.overall.totalObtained)} of ${data.overall.totalMax}`}
            />
            <StatTile label="Subjects" value={data.subjects.length} />
            <StatTile label="Assessments" value={data.overall.assessmentCount} />
          </div>

          {data.subjects.map((group) => (
            <section key={group.subject.id} className="overflow-hidden rounded-[--radius-card] border border-line bg-surface">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
                <div>
                  <h2 className="text-base font-semibold text-navy">{group.subject.name}</h2>
                  <p className="font-mono text-xs text-muted">
                    {group.subject.code} · Semester {group.subject.semester}
                  </p>
                </div>
                <div className="text-right">
                  <p className={cn('text-xl font-bold tabular-nums', percentTone(group.percentage))}>
                    {group.percentage === null ? '—' : `${group.percentage}%`}
                  </p>
                  <p className="text-xs text-muted">
                    {formatMark(group.totalObtained)} / {group.totalMax}
                  </p>
                </div>
              </header>
              <ul className="divide-y divide-line">
                {group.assessments.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{a.title}</p>
                      <p className="text-xs text-muted">
                        {a.typeLabel}
                        {a.examDate ? ` · ${formatDay(a.examDate)}` : ''}
                        {a.classAverage !== null ? ` · Class avg ${formatMark(a.classAverage)}` : ''}
                        {a.classHighest !== null ? ` · Highest ${formatMark(a.classHighest)}` : ''}
                      </p>
                      {a.remarks && <p className="mt-1 text-xs text-ink">“{a.remarks}”</p>}
                    </div>
                    <div className="text-right">
                      {a.status === 'SCORED' ? (
                        <>
                          <p className="text-lg font-bold tabular-nums text-ink">
                            {formatMark(a.marksObtained)}
                            <span className="text-sm font-medium text-muted"> / {a.maxMarks}</span>
                          </p>
                          <p className={cn('text-xs font-semibold', percentTone(a.percentage))}>{a.percentage}%</p>
                        </>
                      ) : a.status === 'ABSENT' ? (
                        <span className="inline-flex rounded-full bg-danger-50 px-2.5 py-1 text-xs font-semibold text-danger">Absent</span>
                      ) : (
                        <span className="inline-flex rounded-full bg-canvas px-2.5 py-1 text-xs font-semibold text-muted">Not entered</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
