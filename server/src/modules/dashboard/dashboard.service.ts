import { prisma } from '../../lib/prisma';

export interface DashboardStats {
  totalStudents: number;
  activeStudents: number;
  totalFaculty: number;
  activeFaculty: number;
  totalDepartments: number;
  totalSubjects: number;
  totalCourses: number;
  activeAcademicYear: { id: string; label: string } | null;
  totalTimetableEntries: number;
  activeTimetableEntries: number;
  totalAttendanceSessions: number;
  todayAttendanceRecords: number;
  totalUsers: number;
  activeUsers: number;
}

/** Every number here is a real COUNT query — nothing hardcoded (spec §"Dashboard Data"). */
export async function getDashboardStats(): Promise<DashboardStats> {
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const todayEnd = new Date(todayStart);
  todayEnd.setUTCDate(todayEnd.getUTCDate() + 1);

  const [
    totalStudents,
    activeStudents,
    totalFaculty,
    activeFaculty,
    totalDepartments,
    totalSubjects,
    totalCourses,
    activeAcademicYear,
    totalTimetableEntries,
    activeTimetableEntries,
    totalAttendanceSessions,
    todayAttendanceRecords,
    totalUsers,
    activeUsers,
  ] = await Promise.all([
    prisma.student.count(),
    prisma.student.count({ where: { enrollmentStatus: 'ACTIVE' } }),
    prisma.teacher.count(),
    prisma.teacher.count({ where: { status: 'ACTIVE' } }),
    prisma.academicDepartment.count({ where: { status: 'ACTIVE' } }),
    prisma.academicSubject.count({ where: { status: 'ACTIVE' } }),
    prisma.academicCourse.count({ where: { status: 'ACTIVE' } }),
    prisma.academicSession.findFirst({ where: { status: 'ACTIVE' }, select: { id: true, label: true } }),
    prisma.timetable.count(),
    prisma.timetable.count({ where: { status: 'ACTIVE' } }),
    prisma.attendanceSession.count(),
    prisma.attendanceRecord.count({ where: { markedAt: { gte: todayStart, lt: todayEnd } } }),
    prisma.user.count(),
    prisma.user.count({ where: { isActive: true } }),
  ]);

  return {
    totalStudents,
    activeStudents,
    totalFaculty,
    activeFaculty,
    totalDepartments,
    totalSubjects,
    totalCourses,
    activeAcademicYear,
    totalTimetableEntries,
    activeTimetableEntries,
    totalAttendanceSessions,
    todayAttendanceRecords,
    totalUsers,
    activeUsers,
  };
}
