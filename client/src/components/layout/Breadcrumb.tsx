import { Fragment } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

/** Static segment → label map, not a fake/generated trail — every path here is a route that actually exists. */
const SEGMENT_LABELS: Record<string, string> = {
  admin: 'Dashboard',
  students: 'Students',
  faculty: 'Faculty',
  departments: 'Departments',
  courses: 'Courses',
  'academic-years': 'Academic Years',
  subjects: 'Subjects',
  divisions: 'Divisions',
  'faculty-assignments': 'Faculty Assignments',
  timetable: 'Timetable',
  attendance: 'Attendance',
  live: 'Live Monitor',
  notifications: 'Notifications',
  sessions: 'Sessions',
  records: 'Records',
  users: 'Users & Roles',
  activity: 'Activity Logs',
  settings: 'Settings',
  profile: 'Profile',
};

function labelFor(segment: string): string {
  if (SEGMENT_LABELS[segment]) return SEGMENT_LABELS[segment];
  // A dynamic id segment (e.g. a student/faculty id) — not user-facing text we can look up.
  return 'Details';
}

/** Derived purely from the current route — never a fabricated trail. */
export function Breadcrumb() {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);

  if (segments.length <= 1) return null;

  let path = '';
  const crumbs = segments.map((segment, index) => {
    path += `/${segment}`;
    return { label: labelFor(segment), path, isLast: index === segments.length - 1 };
  });

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted">
      {crumbs.map((crumb) => (
        <Fragment key={crumb.path}>
          {crumb.isLast ? (
            <span className="font-semibold text-ink">{crumb.label}</span>
          ) : (
            <Link to={crumb.path} className="hover:text-navy hover:underline">
              {crumb.label}
            </Link>
          )}
          {!crumb.isLast && <ChevronRight aria-hidden="true" className="size-3 shrink-0" />}
        </Fragment>
      ))}
    </nav>
  );
}
