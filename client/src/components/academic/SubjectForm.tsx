import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { ApiRequestError } from '@/lib/api';
import { courseApi, departmentApi, subjectApi, type SubjectFormValues } from '@/lib/academicApi';
import type { Course, Department, Subject } from '@/types/academic';

const subjectFormSchema = z.object({
  name: z.string().trim().min(2, 'Subject name must be at least 2 characters.').max(100),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'Subject code must be at least 2 characters.')
    .max(20)
    .regex(/^[A-Z0-9*]+$/, 'Code may only contain letters, numbers and an asterisk.'),
  departmentId: z.string().min(1, 'Please select a department.'),
  courseId: z.string().min(1, 'Please select a course.'),
  semester: z.coerce.number().int().min(1, 'Semester must be between 1 and 8.').max(8, 'Semester must be between 1 and 8.'),
  credits: z.coerce.number().int().min(1, 'Credits must be at least 1.').max(10, 'Credits must be 10 or fewer.'),
  subjectType: z.enum(['THEORY', 'PRACTICAL', 'TUTORIAL']),
  courseCategory: z.string().trim().max(10).optional().or(z.literal('')),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

const SEMESTER_OPTIONS = Array.from({ length: 8 }, (_, i) => ({ value: String(i + 1), label: `Semester ${i + 1}` }));
const SUBJECT_TYPE_OPTIONS = [
  { value: 'THEORY', label: 'Theory' },
  { value: 'PRACTICAL', label: 'Practical' },
  { value: 'TUTORIAL', label: 'Tutorial' },
];
const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

interface SubjectFormProps {
  subject?: Subject;
  onCancel: () => void;
  onSaved: (message: string) => void;
}

export function SubjectForm({ subject, onCancel, onSaved }: SubjectFormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const [departments, setDepartments] = useState<Department[] | null>(null);
  const [courses, setCourses] = useState<Course[] | null>(null);

  useEffect(() => {
    Promise.all([departmentApi.listAll(), courseApi.listAll()])
      .then(([d, c]) => {
        setDepartments(d.departments);
        setCourses(c.courses);
      })
      .catch(() => {
        setDepartments([]);
        setCourses([]);
      });
  }, []);

  const isEdit = Boolean(subject);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SubjectFormValues>({
    resolver: zodResolver(subjectFormSchema),
    defaultValues: {
      name: subject?.name ?? '',
      code: subject?.code ?? '',
      departmentId: subject?.department.id ?? '',
      courseId: subject?.course.id ?? '',
      semester: subject?.semester ?? 1,
      credits: subject?.credits ?? 4,
      subjectType: subject?.subjectType ?? 'THEORY',
      courseCategory: subject?.courseCategory ?? '',
      status: subject?.status ?? 'ACTIVE',
    },
  });

  const selectedDepartmentId = watch('departmentId');
  const coursesInDepartment = useMemo(
    () => (courses ?? []).filter((c) => c.department.id === selectedDepartmentId),
    [courses, selectedDepartmentId],
  );

  // Clears the course selection when the department changes to something new
  // (but not on the initial mount, so editing an existing subject keeps its course).
  const previousDepartmentId = useRef(selectedDepartmentId);
  useEffect(() => {
    if (previousDepartmentId.current !== selectedDepartmentId) {
      previousDepartmentId.current = selectedDepartmentId;
      setValue('courseId', '');
    }
  }, [selectedDepartmentId, setValue]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = subject ? await subjectApi.update(subject.id, values) : await subjectApi.create(values);
      onSaved(result.message);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          setError(field as keyof SubjectFormValues, { type: 'server', message });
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

      <TextField label="Subject Name" placeholder="e.g. Data Structures" error={errors.name?.message} {...register('name')} />
      <TextField label="Subject Code" placeholder="e.g. DS" error={errors.code?.message} {...register('code')} />

      <div className="grid grid-cols-2 gap-3">
        <Select
          label="Department"
          options={(departments ?? []).map((d) => ({ value: d.id, label: d.name }))}
          placeholder={departments ? 'Select department' : 'Loading…'}
          disabled={!departments}
          error={errors.departmentId?.message}
          {...register('departmentId')}
        />
        <Select
          label="Course"
          options={coursesInDepartment.map((c) => ({ value: c.id, label: c.name }))}
          placeholder={selectedDepartmentId ? 'Select course' : 'Select department first'}
          disabled={!selectedDepartmentId}
          error={errors.courseId?.message}
          {...register('courseId')}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Select label="Semester" options={SEMESTER_OPTIONS} error={errors.semester?.message} {...register('semester')} />
        <TextField label="Credits" type="number" min={1} max={10} error={errors.credits?.message} {...register('credits')} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Select label="Subject Type" options={SUBJECT_TYPE_OPTIONS} error={errors.subjectType?.message} {...register('subjectType')} />
        <TextField
          label="Category (optional)"
          placeholder="e.g. BS, ES, HS"
          hint="Official course-category code, if published."
          error={errors.courseCategory?.message}
          {...register('courseCategory')}
        />
      </div>

      <Select label="Status" options={STATUS_OPTIONS} error={errors.status?.message} {...register('status')} />

      <div className="mt-2 flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingLabel={isEdit ? 'Saving…' : 'Adding…'}>
          {isEdit ? 'Save Changes' : 'Add Subject'}
        </Button>
      </div>
    </form>
  );
}
