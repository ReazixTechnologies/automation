import { forwardRef, type ReactNode, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  /** Rendered as the first, disabled option — e.g. "Select department". Omit for a filter select that starts at "All". */
  placeholder?: string;
  options: SelectOption[];
  error?: string;
  hint?: string;
  hideLabel?: boolean;
  icon?: ReactNode;
}

/** A native <select> styled to match TextField, used for both form fields and table filters. */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, placeholder, options, error, hint, hideLabel = false, icon, id, className, ...rest },
  ref,
) {
  const selectId = id ?? rest.name ?? label.toLowerCase().replace(/\s+/g, '-');
  const errorId = `${selectId}-error`;
  const hintId = `${selectId}-hint`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={selectId} className={cn('text-sm font-medium text-ink', hideLabel && 'sr-only')}>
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

        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={cn(
            'min-h-11 w-full appearance-none bg-transparent py-2 pr-1 text-sm text-ink outline-none',
            className,
          )}
          {...rest}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted" />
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
