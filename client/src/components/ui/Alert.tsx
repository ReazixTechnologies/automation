import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/cn';

type Tone = 'error' | 'success' | 'warning' | 'info';

const TONES: Record<Tone, { wrapper: string; icon: typeof Info; iconClass: string }> = {
  error: {
    wrapper: 'border-danger/25 bg-danger-50 text-danger',
    icon: AlertCircle,
    iconClass: 'text-danger',
  },
  success: {
    wrapper: 'border-success/25 bg-success-50 text-success',
    icon: CheckCircle2,
    iconClass: 'text-success',
  },
  warning: {
    wrapper: 'border-warning/30 bg-warning-50 text-ink',
    icon: TriangleAlert,
    iconClass: 'text-warning',
  },
  info: {
    wrapper: 'border-navy-100 bg-navy-50 text-navy',
    icon: Info,
    iconClass: 'text-navy',
  },
};

interface AlertProps {
  tone?: Tone;
  title?: string;
  children: ReactNode;
  className?: string;
}

export function Alert({ tone = 'info', title, children, className }: AlertProps) {
  const { wrapper, icon: Icon, iconClass } = TONES[tone];

  return (
    <div
      // Errors interrupt; everything else is announced politely when convenient.
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex gap-2.5 rounded-[--radius-field] border p-3', wrapper, className)}
    >
      <Icon aria-hidden="true" className={cn('mt-0.5 size-4 shrink-0', iconClass)} />
      <div className="min-w-0 text-sm leading-relaxed">
        {title && <p className="font-semibold">{title}</p>}
        <div className={title ? 'mt-0.5' : undefined}>{children}</div>
      </div>
    </div>
  );
}
