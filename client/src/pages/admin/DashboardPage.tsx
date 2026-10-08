import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  Building2,
  CalendarClock,
  CalendarRange,
  ClipboardCheck,
  GraduationCap,
  Plus,
  UserCog,
  Users,
} from 'lucide-react';
import { dashboardApi } from '@/lib/adminApi';
import type { AuditLogEntry, DashboardStats } from '@/types/admin';

interface KpiCardProps {
  label: string;
  value: number | string;
  sublabel?: string;
  icon: typeof Users;
}

function KpiCard({ label, value, sublabel, icon: Icon }: KpiCardProps) {
  return (
    <div className="rounded-[--radius-card] border border-line bg-surface p-5">
      <div className="flex items-center justify-between">
        <span className="flex size-10 items-center justify-center rounded-[--radius-field] bg-navy-50 text-navy">
          <Icon aria-hidden="true" className="size-5" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-bold text-navy">{value}</p>
      <p className="text-sm font-medium text-ink">{label}</p>
      {sublabel && <p className="mt-0.5 text-xs text-muted">{sublabel}</p>}
    </div>
  );
}

interface QuickAction {
  label: string;
  to: string;
  icon: typeof Plus;
}

const QUICK_ACTIONS: QuickAction[] = [
  { label: 'Add Student', to: '/admin/students', icon: Plus },
  { label: 'Add Faculty', to: '/admin/faculty', icon: Plus },
  { label: 'Add Subject', to: '/admin/subjects', icon: Plus },
  { label: 'Add Timetable Entry', to: '/admin/timetable', icon: Plus },
  { label: 'View Attendance', to: '/admin/attendance/sessions', icon: ClipboardCheck },
  { label: 'Manage Academic Data', to: '/admin/departments', icon: Building2 },
];

function timeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsStatus, setStatsStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [activity, setActivity] = useState<AuditLogEntry[] | null>(null);

  useEffect(() => {
    dashboardApi
      .getStats()
      .then((data) => {
        setStats(data);
        setStatsStatus('ready');
      })
      .catch(() => setStatsStatus('error'));
    dashboardApi
      .getRecentActivity()
      .then((data) => setActivity(data.logs))
      .catch(() => setActivity([]));
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-muted">Institute-wide overview, generated from the live database.</p>
      </div>

      {statsStatus === 'loading' && (
        <div className="rounded-[--radius-card] border border-line bg-surface px-6 py-10 text-center text-sm text-muted">
          Loading overview…
        </div>
      )}

      {statsStatus === 'error' && (
        <div className="rounded-[--radius-card] border border-line bg-surface px-6 py-10 text-center text-sm text-muted">
          Unable to load dashboard statistics.
        </div>
      )}

      {statsStatus === 'ready' && stats && (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            <KpiCard label="Total Students" value={stats.totalStudents} sublabel={`${stats.activeStudents} active`} icon={Users} />
            <KpiCard label="Total Faculty" value={stats.totalFaculty} sublabel={`${stats.activeFaculty} active`} icon={BookOpen} />
            <KpiCard label="Subjects" value={stats.totalSubjects} sublabel={`${stats.totalCourses} courses`} icon={GraduationCap} />
            <KpiCard
              label="Active Academic Year"
              value={stats.activeAcademicYear?.label ?? 'Not available'}
              icon={CalendarRange}
            />
            <KpiCard
              label="Timetable Entries"
              value={stats.activeTimetableEntries}
              sublabel={`${stats.totalTimetableEntries} total`}
              icon={CalendarClock}
            />
            <KpiCard label="Attendance Sessions" value={stats.totalAttendanceSessions} icon={ClipboardCheck} />
            <KpiCard label="Today's Attendance" value={stats.todayAttendanceRecords} icon={Activity} />
            <KpiCard label="System Users" value={stats.totalUsers} sublabel={`${stats.activeUsers} active`} icon={UserCog} />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-[--radius-card] border border-line bg-surface p-5 lg:col-span-2">
              <h2 className="text-sm font-bold uppercase tracking-wide text-navy">Quick Actions</h2>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {QUICK_ACTIONS.map((action) => (
                  <Link
                    key={action.label}
                    to={action.to}
                    className="flex flex-col items-center gap-2 rounded-[--radius-field] border border-line-strong px-3 py-4 text-center text-xs font-semibold text-ink transition-colors hover:border-navy-100 hover:bg-navy-50"
                  >
                    <action.icon aria-hidden="true" className="size-5 text-navy" />
                    {action.label}
                  </Link>
                ))}
              </div>
            </div>

            <div className="rounded-[--radius-card] border border-line bg-surface p-5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-navy">Recent Activity</h2>
              {activity === null ? (
                <p className="mt-3 text-sm text-muted">Loading…</p>
              ) : activity.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No recent activity available.</p>
              ) : (
                <div className="mt-3 flex flex-col divide-y divide-line">
                  {activity.map((entry) => (
                    <div key={entry.id} className="py-2.5 first:pt-0 last:pb-0">
                      <p className="text-sm text-ink">{entry.description}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {entry.userName} · {timeAgo(entry.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              <Link to="/admin/activity" className="mt-3 inline-block text-xs font-semibold text-navy hover:underline">
                View all activity →
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
