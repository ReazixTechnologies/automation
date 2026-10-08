import { cn } from '@/lib/cn';

interface RCPITBrandingProps {
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * The institutional lockup: SES crest, institute name, autonomous-status line.
 * Used at the top of every authentication screen and in the portal headers.
 */
export function RCPITBranding({ size = 'md', className }: RCPITBrandingProps) {
  const isCompact = size === 'sm';

  return (
    <div className={cn('flex items-center gap-3', className)}>
      <img
        src="/assets/college/rcpit-logo.png"
        alt="Shirpur Education Society crest"
        className={cn('w-auto shrink-0', isCompact ? 'h-9' : 'h-12')}
      />

      <div className="min-w-0">
        <p
          className={cn(
            'font-bold uppercase leading-tight tracking-[0.08em] text-navy',
            isCompact ? 'text-[11px]' : 'text-xs',
          )}
        >
          R. C. Patel
        </p>
        <p
          className={cn(
            'font-semibold uppercase leading-tight tracking-[0.04em] text-navy',
            isCompact ? 'text-[11px]' : 'text-[13px]',
          )}
        >
          Institute of Technology, Shirpur
        </p>

        {/* The navy/gold rule echoes the divider used on institute stationery. */}
        <div className="mt-1 flex h-[3px] w-full max-w-[210px] overflow-hidden rounded-full">
          <span className="h-full flex-1 bg-navy" />
          <span className="h-full flex-1 bg-gold" />
        </div>

        <p className={cn('mt-1 text-muted', isCompact ? 'text-[10px]' : 'text-[11px]')}>
          An Autonomous Institute
        </p>
      </div>
    </div>
  );
}
