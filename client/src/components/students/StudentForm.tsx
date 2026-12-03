import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Mail, Phone, User } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { ApiRequestError } from '@/lib/api';
import { studentApi } from '@/lib/studentApi';
import {
  addStudentFormSchema,
  editStudentFormSchema,
  type AddStudentFormValues,
  type EditStudentFormValues,
} from '@/lib/studentValidation';
import type { CreateStudentResponse, Student, StudentOptions, UpdateStudentResponse } from '@/types/student';

const ENROLLMENT_STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
] as const;

interface AddStudentFormProps {
  options: StudentOptions;
  onCancel: () => void;
  onCreated: (result: CreateStudentResponse) => void;
}

/** The "+ Add Student" drawer form. Role is never asked for here — the server always creates a STUDENT (spec §18). */
export function AddStudentForm({ options, onCancel, onCreated }: AddStudentFormProps) {
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AddStudentFormValues>({
    resolver: zodResolver(addStudentFormSchema),
    defaultValues: {
      name: '',
      email: '',
      prn: '',
      rollNumber: '',
      mobile: '',
      department: '',
      course: '',
      year: '',
      division: '',
      profilePhoto: '',
      dateOfBirth: '',
      address: '',
      enrollmentStatus: 'ACTIVE',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await studentApi.create(values);
      onCreated(result);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          setError(field as keyof AddStudentFormValues, { type: 'server', message });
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

      <TextField
        label="Full Name"
        icon={<User className="size-4" />}
        placeholder="e.g. Aarav Sharma"
        error={errors.name?.message}
        {...register('name')}
      />

      <TextField
        label="Email"
        type="email"
        icon={<Mail className="size-4" />}
        placeholder="name@gmail.com or name@rcpit.ac.in"
        error={errors.email?.message}
        {...register('email')}
      />

      <div className="grid grid-cols-2 gap-3">
        <TextField label="PRN" placeholder="e.g. 251109065" error={errors.prn?.message} {...register('prn')} />
        <TextField
          label="Roll Number"
          placeholder="e.g. IT050"
          error={errors.rollNumber?.message}
          {...register('rollNumber')}
        />
      </div>

      <TextField
        label="Mobile Number"
        type="tel"
        icon={<Phone className="size-4" />}
        placeholder="10-digit mobile number"
        error={errors.mobile?.message}
        {...register('mobile')}
      />

      <div className="grid grid-cols-2 gap-3">
        <Select
          label="Department"
          options={options.departments}
          placeholder="Select department"
          error={errors.department?.message}
          {...register('department')}
        />
        <Select
          label="Course"
          options={options.courses}
          placeholder="Select course"
          error={errors.course?.message}
          {...register('course')}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Select
          label="Year"
          options={options.years}
          placeholder="Select year"
          error={errors.year?.message}
          {...register('year')}
        />
        <Select
          label="Division"
          options={options.divisions}
          placeholder="Select division"
          error={errors.division?.message}
          {...register('division')}
        />
      </div>

      <TextField
        label="Profile Photo URL (optional)"
        placeholder="https://…"
        hint="Leave blank to show an initials avatar instead."
        error={errors.profilePhoto?.message}
        {...register('profilePhoto')}
      />

      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Date of Birth (optional)"
          type="date"
          error={errors.dateOfBirth?.message}
          {...register('dateOfBirth')}
        />
        <Select
          label="Enrollment Status"
          options={[...ENROLLMENT_STATUS_OPTIONS]}
          error={errors.enrollmentStatus?.message}
          {...register('enrollmentStatus')}
        />
      </div>

      <TextField
        label="Address (optional)"
        placeholder="e.g. Shirpur, Dhule"
        error={errors.address?.message}
        {...register('address')}
      />

      <div className="mt-2 flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingLabel="Adding…">
          Add Student
        </Button>
      </div>
    </form>
  );
}

interface EditStudentFormProps {
  student: Student;
  options: StudentOptions;
  onCancel: () => void;
  onUpdated: (result: UpdateStudentResponse) => void;
}

/** The "Edit Student" drawer form. */
export function EditStudentForm({ student, options, onCancel, onUpdated }: EditStudentFormProps) {
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EditStudentFormValues>({
    resolver: zodResolver(editStudentFormSchema),
    defaultValues: {
      name: student.user.name,
      email: student.user.email,
      prn: student.prn,
      rollNumber: student.rollNumber,
      mobile: student.mobile,
      department: student.department,
      course: student.course,
      year: student.year,
      division: student.division,
      profilePhoto: student.profilePhoto ?? '',
      dateOfBirth: student.dateOfBirth ? student.dateOfBirth.slice(0, 10) : '',
      address: student.address ?? '',
      enrollmentStatus: student.enrollmentStatus,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await studentApi.update(student.id, values);
      onUpdated(result);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          setError(field as keyof EditStudentFormValues, { type: 'server', message });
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

      <TextField
        label="Full Name"
        icon={<User className="size-4" />}
        error={errors.name?.message}
        {...register('name')}
      />

      <TextField
        label="Email"
        type="email"
        icon={<Mail className="size-4" />}
        placeholder="name@gmail.com or name@rcpit.ac.in"
        error={errors.email?.message}
        hint="Institutional or personal (e.g. Gmail). The student signs in with this email."
        {...register('email')}
      />

      <div className="grid grid-cols-2 gap-3">
        <TextField label="PRN" error={errors.prn?.message} {...register('prn')} />
        <TextField label="Roll Number" error={errors.rollNumber?.message} {...register('rollNumber')} />
      </div>

      <TextField
        label="Mobile Number"
        type="tel"
        icon={<Phone className="size-4" />}
        error={errors.mobile?.message}
        {...register('mobile')}
      />

      <div className="grid grid-cols-2 gap-3">
        <Select
          label="Department"
          options={options.departments}
          placeholder="Select department"
          error={errors.department?.message}
          {...register('department')}
        />
        <Select
          label="Course"
          options={options.courses}
          placeholder="Select course"
          error={errors.course?.message}
          {...register('course')}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Select
          label="Year"
          options={options.years}
          placeholder="Select year"
          error={errors.year?.message}
          {...register('year')}
        />
        <Select
          label="Division"
          options={options.divisions}
          placeholder="Select division"
          error={errors.division?.message}
          {...register('division')}
        />
      </div>

      <TextField
        label="Profile Photo URL (optional)"
        placeholder="https://…"
        hint="Leave blank to show an initials avatar instead."
        error={errors.profilePhoto?.message}
        {...register('profilePhoto')}
      />

      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Date of Birth (optional)"
          type="date"
          error={errors.dateOfBirth?.message}
          {...register('dateOfBirth')}
        />
        <Select
          label="Enrollment Status"
          options={[...ENROLLMENT_STATUS_OPTIONS]}
          error={errors.enrollmentStatus?.message}
          {...register('enrollmentStatus')}
        />
      </div>

      <TextField
        label="Address (optional)"
        placeholder="e.g. Shirpur, Dhule"
        error={errors.address?.message}
        {...register('address')}
      />

      <div className="mt-2 flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingLabel="Saving…">
          Save Changes
        </Button>
      </div>
    </form>
  );
}
