import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, Phone, User } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { ApiRequestError } from '@/lib/api';
import { facultyApi, type FacultyFormValues } from '@/lib/facultyApi';
import type { CreateFacultyResponse, Faculty, FacultyOptions, UpdateFacultyResponse } from '@/types/academic';

const nameSchema = z
  .string()
  .trim()
  .min(3, 'Faculty name must be at least 3 characters.')
  .max(80, 'Faculty name must be 80 characters or fewer.')
  .regex(/^[\p{L}][\p{L}\s.'-]*$/u, "Faculty name may only contain letters, spaces, apostrophes, dots and hyphens.");

const emailSchema = z.string().trim().toLowerCase().min(1, 'Email is required.').email('Please enter a valid email address.').max(120);

// Not restricted to [A-Z0-9]: official records use the RCPIT website's own
// record identifier verbatim (e.g. "1-439824081").
const employeeIdSchema = z.string().trim().min(1, 'Employee ID is required.').max(30, 'Employee ID must be 30 characters or fewer.');

// Not published by RCPIT for any faculty member — optional.
const mobileSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Please enter a valid 10-digit mobile number.')
  .optional()
  .or(z.literal(''));
const departmentIdSchema = z.string().min(1, 'Please select a department.');
// Free text, not an enum — official designations ("Head of Department,
// Professor") don't fit a fixed category set.
const designationSchema = z.string().trim().min(2, 'Designation is required.').max(80, 'Designation must be 80 characters or fewer.');
const qualificationSchema = z.string().trim().min(2, 'Qualification is required.').max(120);
const specializationSchema = z.string().trim().max(200).optional().or(z.literal(''));
const experienceSchema = z.string().trim().max(40).optional().or(z.literal(''));
const profilePhotoSchema = z.string().trim().url('Please enter a valid image URL.').max(500).optional().or(z.literal(''));
const statusSchema = z.enum(['ACTIVE', 'INACTIVE']);

const addFacultyFormSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  employeeId: employeeIdSchema,
  mobile: mobileSchema,
  departmentId: departmentIdSchema,
  designation: designationSchema,
  qualification: qualificationSchema,
  specialization: specializationSchema,
  experience: experienceSchema,
  profilePhoto: profilePhotoSchema,
  status: statusSchema,
});

const editFacultyFormSchema = addFacultyFormSchema.omit({ email: true });

interface AddFacultyFormProps {
  options: FacultyOptions;
  onCancel: () => void;
  onCreated: (result: CreateFacultyResponse) => void;
}

/** The "+ Add Faculty" drawer form. The server always creates a TEACHER account (spec §6). */
export function AddFacultyForm({ options, onCancel, onCreated }: AddFacultyFormProps) {
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FacultyFormValues>({
    resolver: zodResolver(addFacultyFormSchema),
    defaultValues: {
      name: '',
      email: '',
      employeeId: '',
      mobile: '',
      departmentId: '',
      designation: '',
      qualification: '',
      specialization: '',
      experience: '',
      profilePhoto: '',
      status: 'ACTIVE',
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await facultyApi.create(values);
      onCreated(result);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          setError(field as keyof FacultyFormValues, { type: 'server', message });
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

      <TextField label="Full Name" icon={<User className="size-4" />} placeholder="e.g. Dr. Rahul Sharma" error={errors.name?.message} {...register('name')} />
      <TextField label="Email" type="email" icon={<Mail className="size-4" />} placeholder="faculty@rcpit.ac.in" error={errors.email?.message} {...register('email')} />

      <div className="grid grid-cols-2 gap-3">
        <TextField label="Employee ID" placeholder="e.g. FAC013" error={errors.employeeId?.message} {...register('employeeId')} />
        <TextField
          label="Mobile Number (optional)"
          type="tel"
          icon={<Phone className="size-4" />}
          placeholder="10-digit mobile number"
          error={errors.mobile?.message}
          {...register('mobile')}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Select label="Department" options={options.departments} placeholder="Select department" error={errors.departmentId?.message} {...register('departmentId')} />
        <TextField label="Designation" placeholder="e.g. Assistant Professor" error={errors.designation?.message} {...register('designation')} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <TextField label="Qualification" placeholder="e.g. Ph.D." error={errors.qualification?.message} {...register('qualification')} />
        <TextField label="Area of Expertise (optional)" placeholder="e.g. Data Science" error={errors.specialization?.message} {...register('specialization')} />
      </div>

      <TextField label="Experience (optional)" placeholder="e.g. 5 Years" error={errors.experience?.message} {...register('experience')} />

      <TextField
        label="Profile Photo URL (optional)"
        placeholder="https://…"
        hint="Leave blank to show an initials avatar instead."
        error={errors.profilePhoto?.message}
        {...register('profilePhoto')}
      />

      <Select label="Status" options={options.statuses} error={errors.status?.message} {...register('status')} />

      <div className="mt-2 flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingLabel="Adding…">
          Add Faculty
        </Button>
      </div>
    </form>
  );
}

interface EditFacultyFormProps {
  faculty: Faculty;
  options: FacultyOptions;
  onCancel: () => void;
  onUpdated: (result: UpdateFacultyResponse) => void;
}

/** The "Edit Faculty" drawer form. Email is read-only — same rule as Module 2's Student form. */
export function EditFacultyForm({ faculty, options, onCancel, onUpdated }: EditFacultyFormProps) {
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Omit<FacultyFormValues, 'email'>>({
    resolver: zodResolver(editFacultyFormSchema),
    defaultValues: {
      name: faculty.user.name,
      employeeId: faculty.employeeId,
      mobile: faculty.mobile ?? '',
      departmentId: faculty.department.id,
      designation: faculty.designation,
      qualification: faculty.qualification,
      specialization: faculty.specialization ?? '',
      experience: faculty.experience ?? '',
      profilePhoto: faculty.profilePhoto ?? '',
      status: faculty.status,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = await facultyApi.update(faculty.id, values);
      onUpdated(result);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          setError(field as keyof Omit<FacultyFormValues, 'email'>, { type: 'server', message });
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

      <TextField label="Full Name" icon={<User className="size-4" />} error={errors.name?.message} {...register('name')} />
      <TextField
        label="Email"
        icon={<Mail className="size-4" />}
        value={faculty.user.email}
        disabled
        hint="Email is linked to the faculty member's sign-in and cannot be changed here."
      />

      <div className="grid grid-cols-2 gap-3">
        <TextField label="Employee ID" error={errors.employeeId?.message} {...register('employeeId')} />
        <TextField
          label="Mobile Number (optional)"
          type="tel"
          icon={<Phone className="size-4" />}
          error={errors.mobile?.message}
          {...register('mobile')}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Select label="Department" options={options.departments} placeholder="Select department" error={errors.departmentId?.message} {...register('departmentId')} />
        <TextField label="Designation" error={errors.designation?.message} {...register('designation')} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <TextField label="Qualification" error={errors.qualification?.message} {...register('qualification')} />
        <TextField label="Area of Expertise (optional)" error={errors.specialization?.message} {...register('specialization')} />
      </div>

      <TextField label="Experience (optional)" placeholder="e.g. 5 Years" error={errors.experience?.message} {...register('experience')} />

      <TextField
        label="Profile Photo URL (optional)"
        placeholder="https://…"
        hint="Leave blank to show an initials avatar instead."
        error={errors.profilePhoto?.message}
        {...register('profilePhoto')}
      />

      <Select label="Status" options={options.statuses} error={errors.status?.message} {...register('status')} />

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
