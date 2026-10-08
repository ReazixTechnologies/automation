import { Navigate, Route, Routes } from 'react-router-dom';
import { CalendarClock, LayoutDashboard } from 'lucide-react';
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
import ActivityLogPage from '@/pages/admin/ActivityLogPage';
import AttendanceSessionsPage from '@/pages/admin/AttendanceSessionsPage';
import AttendanceRecordsPage from '@/pages/admin/AttendanceRecordsPage';
import AdminProfilePage from '@/pages/admin/AdminProfilePage';
import AdminSettingsPage from '@/pages/admin/AdminSettingsPage';
import TeacherDashboardPage from '@/pages/teacher/TeacherDashboardPage';
import TeacherTimetablePage from '@/pages/teacher/TeacherTimetablePage';
import StudentDashboardPage from '@/pages/student/StudentDashboardPage';
import StudentTimetablePage from '@/pages/student/StudentTimetablePage';

const TEACHER_NAV = [
  { label: 'Dashboard', to: '/teacher', icon: LayoutDashboard, end: true },
  { label: 'My Timetable', to: '/teacher/timetable', icon: CalendarClock },
];

const STUDENT_NAV = [
  { label: 'Dashboard', to: '/student', icon: LayoutDashboard, end: true },
  { label: 'My Timetable', to: '/student/timetable', icon: CalendarClock },
];

/** Sends "/" to the right place: a portal when signed in, otherwise login. */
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
              <Route path="activity" element={<ActivityLogPage />} />
              <Route path="attendance/sessions" element={<AttendanceSessionsPage />} />
              <Route path="attendance/records" element={<AttendanceRecordsPage />} />
              <Route path="profile" element={<AdminProfilePage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>
          </Route>

          <Route element={<RoleRoute allow={['TEACHER']} />}>
            <Route path="/teacher" element={<PortalLayout role="TEACHER" navItems={TEACHER_NAV} />}>
              <Route index element={<TeacherDashboardPage />} />
              <Route path="timetable" element={<TeacherTimetablePage />} />
            </Route>
          </Route>

          <Route element={<RoleRoute allow={['STUDENT']} />}>
            <Route path="/student" element={<PortalLayout role="STUDENT" navItems={STUDENT_NAV} />}>
              <Route index element={<StudentDashboardPage />} />
              <Route path="timetable" element={<StudentTimetablePage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
