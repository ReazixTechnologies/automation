import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { academicSessionApi, courseApi, departmentApi, divisionApi, subjectApi } from '@/lib/academicApi';
import { ApiRequestError } from '@/lib/api';
import { facultyApi } from '@/lib/facultyApi';
import { timetableApi, type TimetableFormValues } from '@/lib/timetableApi';
import type { AcademicSession, Course, Department, Division, Faculty, Subject } from '@/types/academic';
import { DAYS_OF_WEEK, DAY_LABELS, type TimetableEntry } from '@/types/timetable';

const timetableFormSchema = z
  .object({
    departmentId: z.string().min(1, 'Please select a department.'),
    courseId: z.string().min(1, 'Please select a course.'),
    yearOfStudy: z.enum(['FIRST', 'SECOND', 'THIRD', 'FOURTH']),
    semester: z.coerce.number().int().min(1).max(8),
    divisionId: z.string().optional().or(z.literal('')),
    subjectId: z.string().min(1, 'Please select a subject.'),
    teacherId: z.string().optional().or(z.literal('')),
    academicSessionId: z.string().min(1, 'Please select an academic year.'),
    dayOfWeek: z.enum(DAYS_OF_WEEK),
    startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Enter a valid time.'),
    endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Enter a valid time.'),
    classroom: z.string().trim().max(50).optional().or(z.literal('')),
    status: z.enum(['ACTIVE', 'INACTIVE']),
  })
  .refine((value) => value.endTime > value.startTime, {
    message: 'End time must be after start time.',
    path: ['endTime'],
  });

const YEAR_OPTIONS = [
  { value: 'FIRST', label: 'First Year' },
  { value: 'SECOND', label: 'Second Year' },
  { value: 'THIRD', label: 'Third Year' },
  { value: 'FOURTH', label: 'Fourth Year' },
];
const DAY_OPTIONS = DAYS_OF_WEEK.map((day) => ({ value: day, label: DAY_LABELS[day] }));
const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];
const NOT_ASSIGNED = '';

interface TimetableFormProps {
  entry?: TimetableEntry;
  onCancel: () => void;
  onSaved: (message: string) => void;
}

