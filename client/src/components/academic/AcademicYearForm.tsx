import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { academicSessionApi, type AcademicSessionFormValues } from '@/lib/academicApi';
import { ApiRequestError } from '@/lib/api';
import type { AcademicSession } from '@/types/academic';

const academicYearFormSchema = z.object({
  label: z.string().trim().min(4, 'Label must be at least 4 characters.').max(20),
  startDate: z.string().trim().optional().or(z.literal('')),
  endDate: z.string().trim().optional().or(z.literal('')),
  status: z.enum(['ACTIVE', 'INACTIVE']),
});

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

interface AcademicYearFormProps {
  academicSession?: AcademicSession;
  onCancel: () => void;
  onSaved: (message: string) => void;
}

export function AcademicYearForm({ academicSession, onCancel, onSaved }: AcademicYearFormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const isEdit = Boolean(academicSession);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AcademicSessionFormValues>({
    resolver: zodResolver(academicYearFormSchema),
    defaultValues: {
      label: academicSession?.label ?? '',
      startDate: academicSession?.startDate?.slice(0, 10) ?? '',
      endDate: academicSession?.endDate?.slice(0, 10) ?? '',
      status: academicSession?.status ?? 'ACTIVE',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = academicSession
        ? await academicSessionApi.update(academicSession.id, values)
        : await academicSessionApi.create(values);
      onSaved(result.message);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          setError(field as keyof AcademicSessionFormValues, { type: 'server', message });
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

      <TextField label="Label" placeholder="e.g. 2025-26" error={errors.label?.message} {...register('label')} />

      <div className="grid grid-cols-2 gap-3">
        <TextField label="Start Date (optional)" type="date" error={errors.startDate?.message} {...register('startDate')} />
        <TextField label="End Date (optional)" type="date" error={errors.endDate?.message} {...register('endDate')} />
      </div>

      <Select
        label="Status"
        options={STATUS_OPTIONS}
        hint={
          !isEdit || academicSession?.status !== 'ACTIVE'
            ? 'Setting this Active here will also deactivate every other academic year.'
            : undefined
        }
        error={errors.status?.message}
        {...register('status')}
      />

      <div className="mt-2 flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingLabel={isEdit ? 'Saving…' : 'Adding…'}>
          {isEdit ? 'Save Changes' : 'Add Academic Year'}
        </Button>
      </div>
    </form>
  );
}
