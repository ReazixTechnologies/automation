import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { ApiRequestError } from '@/lib/api';
import { courseApi, departmentApi, type CourseFormValues } from '@/lib/academicApi';
import type { Course, Department } from '@/types/academic';

const courseFormSchema = z.object({
  name: z.string().trim().min(3, 'Course name must be at least 3 characters.').max(100),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'Course code must be at least 2 characters.')
    .max(15)
    .regex(/^[A-Z0-9]+$/, 'Code may only contain letters and numbers.'),
  departmentId: z.string().min(1, 'Please select a department.'),
  durationYears: z.coerce.number().int().min(1, 'Duration must be at least 1 year.').max(6, 'Duration must be 6 years or fewer.'),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

interface CourseFormProps {
  course?: Course;
  onCancel: () => void;
  onSaved: (message: string) => void;
}

export function CourseForm({ course, onCancel, onSaved }: CourseFormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const [departments, setDepartments] = useState<Department[] | null>(null);
  const isEdit = Boolean(course);

  useEffect(() => {
    departmentApi
      .listAll()
      .then((data) => setDepartments(data.departments))
      .catch(() => setDepartments([]));
  }, []);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CourseFormValues>({
    resolver: zodResolver(courseFormSchema),
    defaultValues: {
      name: course?.name ?? 'Bachelor of Technology',
      code: course?.code ?? '',
      departmentId: course?.department.id ?? '',
      durationYears: course?.durationYears ?? 4,
      status: course?.status ?? 'ACTIVE',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = course ? await courseApi.update(course.id, values) : await courseApi.create(values);
      onSaved(result.message);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          setError(field as keyof CourseFormValues, { type: 'server', message });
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

      <TextField label="Course Name" placeholder="e.g. Bachelor of Technology" error={errors.name?.message} {...register('name')} />
      <TextField label="Course Code" placeholder="e.g. BTIT" error={errors.code?.message} {...register('code')} />

      <Select
        label="Department"
        options={(departments ?? []).map((d) => ({ value: d.id, label: d.name }))}
        placeholder={departments ? 'Select department' : 'Loading departments…'}
        disabled={!departments}
        error={errors.departmentId?.message}
        {...register('departmentId')}
      />

      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Duration (years)"
          type="number"
          min={1}
          max={6}
          error={errors.durationYears?.message}
          {...register('durationYears')}
        />
        <Select label="Status" options={STATUS_OPTIONS} error={errors.status?.message} {...register('status')} />
      </div>

      <div className="mt-2 flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingLabel={isEdit ? 'Saving…' : 'Adding…'}>
          {isEdit ? 'Save Changes' : 'Add Course'}
        </Button>
      </div>
    </form>
  );
}
