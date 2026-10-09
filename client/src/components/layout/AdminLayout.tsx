import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { AdminProfileMenu } from '@/components/layout/AdminProfileMenu';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { AdminSidebar } from '@/components/layout/AdminSidebar';
import { Breadcrumb } from '@/components/layout/Breadcrumb';
import { RCPITBranding } from '@/components/branding/RCPITBranding';

/**
 * The real Admin shell: sidebar + topbar + routed content. Introduced for
 * Module 2 because Student Management needs persistent navigation. Teacher
 * and Student get the equivalent `PortalLayout` from Module 4 onward.
 */
export function AdminLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-sm">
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

          <div className="flex items-center gap-2">
            <NotificationBell />
            <AdminProfileMenu />
          </div>
        </div>
        <div className="border-t border-line/60 px-4 py-2 sm:px-6">
          <Breadcrumb />
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 items-start gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <aside className="sticky top-[73px] hidden w-60 shrink-0 rounded-[--radius-card] border border-line bg-surface lg:block">
          <AdminSidebar />
        </aside>

        {/* Mobile off-canvas sidebar */}
        {isSidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div
              aria-hidden="true"
              onClick={() => setIsSidebarOpen(false)}
              className="absolute inset-0 bg-navy/30"
            />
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
                <AdminSidebar onNavigate={() => setIsSidebarOpen(false)} />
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
