import { CalendarClock, ClipboardCheck, Info, QrCode, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { NotificationType } from '@/types/notifications';

const STYLE: Record<NotificationType, { icon: typeof Info; className: string }> = {
  ATTENDANCE: { icon: ClipboardCheck, className: 'bg-success-50 text-success' },
  SESSION: { icon: QrCode, className: 'bg-navy-50 text-navy' },
  ACADEMIC: { icon: CalendarClock, className: 'bg-gold-50 text-gold-600' },
  SYSTEM: { icon: Info, className: 'bg-navy-50 text-navy' },
  SECURITY: { icon: ShieldAlert, className: 'bg-crimson-50 text-crimson' },
};

export function NotificationTypeIcon({ type, className }: { type: NotificationType; className?: string }) {
  const { icon: Icon, className: tone } = STYLE[type];
  return (
    <span aria-hidden="true" className={cn('flex size-8 shrink-0 items-center justify-center rounded-full', tone, className)}>
      <Icon className="size-4" />
    </span>
  );
}
