import { AcademicYear, Course, Department, Division, EnrollmentStatus } from '@prisma/client';

/**
 * Human labels for every controlled academic value used by Student records.
 *
 * This is the single source of truth: the `/api/students/options` endpoint
 * serves it to the client, so the department/course/year list the Add Student
 * form renders can never drift from what the database actually accepts.
 *
 * Module 3 (Faculty & Academic Management) is expected to turn Department
 * into a real, admin-managed table — when it does, this map becomes the seed
 * data for it rather than being thrown away.
 */
export const DEPARTMENT_LABELS: Record<Department, string> = {
  INFORMATION_TECHNOLOGY: 'Information Technology',
  COMPUTER_ENGINEERING: 'Computer Engineering',
  ARTIFICIAL_INTELLIGENCE_DATA_SCIENCE: 'Artificial Intelligence & Data Science',
  ARTIFICIAL_INTELLIGENCE_MACHINE_LEARNING: 'Artificial Intelligence & Machine Learning',
  DATA_SCIENCE: 'Data Science',
  ELECTRONICS_TELECOMMUNICATION: 'Electronics & Telecommunication',
  MECHANICAL_ENGINEERING: 'Mechanical Engineering',
  CIVIL_ENGINEERING: 'Civil Engineering',
  ELECTRICAL_ENGINEERING: 'Electrical Engineering',
};

export const COURSE_LABELS: Record<Course, string> = {
  BTECH: 'B.Tech',
  MTECH: 'M.Tech',
  DIPLOMA: 'Diploma',
};

export const YEAR_LABELS: Record<AcademicYear, string> = {
  FIRST: 'First Year',
  SECOND: 'Second Year',
  THIRD: 'Third Year',
  FOURTH: 'Fourth Year',
};

export const DIVISION_LABELS: Record<Division, string> = {
  A: 'Division A',
  B: 'Division B',
  C: 'Division C',
  D: 'Division D',
};

export const ENROLLMENT_STATUS_LABELS: Record<EnrollmentStatus, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
};

function toOptionList<T extends string>(labels: Record<T, string>): Array<{ value: T; label: string }> {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}

export function buildStudentOptions() {
  return {
    departments: toOptionList(DEPARTMENT_LABELS),
    courses: toOptionList(COURSE_LABELS),
    years: toOptionList(YEAR_LABELS),
    divisions: toOptionList(DIVISION_LABELS),
    statuses: toOptionList(ENROLLMENT_STATUS_LABELS),
  };
}
