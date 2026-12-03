import { useEffect, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { ApiRequestError } from '@/lib/api';
import { marksApi } from '@/lib/marksApi';
import type { Assessment, AssessmentFormValues, MarksOptions } from '@/types/marks';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  options: MarksOptions | null;
  /** Present = edit mode: only title/type/max marks/date can change. */
  editing?: Assessment | null;
  onSaved: (assessment: Assessment, message: string) => void;
}

const EMPTY: AssessmentFormValues = {
  subjectId: '',
  department: '',
  year: '',
  division: '',
  title: '',
  type: '',
  maxMarks: '',
  examDate: '',
};

export function AssessmentFormDrawer({ isOpen, onClose, options, editing, onSaved }: Props) {
  const [values, setValues] = useState<AssessmentFormValues>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setFormError(null);
    setValues(
      editing
        ? {
            subjectId: editing.subject.id,
            department: editing.department,
            year: editing.year,
            division: editing.division,
            title: editing.title,
            type: editing.type,
            maxMarks: String(editing.maxMarks),
            examDate: editing.examDate ?? '',
          }
        : EMPTY,
    );
  }, [isOpen, editing]);

  const set = (key: keyof AssessmentFormValues) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!editing) {
      if (!values.subjectId) next.subjectId = 'Please select a subject.';
      if (!values.department) next.department = 'Please select a department.';
      if (!values.year) next.year = 'Please select a year.';
      if (!values.division) next.division = 'Please select a division.';
    }
    if (values.title.trim().length < 2) next.title = 'Title must be at least 2 characters.';
    if (!values.type) next.type = 'Please select an assessment type.';
    const max = Number(values.maxMarks);
    if (!Number.isInteger(max) || max < 1 || max > 1000) next.maxMarks = 'Enter a whole number between 1 and 1000.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    setFormError(null);
    try {
      const result = editing
        ? await marksApi.update(editing.id, { title: values.title, type: values.type, maxMarks: values.maxMarks, examDate: values.examDate })
        : await marksApi.create(values);
      onSaved(result.assessment, result.message);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setErrors(error.fieldErrors);
        setFormError(error.message);
      } else {
        setFormError('Something went wrong. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }

  const noSubjects = !editing && options !== null && options.subjects.length === 0;

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={editing ? 'Edit assessment' : 'New assessment'}
      description={editing ? `${editing.subject.name} · ${editing.yearLabel}, ${editing.divisionLabel}` : 'A test, exam or assignment for one subject and class.'}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {formError && <Alert tone="error">{formError}</Alert>}
        {noSubjects && (
          <Alert tone="warning">No subjects are assigned to you yet. Ask the administrator to assign your subjects first.</Alert>
        )}

        {!editing && (
          <>
            <Select
              label="Subject"
              name="subjectId"
              value={values.subjectId}
              onChange={set('subjectId')}
              placeholder="Select subject"
              options={(options?.subjects ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.code}) · Sem ${s.semester}` }))}
              error={errors.subjectId}
            />
            <Select
              label="Department"
              name="department"
              value={values.department}
              onChange={set('department')}
              placeholder="Select department"
              options={options?.departments ?? []}
              error={errors.department}
            />
            <div className="grid grid-cols-2 gap-3">
              <Select label="Year" name="year" value={values.year} onChange={set('year')} placeholder="Select year" options={options?.years ?? []} error={errors.year} />
              <Select
                label="Division"
                name="division"
                value={values.division}
                onChange={set('division')}
                placeholder="Select division"
                options={options?.divisions ?? []}
                error={errors.division}
              />
            </div>
          </>
        )}

        <TextField label="Title" name="title" value={values.title} onChange={set('title')} placeholder="e.g. Unit Test 1" error={errors.title} maxLength={80} />
        <Select label="Type" name="type" value={values.type} onChange={set('type')} placeholder="Select type" options={options?.types ?? []} error={errors.type} />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="Maximum marks"
            name="maxMarks"
            type="number"
            inputMode="numeric"
            min={1}
            max={1000}
            value={values.maxMarks}
            onChange={set('maxMarks')}
            error={errors.maxMarks}
          />
          <TextField label="Exam date" name="examDate" type="date" value={values.examDate} onChange={set('examDate')} error={errors.examDate} />
        </div>

        <div className="mt-2 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={saving} loadingLabel="Saving…" disabled={noSubjects}>
            {editing ? 'Save changes' : 'Create assessment'}
          </Button>
        </div>
      </form>
    </Drawer>
  );
}
