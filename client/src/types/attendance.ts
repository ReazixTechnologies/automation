import type { AcademicYearLevel } from '@/types/academic';
import type { AttendanceSessionStatus } from '@/types/admin';
import type { DayOfWeek } from '@/types/timetable';

// Module 5 — Dynamic QR Attendance. Mirrors server/src/modules/attendance/attendance.live.service.ts.

export interface EligibleTimetableEntry {
  id: string;
  subject: { id: string; name: string; code: string };
  course: { id: string; name: string; code: string };
  semester: number;
  yearOfStudy: AcademicYearLevel;
  division: { id: string; name: string } | null;
  academicSession: { id: string; label: string };
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  classroom: string | null;
  isToday: boolean;
  /** Empty when attendance can be started for this entry. */
  blockers: string[];
  activeSession: { id: string; expiresAt: string | null } | null;
}

export interface EligibleTimetablesResult {
  teacherLinked: boolean;
  today: DayOfWeek;
  entries: EligibleTimetableEntry[];
}

export interface LiveSession {
  id: string;
  status: AttendanceSessionStatus;
  timetableId: string | null;
  subject: { id: string; name: string; code: string };
  teacher: { id: string; name: string } | null;
  division: { id: string; name: string } | null;
  course: { id: string; name: string; code: string } | null;
  academicSession: { id: string; label: string } | null;
  semester: number | null;
  classroom: string | null;
  date: string;
  classStartTime: string;
  classEndTime: string;
  startedAt: string;
  expiresAt: string | null;
  closedAt: string | null;
  presentCount: number;
  lastMarkedAt: string | null;
  eligibility: EligiblePopulation;
  recentRecords: Array<{ id: string; studentName: string; prn: string; markedAt: string; status: string }>;
  qrRotationSeconds: number;
  serverNow: string;
}

export interface QrState {
  status: AttendanceSessionStatus;
  token: string | null;
  qrIssuedAt: string | null;
  qrExpiresAt: string | null;
  sessionExpiresAt: string | null;
  rotationSeconds: number;
  serverNow: string;
}

export interface ScanResult {
  record: { id: string; status: 'PRESENT'; markedAt: string };
  student: { name: string; prn: string };
  subject: { name: string; code: string };
  sessionDate: string;
  message: string;
}

// ---------------------------------------------------------------------------
// Module 6 — Live Attendance Monitoring
// ---------------------------------------------------------------------------

/** Whether a session's real roster is known — percentages and "not yet marked" need it. */
export type EligiblePopulation =
  | { known: true; eligibleCount: number }
  | { known: false; eligibleCount: null; reason: string };

export interface SessionRecord {
  id: string;
  studentName: string;
  prn: string;
  markedAt: string;
  status: string;
  method: string | null;
}

