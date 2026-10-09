import { useState } from 'react';
import { Select } from '@/components/ui/Select';
import { TextField } from '@/components/ui/TextField';
import { presetRange, type RangePreset } from '@/lib/attendanceFormat';
import type { DateRange, TeacherOptions } from '@/types/attendance';

interface DateRangeFilterProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
  academicYear: TeacherOptions['academicYear'];
  initialPreset?: RangePreset;
}

/**
 * Today / this week / this month / academic year / all dates / custom.
 * "Current semester" is deliberately absent: no semester dates exist in the
 * system, so none are invented. The academic-year preset appears only when
 * the active academic year actually has start/end dates.
 */
export function DateRangeFilter({ value, onChange, academicYear, initialPreset = 'all' }: DateRangeFilterProps) {
  const [preset, setPreset] = useState<RangePreset>(initialPreset);
  const hasAcademicDates = Boolean(academicYear?.startDate);

  const options = [
    { value: 'today', label: 'Today' },
    { value: 'week', label: 'This week' },
    { value: 'month', label: 'This month' },
    ...(hasAcademicDates ? [{ value: 'academic-year', label: `Academic year ${academicYear?.label ?? ''}`.trim() }] : []),
    { value: 'all', label: 'All dates' },
    { value: 'custom', label: 'Custom range' },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,12rem)_1fr_1fr] sm:items-end">
      <Select
        label="Period"
        value={preset}
        onChange={(event) => {
          const next = event.target.value as RangePreset;
          setPreset(next);
          if (next !== 'custom') onChange(presetRange(next, academicYear));
        }}
        options={options}
        hint="Semester dates aren’t configured, so there is no semester preset."
      />
      <TextField
        label="From"
        type="date"
        value={value.from ?? ''}
        onChange={(e) => {
          setPreset('custom');
          onChange({ ...value, from: e.target.value || undefined });
        }}
      />
      <TextField
        label="To"
        type="date"
        value={value.to ?? ''}
        onChange={(e) => {
          setPreset('custom');
          onChange({ ...value, to: e.target.value || undefined });
        }}
      />
    </div>
  );
}
