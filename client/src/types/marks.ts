export type AssessmentType = 'UNIT_TEST' | 'MID_SEM' | 'END_SEM' | 'ASSIGNMENT' | 'PRACTICAL' | 'ORAL' | 'OTHER';

export interface Option<T extends string = string> {
  value: T;
  label: string;
}

export interface MarksSubject {
  id: string;
  name: string;
  code: string;
  semester: number;
}

export interface MarksOptions {
  subjects: MarksSubject[];
  departments: Option[];
  years: Option[];
  divisions: Option[];
  types: Option<AssessmentType>[];
}

export interface AssessmentStats {
  entered: number;
  absent: number;
  average: number | null;
  highest: number | null;
  lowest: number | null;
}

export interface Assessment {
  id: string;
  title: string;
  type: AssessmentType;
  typeLabel: string;
  maxMarks: number;
  examDate: string | null;
  department: string;
  departmentLabel: string;
  year: string;
  yearLabel: string;
  division: string;
  divisionLabel: string;
  isPublished: boolean;
  publishedAt: string | null;
  subject: MarksSubject;
  createdBy: { teacherId: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
  stats?: AssessmentStats;
  rosterSize?: number;
}

export interface AssessmentListResult {
  assessments: Assessment[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface AssessmentListQuery {
  subjectId?: string;
  department?: string;
  year?: string;
  division?: string;
  type?: string;
  published?: 'true' | 'false';
  page?: number;
  pageSize?: number;
}

export interface MarkRow {
  studentId: string;
  name: string;
  prn: string;
  rollNumber: string;
  enrollmentStatus: 'ACTIVE' | 'INACTIVE';
  marksObtained: number | null;
  isAbsent: boolean;
  remarks: string;
  hasEntry: boolean;
}

export interface AssessmentDetail {
  assessment: Assessment;
  students: MarkRow[];
}

export interface AssessmentFormValues {
  subjectId: string;
  department: string;
  year: string;
  division: string;
  title: string;
  type: AssessmentType | '';
  maxMarks: string;
  examDate: string;
}

export interface MarkEntryInput {
  studentId: string;
  marksObtained: number | null;
  isAbsent: boolean;
  remarks?: string;
}

export interface MyAssessmentMark {
  id: string;
  title: string;
  type: AssessmentType;
  typeLabel: string;
  maxMarks: number;
  examDate: string | null;
  publishedAt: string | null;
  status: 'SCORED' | 'ABSENT' | 'NOT_ENTERED';
  marksObtained: number | null;
  percentage: number | null;
  remarks: string | null;
  classAverage: number | null;
  classHighest: number | null;
}

export interface MySubjectMarks {
  subject: MarksSubject;
  assessments: MyAssessmentMark[];
  totalObtained: number;
  totalMax: number;
  percentage: number | null;
}

export interface MyMarks {
  overall: { totalObtained: number; totalMax: number; percentage: number | null; assessmentCount: number };
  subjects: MySubjectMarks[];
}
