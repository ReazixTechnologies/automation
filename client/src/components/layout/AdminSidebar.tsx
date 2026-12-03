import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Radio,
  Activity,
  BookOpen,
  Building2,
  CalendarClock,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  ClipboardPen,
  Inbox,
  GraduationCap,
  LayoutDashboard,
  Settings,
  UserCircle,
  UserCog,
  Users,
  Users2,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { REGISTRATIONS_CHANGED_EVENT, registrationsApi } from '@/lib/registrationsApi';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  /** Shows the pending registration count next to the label. */
  badge?: 'registrations';
}

interface NavGroup {
  /** Omitted for a standalone top-level item (Dashboard, Profile) — no section label rendered. */
  title?: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  { items: [{ label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true }] },
  {
    title: 'Academic',
    items: [
      { label: 'Departments', to: '/admin/departments', icon: Building2 },
      { label: 'Courses', to: '/admin/courses', icon: GraduationCap },
      { label: 'Academic Years', to: '/admin/academic-years', icon: CalendarRange },
      { label: 'Subjects', to: '/admin/subjects', icon: ClipboardList },
      { label: 'Faculty Assignments', to: '/admin/faculty-assignments', icon: ClipboardCheck },
      { label: 'Divisions', to: '/admin/divisions', icon: Users2 },
    ],
  },
  {
    title: 'People',
    items: [
      { label: 'Requests', to: '/admin/requests', icon: Inbox, badge: 'registrations' },
      { label: 'Students', to: '/admin/students', icon: Users },
      { label: 'Faculty', to: '/admin/faculty', icon: BookOpen },
      { label: 'Users & Roles', to: '/admin/users', icon: UserCog },
    ],
  },
  {
    title: 'Scheduling',
    items: [{ label: 'Timetable', to: '/admin/timetable', icon: CalendarClock }],
  },
  {
    title: 'Attendance',
    items: [
      { label: 'Live Monitor', to: '/admin/attendance/live', icon: Radio },
      { label: 'Sessions', to: '/admin/attendance/sessions', icon: ClipboardCheck },
      { label: 'Records', to: '/admin/attendance/records', icon: ClipboardList },
    ],
  },
  {
    title: 'Examinations',
    items: [{ label: 'Marks', to: '/admin/marks', icon: ClipboardPen }],
  },
  {
    title: 'System',
    items: [
      { label: 'Activity Logs', to: '/admin/activity', icon: Activity },
      { label: 'Settings', to: '/admin/settings', icon: Settings },
    ],
  },
  { items: [{ label: 'Profile', to: '/admin/profile', icon: UserCircle }] },
];

interface AdminSidebarProps {
  onNavigate?: () => void;
}

function usePendingRegistrations(): number {
  const [pending, setPending] = useState(0);
  const { pathname } = useLocation();

  useEffect(() => {
    let cancelled = false;
    const refresh = () =>
      registrationsApi
        .count()
        .then(({ pending: next }) => {
          if (!cancelled) setPending(next);
        })
        .catch(() => {});
    refresh();
    window.addEventListener(REGISTRATIONS_CHANGED_EVENT, refresh);
    return () => {
      cancelled = true;
      window.removeEventListener(REGISTRATIONS_CHANGED_EVENT, refresh);
    };
  }, [pathname]);

  return pending;
}

export function AdminSidebar({ onNavigate }: AdminSidebarProps) {
  const pendingRegistrations = usePendingRegistrations();

  return (
    <nav aria-label="Admin navigation" className="flex h-full flex-col gap-1 overflow-y-auto p-3">
      {NAV_GROUPS.map((group, index) => (
        <div key={group.title ?? `group-${index}`} className={index > 0 ? 'mt-3' : undefined}>
          {group.title && (
            <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wide text-muted">{group.title}</p>
          )}
          <div className="flex flex-col gap-1">
            {group.items.map(({ label, to, icon: Icon, end, badge }) => (
              <NavLink
                key={label}
                to={to}
                end={end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-[--radius-field] px-3 py-2.5 text-sm font-semibold transition-colors',
                    isActive ? 'bg-navy text-white' : 'text-ink hover:bg-navy-50',
                  )
                }
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                {label}
                {badge === 'registrations' && pendingRegistrations > 0 && (
                  <span
                    aria-label={`${pendingRegistrations} pending`}
                    className="ml-auto rounded-full bg-warning px-2 py-0.5 text-[11px] font-bold leading-none text-white"
                  >
                    {pendingRegistrations}
                  </span>
                )}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}
