import { Navigate, Route, Routes } from 'react-router-dom';
import { CalendarClock, ClipboardPen, FileBarChart, History, LayoutDashboard, QrCode, ScanLine } from 'lucide-react';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { CollegeBackground } from '@/components/branding/CollegeBackground';
import { LoadingScreen } from '@/components/ui/LoadingScreen';
import { homePathForRole } from '@/config/roles';
import { useAuth } from '@/hooks/useAuth';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { PublicOnlyRoute } from '@/routes/PublicOnlyRoute';
import { RoleRoute } from '@/routes/RoleRoute';
import ForgotPasswordPage from '@/pages/ForgotPasswordPage';
import LoginPage from '@/pages/LoginPage';
import NotFoundPage from '@/pages/NotFoundPage';
import RegisterPage from '@/pages/RegisterPage';
import UnauthorizedPage from '@/pages/UnauthorizedPage';
import NotificationsPage from '@/pages/NotificationsPage';
import DashboardPage from '@/pages/admin/DashboardPage';
import StudentProfilePage from '@/pages/admin/StudentProfilePage';
import StudentsPage from '@/pages/admin/StudentsPage';
import DepartmentsPage from '@/pages/admin/DepartmentsPage';
import CoursesPage from '@/pages/admin/CoursesPage';
import SubjectsPage from '@/pages/admin/SubjectsPage';
import SubjectDetailPage from '@/pages/admin/SubjectDetailPage';
import DivisionsPage from '@/pages/admin/DivisionsPage';
import AcademicYearsPage from '@/pages/admin/AcademicYearsPage';
import FacultyPage from '@/pages/admin/FacultyPage';
import FacultyProfilePage from '@/pages/admin/FacultyProfilePage';
import FacultyAssignmentsPage from '@/pages/admin/FacultyAssignmentsPage';
import TimetablePage from '@/pages/admin/TimetablePage';
import UsersPage from '@/pages/admin/UsersPage';
import RegistrationRequestsPage from '@/pages/admin/RegistrationRequestsPage';
import ActivityLogPage from '@/pages/admin/ActivityLogPage';
import AttendanceSessionsPage from '@/pages/admin/AttendanceSessionsPage';
import AttendanceSessionDetailPage from '@/pages/admin/AttendanceSessionDetailPage';
import AttendanceLivePage from '@/pages/admin/AttendanceLivePage';
import AttendanceRecordsPage from '@/pages/admin/AttendanceRecordsPage';
import AdminProfilePage from '@/pages/admin/AdminProfilePage';
import AdminSettingsPage from '@/pages/admin/AdminSettingsPage';
import TeacherDashboardPage from '@/pages/teacher/TeacherDashboardPage';
import TeacherTimetablePage from '@/pages/teacher/TeacherTimetablePage';
import TeacherAttendancePage from '@/pages/teacher/TeacherAttendancePage';
import TeacherAttendanceSessionPage from '@/pages/teacher/TeacherAttendanceSessionPage';
import TeacherSessionHistoryPage from '@/pages/teacher/TeacherSessionHistoryPage';
import TeacherReportsPage from '@/pages/teacher/TeacherReportsPage';
import TeacherStudentAttendancePage from '@/pages/teacher/TeacherStudentAttendancePage';
import StudentDashboardPage from '@/pages/student/StudentDashboardPage';
import StudentTimetablePage from '@/pages/student/StudentTimetablePage';
import StudentScanPage from '@/pages/student/StudentScanPage';
import StudentAttendanceHistoryPage from '@/pages/student/StudentAttendanceHistoryPage';
import StudentMarksPage from '@/pages/student/StudentMarksPage';
import AssessmentsPage from '@/pages/marks/AssessmentsPage';
import AssessmentDetailPage from '@/pages/marks/AssessmentDetailPage';

const TEACHER_NAV = [
  { label: 'Dashboard', to: '/teacher', icon: LayoutDashboard, end: true },
  { label: 'My Timetable', to: '/teacher/timetable', icon: CalendarClock },
  { label: 'Take Attendance', to: '/teacher/attendance', icon: QrCode, end: true },
  { label: 'Session History', to: '/teacher/attendance/history', icon: History },
  { label: 'Marks', to: '/teacher/marks', icon: ClipboardPen },
  { label: 'Reports', to: '/teacher/reports', icon: FileBarChart },
];

