import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { ApiRequestError } from '@/lib/api';
import { academicSessionApi, courseApi, divisionApi, type DivisionFormValues } from '@/lib/academicApi';
import type { AcademicSession, Course, Division } from '@/types/academic';

const divisionFormSchema = z.object({
  name: z.string().trim().toUpperCase().min(1, 'Division name is required.').max(10),
  courseId: z.string().min(1, 'Please select a course.'),
  yearOfStudy: z.enum(['FIRST', 'SECOND', 'THIRD', 'FOURTH']),
  academicSessionId: z.string().min(1, 'Please select an academic year.'),
  capacity: z.union([z.coerce.number().int().min(1).max(500), z.literal('')]).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

const YEAR_OPTIONS = [
  { value: 'FIRST', label: 'First Year' },
  { value: 'SECOND', label: 'Second Year' },
  { value: 'THIRD', label: 'Third Year' },
  { value: 'FOURTH', label: 'Fourth Year' },
];
const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

interface DivisionFormProps {
  division?: Division;
  onCancel: () => void;
  onSaved: (message: string) => void;
}

export function DivisionForm({ division, onCancel, onSaved }: DivisionFormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [academicSessions, setAcademicSessions] = useState<AcademicSession[] | null>(null);
  const isEdit = Boolean(division);

  useEffect(() => {
    Promise.all([courseApi.listAll(), academicSessionApi.listAll()])
      .then(([c, s]) => {
        setCourses(c.courses);
        setAcademicSessions(s.academicSessions);
      })
      .catch(() => {
        setCourses([]);
        setAcademicSessions([]);
      });
  }, []);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DivisionFormValues>({
    resolver: zodResolver(divisionFormSchema),
    defaultValues: {
      name: division?.name ?? '',
      courseId: division?.course.id ?? '',
      yearOfStudy: division?.yearOfStudy ?? 'FIRST',
      academicSessionId: division?.academicSession.id ?? '',
      capacity: division?.capacity ?? undefined,
      status: division?.status ?? 'ACTIVE',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = division ? await divisionApi.update(division.id, values) : await divisionApi.create(values);
      onSaved(result.message);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          setError(field as keyof DivisionFormValues, { type: 'server', message });
        }
        setFormError(error.message);
        return;
      }
      setFormError('Something went wrong. Please try again.');
    }
  });

  const loadingRefs = !courses || !academicSessions;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {formError && <Alert tone="error">{formError}</Alert>}

      <TextField label="Division Name" placeholder="e.g. A" error={errors.name?.message} {...register('name')} />

      <Select
        label="Course"
        options={(courses ?? []).map((c) => ({ value: c.id, label: `${c.department.name} — ${c.code}` }))}
        placeholder={loadingRefs ? 'Loading…' : 'Select course'}
        disabled={loadingRefs}
        error={errors.courseId?.message}
        {...register('courseId')}
      />

      <div className="grid grid-cols-2 gap-3">
        <Select label="Year" options={YEAR_OPTIONS} error={errors.yearOfStudy?.message} {...register('yearOfStudy')} />
        <Select
          label="Academic Year"
          options={(academicSessions ?? []).map((s) => ({ value: s.id, label: s.label }))}
          placeholder={loadingRefs ? 'Loading…' : 'Select academic year'}
          disabled={loadingRefs}
          error={errors.academicSessionId?.message}
          {...register('academicSessionId')}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <TextField label="Capacity (optional)" type="number" min={1} max={500} error={errors.capacity?.message} {...register('capacity')} />
        <Select label="Status" options={STATUS_OPTIONS} error={errors.status?.message} {...register('status')} />
      </div>

      <div className="mt-2 flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingLabel={isEdit ? 'Saving…' : 'Adding…'}>
          {isEdit ? 'Save Changes' : 'Add Division'}
        </Button>
      </div>
    </form>
  );
}
