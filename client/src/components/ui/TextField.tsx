import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Rendered inside the field on the left; decorative, so it is aria-hidden. */
  icon?: ReactNode;
  error?: string;
  hint?: string;
  /** Extra node placed after the input, e.g. the password visibility toggle. */
  trailing?: ReactNode;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, icon, error, hint, trailing, id, className, ...rest },
  ref,
) {
  const inputId = id ?? rest.name ?? label.toLowerCase().replace(/\s+/g, '-');
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-ink">
        {label}
      </label>

      <div
        className={cn(
          'flex items-center gap-2 rounded-[--radius-field] border bg-surface px-3',
          'transition-colors duration-150 focus-within:border-navy',
          error ? 'border-danger' : 'border-line-strong',
        )}
      >
        {icon && (
          <span aria-hidden="true" className="shrink-0 text-muted">
            {icon}
          </span>
        )}

        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={cn(
            'min-h-11 w-full bg-transparent py-2 text-sm text-ink outline-none',
            'placeholder:text-muted/70',
            className,
          )}
          {...rest}
        />

        {trailing}
      </div>

      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