const STUDENT_NAV = [
  { label: 'Dashboard', to: '/student', icon: LayoutDashboard, end: true },
  { label: 'My Timetable', to: '/student/timetable', icon: CalendarClock },
  { label: 'Scan Attendance', to: '/student/attendance', icon: ScanLine, end: true },
  { label: 'Attendance History', to: '/student/attendance/history', icon: History },
  { label: 'My Marks', to: '/student/marks', icon: ClipboardPen },
];

/** Sends "/" to the right place: a portal when signed in, otherwise login. */
/** "/notifications" → the signed-in role's own notification center. */
function NotificationsRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <LoadingScreen />;
  return <Navigate to={user ? `${homePathForRole(user.role)}/notifications` : '/login'} replace />;
}

function RootRedirect() {
  const { user, isLoading } = useAuth();

  if (isLoading) return <LoadingScreen />;
  return <Navigate to={user ? homePathForRole(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <>
      {/* The campus backdrop sits behind every route. */}
      <CollegeBackground />

      <Routes>
        <Route path="/" element={<RootRedirect />} />

        {/* Signed-out screens. An authenticated user is redirected onward. */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />

        {/* Everything below requires a valid server-verified session. */}
        <Route element={<ProtectedRoute />}>
          <Route path="/notifications" element={<NotificationsRedirect />} />
          <Route element={<RoleRoute allow={['ADMIN']} />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="students" element={<StudentsPage />} />
              <Route path="students/:id" element={<StudentProfilePage />} />
              <Route path="faculty" element={<FacultyPage />} />
              <Route path="faculty/:id" element={<FacultyProfilePage />} />
              <Route path="departments" element={<DepartmentsPage />} />
              <Route path="courses" element={<CoursesPage />} />
              <Route path="subjects" element={<SubjectsPage />} />
              <Route path="subjects/:id" element={<SubjectDetailPage />} />
              <Route path="divisions" element={<DivisionsPage />} />
              <Route path="academic-years" element={<AcademicYearsPage />} />
              <Route path="faculty-assignments" element={<FacultyAssignmentsPage />} />
              <Route path="timetable" element={<TimetablePage />} />
              <Route path="users" element={<UsersPage />} />
              <Route path="requests" element={<RegistrationRequestsPage />} />
              <Route path="activity" element={<ActivityLogPage />} />
              <Route path="attendance/live" element={<AttendanceLivePage />} />
              <Route path="attendance/sessions" element={<AttendanceSessionsPage />} />
              <Route path="attendance/sessions/:id" element={<AttendanceSessionDetailPage />} />
              <Route path="attendance/records" element={<AttendanceRecordsPage />} />
              <Route path="marks" element={<AssessmentsPage key="admin" role="ADMIN" />} />
              <Route path="marks/:id" element={<AssessmentDetailPage role="ADMIN" />} />
              <Route path="profile" element={<AdminProfilePage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
            </Route>
          </Route>

          <Route element={<RoleRoute allow={['TEACHER']} />}>
            <Route path="/teacher" element={<PortalLayout role="TEACHER" navItems={TEACHER_NAV} />}>
              <Route index element={<TeacherDashboardPage />} />
              <Route path="timetable" element={<TeacherTimetablePage />} />
              <Route path="attendance" element={<TeacherAttendancePage />} />
              <Route path="attendance/session/:id" element={<TeacherAttendanceSessionPage />} />
              <Route path="attendance/history" element={<TeacherSessionHistoryPage />} />
              <Route path="marks" element={<AssessmentsPage key="teacher" role="TEACHER" />} />
              <Route path="marks/:id" element={<AssessmentDetailPage role="TEACHER" />} />
              <Route path="reports" element={<TeacherReportsPage />} />
              <Route path="reports/students" element={<Navigate to="/teacher/reports?type=students" replace />} />
              <Route path="students/:id/attendance" element={<TeacherStudentAttendancePage />} />
              <Route path="notifications" element={<NotificationsPage />} />
            </Route>
          </Route>

          <Route element={<RoleRoute allow={['STUDENT']} />}>
            <Route path="/student" element={<PortalLayout role="STUDENT" navItems={STUDENT_NAV} />}>
              <Route index element={<StudentDashboardPage />} />
              <Route path="timetable" element={<StudentTimetablePage />} />
              <Route path="attendance" element={<StudentScanPage />} />
              <Route path="attendance/history" element={<StudentAttendanceHistoryPage />} />
              <Route path="marks" element={<StudentMarksPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
