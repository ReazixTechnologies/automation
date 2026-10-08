import type { ReactNode } from 'react';
import { GraduationCap, UserCheck, UserX, Users } from 'lucide-react';
import type { StudentStats as StudentStatsData } from '@/types/student';

interface StatCardProps {
  label: string;
  value: number;
  icon: ReactNode;
  tone: 'navy' | 'success' | 'muted' | 'gold';
}

const TONE_CLASSES: Record<StatCardProps['tone'], string> = {
  navy: 'bg-navy-50 text-navy',
  success: 'bg-success-50 text-success',
  muted: 'bg-canvas text-muted',
  gold: 'bg-gold-50 text-gold-600',
};

function StatCard({ label, value, icon, tone }: StatCardProps) {
  return (
    <div className="flex items-center gap-3.5 rounded-[--radius-card] border border-line bg-surface p-4">
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-[--radius-field] ${TONE_CLASSES[tone]}`}>
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-2xl font-bold leading-tight text-navy">{value}</p>
        <p className="truncate text-xs font-medium text-muted">{label}</p>
      </div>
    </div>
  );
}

/** Management summary only — the full Admin Dashboard is Module 10 (spec §31). */
export function StudentStats({ stats }: { stats: StudentStatsData }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatCard label="Total Students" value={stats.total} tone="navy" icon={<Users aria-hidden="true" className="size-5" />} />
      <StatCard label="Active Students" value={stats.active} tone="success" icon={<UserCheck aria-hidden="true" className="size-5" />} />
      <StatCard label="Inactive Students" value={stats.inactive} tone="muted" icon={<UserX aria-hidden="true" className="size-5" />} />
      <StatCard label="Third Year" value={stats.byYear.THIRD} tone="gold" icon={<GraduationCap aria-hidden="true" className="size-5" />} />
    </div>
  );
}