export interface SessionRecordsQuery {
  search?: string;
  sortBy?: 'markedAt' | 'name';
  sortDir?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface SessionRecordsResult {
  records: SessionRecord[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface LiveOverview {
  summary: {
    activeSessions: number;
    closedToday: number;
    expiredToday: number;
    recordsToday: number;
    subjectsWithActiveSessions: number;
    teachersWithActiveSessions: number;
  };
  activeSessions: Array<{
    id: string;
    subject: { id: string; name: string; code: string };
    teacher: { id: string; name: string } | null;
    division: { id: string; name: string } | null;
    classroom: string | null;
    startedAt: string;
    expiresAt: string | null;
    presentCount: number;
    lastMarkedAt: string | null;
  }>;
  hasAnyActivity: boolean;
  serverNow: string;
}

// ---------------------------------------------------------------------------
// Module 7 — Student Attendance Dashboard
// ---------------------------------------------------------------------------

export type AttendanceStanding = 'GOOD' | 'ATTENTION' | 'LOW';
export type RecordStatusValue = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export interface AttendanceTally {
  attended: number;
  /** Null whenever the denominator can't be established — shown as "Not available". */
  eligible: number | null;
  absent: number | null;
  excused: number;
  percentage: number | null;
  standing: AttendanceStanding | null;
}

export interface StudentRecord {
  id: string;
  status: RecordStatusValue;
  method: string | null;
  markedAt: string;
  date: string;
  classStartTime: string;
  classEndTime: string;
  sessionStatus: 'OPEN' | 'CLOSED' | 'EXPIRED';
  subject: { id: string; name: string; code: string };
  teacherName: string | null;
}

export interface StudentSummary {
  student: {
    name: string;
    prn: string;
    rollNumber: string;
    department: string;
    course: string;
    year: string;
    division: string;
    academicYear: string | null;
    enrollmentStatus: 'ACTIVE' | 'INACTIVE';
  };
  policy: {
    rosterPolicy: 'strict' | 'year-wide';
    totalsAvailable: boolean;
    totalsUnavailableReason: string | null;
    goodThreshold: number;
    warningThreshold: number;
    minSessionsForStatus: number;
  };
  overall: AttendanceTally & { subjectsTracked: number };
  inProgress: number;
  subjects: Array<AttendanceTally & { subject: { id: string; name: string; code: string }; lastMarkedAt: string | null }>;
  trend: Array<{ weekStart: string; attended: number; eligible: number | null; percentage: number | null }>;
  recent: StudentRecord[];
  hasAnyData: boolean;
}

export interface StudentHistoryQuery {
  from?: string;
  to?: string;
  subjectId?: string;
  status?: RecordStatusValue;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface StudentHistoryResult {
  records: StudentRecord[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface StudentCalendar {
  month: string;
  totalsAvailable: boolean;
  days: Array<{
    date: string;
    records: StudentRecord[];
    missed: Array<{ sessionId: string; subject: { id: string; name: string; code: string }; classStartTime: string; classEndTime: string }> | null;
  }>;
}

// ---------------------------------------------------------------------------
// Module 8 — Teacher Dashboard & Reports
// ---------------------------------------------------------------------------

export interface DateRange {
  from?: string;
  to?: string;
}

export interface TeacherSubject {
  id: string;
  name: string;
  code: string;
  semester: number;
  course: { name: string; code: string };
  divisions: string[];
}

export interface AttendancePolicyInfo {
  rosterPolicy: 'strict' | 'year-wide';
  goodThreshold: number;
  warningThreshold: number;
  minSessionsForStatus: number;
}

export interface TeacherOptions {
  subjects: TeacherSubject[];
  academicYear: { label: string; startDate: string | null; endDate: string | null } | null;
  semesterDatesAvailable: boolean;
  policy: AttendancePolicyInfo;
}

export interface TeacherDashboard {
  teacher: { name: string; designation: string; department: string; academicYear: string | null };
  range: DateRange;
  policy: AttendancePolicyInfo;
  summary: {
    assignedSubjects: number;
    weeklyScheduledClasses: number;
    completedSessions: number;
    attendanceRecords: number;
    activeSessions: number;
    studentsTracked: number;
    studentsTrackedBasis: 'roster' | 'marked';
  };
  subjects: Array<{
    subject: TeacherSubject;
    sessionsConducted: number;
    completedSessions: number;
    attendanceMarks: number;
    expectedMarks: number | null;
    percentage: number | null;
  }>;
  lowAttendance:
    | {
        available: true;
        total: number;
        preview: Array<{
          student: { id: string; name: string; prn: string; department: string; division: string };
          subject: { id: string; name: string; code: string };
          tally: AttendanceTally;
        }>;
      }
    | { available: false; reason: string };
  recentSessions: import('@/types/admin').AttendanceSessionEntry[];
}

export type TeacherReportType = 'subject' | 'students' | 'session' | 'range' | 'low' | 'summary';

export interface TeacherReportQuery extends DateRange {
  type: TeacherReportType;
  subjectId?: string;
  sessionId?: string;
  status?: RecordStatusValue;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface TeacherReport {
  type: TeacherReportType;
  title: string;
  facultyName: string;
  filters: Array<[string, string]>;
  summary: Array<[string, string]>;
  notes: string[];
  columns: Array<{ key: string; header: string; width: number; align?: 'left' | 'right' }>;
  rows: Array<Record<string, string | number | null>>;
  generatedAt: string;
  truncated: boolean;
}

export interface TeacherStudentDetail {
  student: { id: string; name: string; prn: string; department: string; course: string; year: string; division: string };
  range: DateRange;
  policy: AttendancePolicyInfo;
  subjects: Array<AttendanceTally & { subject: { id: string; name: string; code: string } }>;
  records: Array<{
    id: string;
    status: RecordStatusValue;
    markedAt: string;
    sessionId: string;
    sessionStatus: 'OPEN' | 'CLOSED' | 'EXPIRED';
    date: string;
    classStartTime: string;
    classEndTime: string;
    subject: { id: string; name: string; code: string };
  }>;
  missed: Array<{ sessionId: string; date: string; classStartTime: string; classEndTime: string; subject: { id: string; name: string; code: string } }> | null;
}
