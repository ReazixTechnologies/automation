import { CircleCheck } from 'lucide-react';
import { ROLE_CONFIG } from '@/config/roles';
import { useAuth } from '@/hooks/useAuth';
import type { Role } from '@/types/auth';

interface PlaceholderDashboardProps {
  role: Role;
  /** e.g. "Module 8" — which future module delivers the real dashboard. */
  futureModule: string;
}

/** The Dashboard tab for Teacher/Student stays a placeholder until its module (spec §33/§34). */
export function PlaceholderDashboard({ role, futureModule }: PlaceholderDashboardProps) {
  const { user } = useAuth();

  return (
    <div className="rounded-[--radius-card] border border-line bg-surface p-6 sm:p-8">
      <span className="inline-flex items-center gap-2 rounded-full border border-success/25 bg-success-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-success">
        <CircleCheck aria-hidden="true" className="size-3.5" />
        Signed in as {ROLE_CONFIG[role].label}
      </span>

      <h1 className="mt-4 text-2xl font-bold tracking-tight text-navy">Welcome, {user?.name}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{ROLE_CONFIG[role].description}.</p>

      <div className="mt-6 rounded-[--radius-field] border border-dashed border-line-strong bg-canvas p-5">
        <h2 className="text-sm font-semibold text-ink">Dashboard coming in {futureModule}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          Use the sidebar to see your real timetable now — attendance and analytics for this dashboard arrive in a
          later module.
        </p>
      </div>
    </div>
  );
}
