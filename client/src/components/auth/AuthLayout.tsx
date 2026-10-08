import type { ReactNode } from 'react';
import { ScanLine } from 'lucide-react';
import { RCPITBranding } from '@/components/branding/RCPITBranding';
import { cn } from '@/lib/cn';
import { AchievementCarousel } from './AchievementCarousel';

interface AuthLayoutProps {
  children: ReactNode;
  /** Hides the achievement panel on single-purpose screens such as 403. */
  showAchievements?: boolean;
}

/**
 * The shared authentication shell.
 *
 * Desktop and tablet: a two-column split — credentials on the left, the
 * institute's achievement showcase on the right. Mobile stacks branding,
 * then the form, then the showcase, so the fields stay above the fold.
 */
export function AuthLayout({ children, showAchievements = true }: AuthLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 lg:flex-row lg:items-stretch lg:gap-12 lg:px-10 lg:py-10">
        {/* Left — authentication. Centres itself on screens without the showcase. */}
        <main
          className={
            showAchievements
              ? 'flex w-full flex-col lg:w-[46%] lg:max-w-[520px]'
              : 'mx-auto flex w-full max-w-[520px] flex-col justify-center'
          }
        >
          <RCPITBranding />

          <div className="mt-6 flex items-center gap-2 rounded-full border border-navy-100 bg-navy-50 px-3 py-1.5 text-navy self-start">
            <ScanLine aria-hidden="true" className="size-3.5" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em]">
              SmartAttend Pro
            </span>
          </div>

          <div
            className={cn(
              'mt-5 rounded-[--radius-card] border border-line bg-surface p-6 shadow-[0_1px_3px_rgba(11,42,74,0.05),0_16px_40px_-24px_rgba(11,42,74,0.30)] sm:p-8',
              // Only stretch to match the showcase column when there is one.
              showAchievements && 'flex-1',
            )}
          >
            {children}
          </div>

          <p className="mt-5 text-center text-[11px] leading-relaxed text-muted lg:text-left">
            Department of Information Technology · Shirpur Education Society
            <br />
            SmartAttend Pro — Intelligent QR-Based Attendance Management System
          </p>
        </main>

        {/* Right — achievement showcase */}
        {showAchievements && (
          <aside className="flex w-full flex-col lg:w-[54%]">
            <AchievementCarousel className="flex-1" />
          </aside>
        )}
      </div>
    </div>
  );
}
