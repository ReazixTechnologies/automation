import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/cn';

export interface PortalNavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ 'aria-hidden'?: boolean | 'true' | 'false'; className?: string }>;
  end?: boolean;
}

interface PortalSidebarProps {
  items: PortalNavItem[];
  onNavigate?: () => void;
}

/** The Teacher/Student equivalent of `AdminSidebar` — same visual pattern, a shorter nav list (spec §33/§34). */
export function PortalSidebar({ items, onNavigate }: PortalSidebarProps) {
  return (
    <nav aria-label="Portal navigation" className="flex h-full flex-col gap-1 p-3">
      {items.map(({ label, to, icon: Icon, end }) => (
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
        </NavLink>
      ))}
    </nav>
  );
}
