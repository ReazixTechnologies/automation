import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { PortalSidebar, type PortalNavItem } from '@/components/layout/PortalSidebar';
import { RCPITBranding } from '@/components/branding/RCPITBranding';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { Button } from '@/components/ui/Button';
import { ROLE_CONFIG } from '@/config/roles';
import { useAuth } from '@/hooks/useAuth';
import type { Role } from '@/types/auth';

interface PortalLayoutProps {
  role: Role;
  navItems: PortalNavItem[];
}

/**
 * The Teacher/Student shell: sidebar + topbar + routed content, the same
 * structural pattern as `AdminLayout`. Introduced for Module 4 because "My
 * Timetable" needs persistent navigation — the Module 1 placeholder
 * `PortalShell` (a single static page, no nested routes) no longer fits
 * (spec §33/§34).
 */
export function PortalLayout({ role, navItems }: PortalLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const handleLogout = async () => {
    setIsSigningOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-sm print:hidden">
        <div className="flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open navigation"
              className="flex size-9 items-center justify-center rounded-[--radius-field] text-navy transition-colors hover:bg-navy-50 lg:hidden"
            >
              <Menu aria-hidden="true" className="size-5" />
            </button>
            <RCPITBranding size="sm" />
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <NotificationBell />
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold leading-tight text-ink">{user?.name}</p>
              <p className="text-[11px] leading-tight text-muted">
                {ROLE_CONFIG[role].label} · {user?.email}
              </p>
            </div>

            <Button variant="secondary" onClick={handleLogout} isLoading={isSigningOut} loadingLabel="Signing out…">
              <LogOut aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 items-start gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <aside className="sticky top-[73px] hidden w-60 shrink-0 rounded-[--radius-card] border border-line bg-surface lg:block print:!hidden">
          <PortalSidebar items={navItems} />
        </aside>

        {isSidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div aria-hidden="true" onClick={() => setIsSidebarOpen(false)} className="absolute inset-0 bg-navy/30" />
            <div className="relative flex h-dvh w-64 flex-col bg-surface shadow-xl">
              <div className="flex items-center justify-between border-b border-line p-3">
                <RCPITBranding size="sm" />
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen(false)}
                  aria-label="Close navigation"
                  className="flex size-9 items-center justify-center rounded-[--radius-field] text-muted hover:bg-navy-50 hover:text-navy"
                >
                  <X aria-hidden="true" className="size-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                <PortalSidebar items={navItems} onNavigate={() => setIsSidebarOpen(false)} />
              </div>
            </div>
          </div>
        )}

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
