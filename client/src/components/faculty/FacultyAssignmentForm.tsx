import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { academicSessionApi, subjectApi } from '@/lib/academicApi';
import { ApiRequestError } from '@/lib/api';
import { facultyApi, facultyAssignmentApi, type FacultyAssignmentFormValues } from '@/lib/facultyApi';
import type { AcademicSession, Faculty, FacultyAssignment, Subject } from '@/types/academic';

const assignmentFormSchema = z.object({
  teacherId: z.string().min(1, 'Please select a faculty member.'),
  subjectId: z.string().min(1, 'Please select a subject.'),
  academicSessionId: z.string().min(1, 'Please select an academic year.'),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

interface FacultyAssignmentFormProps {
  assignment?: FacultyAssignment;
  onCancel: () => void;
  onSaved: (message: string) => void;
}

export function FacultyAssignmentForm({ assignment, onCancel, onSaved }: FacultyAssignmentFormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const [teachers, setTeachers] = useState<Faculty[] | null>(null);
  const [subjects, setSubjects] = useState<Subject[] | null>(null);
  const [academicSessions, setAcademicSessions] = useState<AcademicSession[] | null>(null);
  const isEdit = Boolean(assignment);

  useEffect(() => {
    Promise.all([
      facultyApi.list({ status: 'ACTIVE', sortBy: 'name', sortDir: 'asc', page: 1, pageSize: 50 }),
      subjectApi.listAll(),
      academicSessionApi.listAll(),
    ])
      .then(([t, s, a]) => {
        setTeachers(t.faculty);
        setSubjects(s.subjects);
        setAcademicSessions(a.academicSessions);
      })
      .catch(() => {
        setTeachers([]);
        setSubjects([]);
        setAcademicSessions([]);
      });
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FacultyAssignmentFormValues>({
    resolver: zodResolver(assignmentFormSchema),
    defaultValues: {
      teacherId: assignment?.teacher.id ?? '',
      subjectId: assignment?.subject.id ?? '',
      academicSessionId: assignment?.academicSession.id ?? '',
      status: assignment?.status ?? 'ACTIVE',
    },
  });

  const selectedSubjectId = watch('subjectId');
  const selectedSubject = useMemo(() => (subjects ?? []).find((s) => s.id === selectedSubjectId), [subjects, selectedSubjectId]);

  const isLoadingRefs = !teachers || !subjects || !academicSessions;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = assignment
        ? await facultyAssignmentApi.update(assignment.id, values)
        : await facultyAssignmentApi.create(values);
      onSaved(result.message);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          setError(field as keyof FacultyAssignmentFormValues, { type: 'server', message });
        }
        setFormError(error.message);
        return;
      }
      setFormError('Something went wrong. Please try again.');
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {formError && <Alert tone="error">{formError}</Alert>}

      <Select
        label="Faculty"
        options={(teachers ?? []).map((t) => ({ value: t.id, label: `${t.user.name} (${t.department.name})` }))}
        placeholder={isLoadingRefs ? 'Loading…' : 'Select faculty member'}
        disabled={isLoadingRefs}
        error={errors.teacherId?.message}
        {...register('teacherId')}
      />

      <Select
        label="Subject"
        options={(subjects ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
        placeholder={isLoadingRefs ? 'Loading…' : 'Select subject'}
        disabled={isLoadingRefs}
        error={errors.subjectId?.message}
        {...register('subjectId')}
      />

      {selectedSubject && (
        <div className="grid grid-cols-3 gap-3 rounded-[--radius-field] border border-line-strong bg-canvas px-3 py-2.5 text-xs text-muted">
          <div>
            <p className="font-semibold text-ink">{selectedSubject.department.name}</p>
            <p>Department</p>
          </div>
          <div>
            <p className="font-semibold text-ink">{selectedSubject.course.name}</p>
            <p>Course</p>
          </div>
          <div>
            <p className="font-semibold text-ink">Semester {selectedSubject.semester}</p>
            <p>Semester</p>
          </div>
        </div>
      )}

      <Select
        label="Academic Year"
        options={(academicSessions ?? []).map((s) => ({ value: s.id, label: s.label }))}
        placeholder={isLoadingRefs ? 'Loading…' : 'Select academic year'}
        disabled={isLoadingRefs}
        error={errors.academicSessionId?.message}
        {...register('academicSessionId')}
      />

      <Select label="Status" options={STATUS_OPTIONS} error={errors.status?.message} {...register('status')} />

      <div className="mt-2 flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingLabel={isEdit ? 'Saving…' : 'Assigning…'}>
          {isEdit ? 'Save Changes' : 'Assign Subject'}
        </Button>
      </div>
    </form>
  );
}
