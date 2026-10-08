import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  isLoading?: boolean;
  /** Replaces the label while `isLoading` is true, e.g. "Signing in…". */
  loadingLabel?: string;
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-navy text-white hover:bg-navy-700 active:bg-navy-700 border border-navy',
  secondary: 'bg-surface text-navy border border-line-strong hover:bg-navy-50',
  ghost: 'bg-transparent text-navy border border-transparent hover:bg-navy-50',
};

export function Button({
  variant = 'primary',
  isLoading = false,
  loadingLabel,
  fullWidth = false,
  className,
  disabled,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      // Disabling while loading is what actually prevents a double submit.
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-[--radius-field] px-5',
        'text-sm font-semibold tracking-wide transition-colors duration-150',
        'disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTS[variant],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {isLoading && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
      {isLoading && loadingLabel ? loadingLabel : children}
    </button>
  );
}