export function TimetableForm({ entry, onCancel, onSaved }: TimetableFormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const [departments, setDepartments] = useState<Department[] | null>(null);
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [subjects, setSubjects] = useState<Subject[] | null>(null);
  const [academicSessions, setAcademicSessions] = useState<AcademicSession[] | null>(null);
  const [faculty, setFaculty] = useState<Faculty[] | null>(null);
  const [divisions, setDivisions] = useState<Division[] | null>(null);
  const [isLoadingDivisions, setIsLoadingDivisions] = useState(false);

  const isEdit = Boolean(entry);

  useEffect(() => {
    Promise.all([departmentApi.listAll(), courseApi.listAll(), subjectApi.listAll(), academicSessionApi.listAll()])
      .then(([d, c, s, a]) => {
        setDepartments(d.departments);
        setCourses(c.courses);
        setSubjects(s.subjects);
        setAcademicSessions(a.academicSessions);
      })
      .catch(() => {
        setDepartments([]);
        setCourses([]);
        setSubjects([]);
        setAcademicSessions([]);
      });
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<TimetableFormValues>({
    resolver: zodResolver(timetableFormSchema),
    defaultValues: {
      departmentId: entry?.department.id ?? '',
      courseId: entry?.course.id ?? '',
      yearOfStudy: entry?.yearOfStudy ?? 'FIRST',
      semester: entry?.semester ?? 1,
      divisionId: entry?.division?.id ?? NOT_ASSIGNED,
      subjectId: entry?.subject.id ?? '',
      teacherId: entry?.teacher?.id ?? NOT_ASSIGNED,
      academicSessionId: entry?.academicSession.id ?? '',
      dayOfWeek: entry?.dayOfWeek ?? 'MONDAY',
      startTime: entry?.startTime ?? '09:00',
      endTime: entry?.endTime ?? '10:00',
      classroom: entry?.classroom ?? '',
      status: entry?.status ?? 'ACTIVE',
    },
  });

  const departmentId = watch('departmentId');
  const courseId = watch('courseId');
  const yearOfStudy = watch('yearOfStudy');
  const semester = watch('semester');
  const academicSessionId = watch('academicSessionId');

  // Fetch faculty for the selected department (fresh, since the full active
  // roster is only ~20 rows — no need for a client-side "all" cache like courses/subjects).
  useEffect(() => {
    if (!departmentId) {
      setFaculty([]);
      return;
    }
    facultyApi
      .list({ departmentId, status: 'ACTIVE', sortBy: 'name', sortDir: 'asc', page: 1, pageSize: 50 })
      .then((data) => setFaculty(data.faculty))
      .catch(() => setFaculty([]));
  }, [departmentId]);

  // Divisions depend on course + year + academic session — Module 3 has
  // seeded none, so this will usually resolve to just "Not assigned".
  useEffect(() => {
    if (!courseId || !yearOfStudy || !academicSessionId) {
      setDivisions([]);
      return;
    }
    setIsLoadingDivisions(true);
    divisionApi
      .list({
        courseId,
        yearOfStudy: yearOfStudy as 'FIRST' | 'SECOND' | 'THIRD' | 'FOURTH',
        academicSessionId,
        status: 'ACTIVE',
        pageSize: 100,
      })
      .then((data) => setDivisions(data.divisions))
      .catch(() => setDivisions([]))
      .finally(() => setIsLoadingDivisions(false));
  }, [courseId, yearOfStudy, academicSessionId]);

  const coursesInDepartment = useMemo(
    () => (courses ?? []).filter((c) => c.department.id === departmentId),
    [courses, departmentId],
  );

  const subjectsInCourse = useMemo(
    () => (subjects ?? []).filter((s) => s.department.id === departmentId && s.course.id === courseId),
    [subjects, departmentId, courseId],
  );

  const semesterOptions = useMemo(() => {
    const distinct = [...new Set(subjectsInCourse.map((s) => s.semester))].sort((a, b) => a - b);
    return distinct.map((value) => ({ value: String(value), label: `Semester ${value}` }));
  }, [subjectsInCourse]);

  const subjectsInSemester = useMemo(
    () => subjectsInCourse.filter((s) => s.semester === Number(semester)),
    [subjectsInCourse, semester],
  );

  // Cascading resets — cleared only when the *parent* selection actually
  // changes to something new, never on the initial mount (so editing an
  // existing entry keeps its saved values).
  const prevDepartmentId = useRef(departmentId);
  useEffect(() => {
    if (prevDepartmentId.current !== departmentId) {
      prevDepartmentId.current = departmentId;
      setValue('courseId', '');
      setValue('teacherId', NOT_ASSIGNED);
    }
  }, [departmentId, setValue]);

  const prevCourseId = useRef(courseId);
  useEffect(() => {
    if (prevCourseId.current !== courseId) {
      prevCourseId.current = courseId;
      setValue('subjectId', '');
      setValue('divisionId', NOT_ASSIGNED);
    }
  }, [courseId, setValue]);

  const prevYearOfStudy = useRef(yearOfStudy);
  useEffect(() => {
    if (prevYearOfStudy.current !== yearOfStudy) {
      prevYearOfStudy.current = yearOfStudy;
      setValue('divisionId', NOT_ASSIGNED);
    }
  }, [yearOfStudy, setValue]);

  const prevSemester = useRef(semester);
  useEffect(() => {
    if (prevSemester.current !== semester) {
      prevSemester.current = semester;
      setValue('subjectId', '');
    }
  }, [semester, setValue]);

  const prevAcademicSessionId = useRef(academicSessionId);
  useEffect(() => {
    if (prevAcademicSessionId.current !== academicSessionId) {
      prevAcademicSessionId.current = academicSessionId;
      setValue('divisionId', NOT_ASSIGNED);
    }
  }, [academicSessionId, setValue]);

  const isLoadingRefs = !departments || !courses || !subjects || !academicSessions;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const result = entry ? await timetableApi.update(entry.id, values) : await timetableApi.create(values);
      onSaved(result.message);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          setError(field as keyof TimetableFormValues, { type: 'server', message });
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

      <div className="grid grid-cols-2 gap-3">
        <Select
          label="Department"
          options={(departments ?? []).map((d) => ({ value: d.id, label: d.name }))}
          placeholder={isLoadingRefs ? 'Loading…' : 'Select department'}
          disabled={isLoadingRefs}
          error={errors.departmentId?.message}
          {...register('departmentId')}
        />
        <Select
          label="Course"
          options={coursesInDepartment.map((c) => ({ value: c.id, label: c.name }))}
          placeholder={departmentId ? 'Select course' : 'Select department first'}
          disabled={!departmentId}
          error={errors.courseId?.message}
          {...register('courseId')}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Select label="Year" options={YEAR_OPTIONS} error={errors.yearOfStudy?.message} {...register('yearOfStudy')} />
        <Select
          label="Semester"
          options={semesterOptions}
          placeholder={courseId ? (semesterOptions.length ? 'Select semester' : 'No subjects for this course') : 'Select course first'}
          disabled={!courseId || semesterOptions.length === 0}
          error={errors.semester?.message}
          {...register('semester')}
        />
      </div>

      <Select
        label="Division"
        options={[
          { value: NOT_ASSIGNED, label: 'Not assigned' },
          ...(divisions ?? []).map((d) => ({ value: d.id, label: `Division ${d.name}` })),
        ]}
        hint={
          courseId && academicSessionId && !isLoadingDivisions && (divisions ?? []).length === 0
            ? 'No verified divisions exist yet for this course/year — leave as "Not assigned" until an admin adds one.'
            : undefined
        }
        error={errors.divisionId?.message}
        {...register('divisionId')}
      />

      <Select
        label="Subject"
        options={subjectsInSemester.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))}
        placeholder={semester ? (subjectsInSemester.length ? 'Select subject' : 'No subjects for this semester') : 'Select semester first'}
        disabled={!courseId || subjectsInSemester.length === 0}
        error={errors.subjectId?.message}
        {...register('subjectId')}
      />

      <Select
        label="Faculty"
        options={[
          { value: NOT_ASSIGNED, label: 'Not assigned' },
          ...(faculty ?? []).map((f) => ({ value: f.id, label: `${f.user.name} (${f.designation})` })),
        ]}
        hint="Only an actual, known teaching assignment — never inferred from a faculty member's expertise."
        disabled={!departmentId}
        error={errors.teacherId?.message}
        {...register('teacherId')}
      />

      <Select
        label="Academic Year"
        options={(academicSessions ?? []).map((s) => ({ value: s.id, label: s.label }))}
        placeholder={isLoadingRefs ? 'Loading…' : 'Select academic year'}
        disabled={isLoadingRefs}
        error={errors.academicSessionId?.message}
        {...register('academicSessionId')}
      />

      <Select label="Day" options={DAY_OPTIONS} error={errors.dayOfWeek?.message} {...register('dayOfWeek')} />

      <div className="grid grid-cols-2 gap-3">
        <TextField label="Start Time" type="time" error={errors.startTime?.message} {...register('startTime')} />
        <TextField label="End Time" type="time" error={errors.endTime?.message} {...register('endTime')} />
      </div>

      <TextField
        label="Classroom (optional)"
        placeholder="e.g. DASH-101"
        hint="Leave blank if the real room isn't known yet — shown as “Not assigned”."
        error={errors.classroom?.message}
        {...register('classroom')}
      />

      <Select label="Status" options={STATUS_OPTIONS} error={errors.status?.message} {...register('status')} />

      <div className="mt-2 flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isSubmitting} loadingLabel={isEdit ? 'Saving…' : 'Creating…'}>
          {isEdit ? 'Save Changes' : 'Create Schedule'}
        </Button>
      </div>
    </form>
  );
}
