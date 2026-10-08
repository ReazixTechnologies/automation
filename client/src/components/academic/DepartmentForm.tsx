import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { ApiRequestError } from '@/lib/api';
import { departmentApi, type DepartmentFormValues } from '@/lib/academicApi';
import type { Department } from '@/types/academic';

const departmentFormSchema = z.object({
  name: z.string().trim().min(3, 'Department name must be at least 3 characters.').max(100),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'Department code must be at least 2 characters.')
    .max(10)
    .regex(/^[A-Z0-9]+$/, 'Code may only contain letters and numbers.'),
  description: z.string().trim().max(600).optional().or(z.literal('')),
  establishedYear: z.union([z.coerce.number().int().min(1900).max(new Date().getFullYear()), z.literal('')]).optional(),
  intake: z.union([z.coerce.number().int().min(1).max(10000), z.literal('')]).optional(),
  headOfDepartment: z.string().trim().max(100).optional().or(z.literal('')),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

interface DepartmentFormProps {
  department?: Department;
  onCancel: () => void;
  onSaved: (message: string) => void;
}

export function DepartmentForm({ department, onCancel, onSaved }: DepartmentFormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const isEdit = Boolean(department);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DepartmentFormValues>({
    resolver: zodResolver(departmentFormSchema),
    defaultValues: {
      name: department?.name ?? '',
      code: department?.code ?? '',
      description: department?.description ?? '',
      establishedYear: department?.establishedYear ?? undefined,
      intake: department?.intake ?? undefined,
      headOfDepartment: department?.headOfDepartment ?? '',
      status: department?.status ?? 'ACTIVE',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = department
        ? await departmentApi.update(department.id, values)
        : await departmentApi.create(values);
      onSaved(result.message);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          setError(field as keyof DepartmentFormValues, { type: 'server', message });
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

      <TextField label="Department Name" placeholder="e.g. Information Technology" error={errors.name?.message} {...register('name')} />
      <TextField label="Department Code" placeholder="e.g. IT" error={errors.code?.message} {...register('code')} />
      <TextField
        label="Description (optional)"
        placeholder="Short description"
        error={errors.description?.message}
        {...register('description')}
      />

      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Established (optional)"
          type="number"
          placeholder="e.g. 2001"
          error={errors.establishedYear?.message}
          {...register('establishedYear')}
        />
        <TextField label="Intake (optional)" type="number" placeholder="e.g. 900" error={errors.intake?.message} {...register('intake')} />
      </div>

      <TextField
        label="Department Head (optional)"
        placeholder="e.g. Dr. Firstname Lastname"
        error={errors.headOfDepartment?.message}
        {...register('headOfDepartment')}
      />

      <Select label="Status" options={STATUS_OPTIONS} error={errors.status?.message} {...register('status')} />

      <div className="mt-2 flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingLabel={isEdit ? 'Saving…' : 'Adding…'}>
          {isEdit ? 'Save Changes' : 'Add Department'}
        </Button>
      </div>
    </form>
  );
}
