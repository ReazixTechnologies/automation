import { RecordStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export const STATUS_LABELS: Record<RecordStatus, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
};

function toOptionList<T extends string>(labels: Record<T, string>): Array<{ value: T; label: string }> {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}

export async function buildFacultyOptions() {
  const departments = await prisma.academicDepartment.findMany({
    where: { status: 'ACTIVE' },
    orderBy: { name: 'asc' },
    select: { id: true, name: true },
  });

  // Designation is free text (see schema.prisma), so the filter dropdown
  // offers whatever designations actually exist in the data rather than a
  // fixed enum list — it can only ever show real, currently-used values.
  const designationRows = await prisma.teacher.findMany({
    distinct: ['designation'],
    orderBy: { designation: 'asc' },
    select: { designation: true },
  });

  return {
    departments: departments.map((department) => ({ value: department.id, label: department.name })),
    designations: designationRows.map((row) => ({ value: row.designation, label: row.designation })),
    statuses: toOptionList(STATUS_LABELS),
  };
}
