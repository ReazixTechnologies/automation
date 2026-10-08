import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { TextField } from './TextField';

interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  icon?: ReactNode;
  error?: string;
  hint?: string;
}

/**
 * A password field with a show/hide toggle. The toggle is a real button with an
 * accessible name that changes with its state, so it is reachable by keyboard
 * and announced correctly rather than being an unlabelled icon.
 */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput({ label, icon, error, hint, ...rest }, ref) {
    const [isVisible, setIsVisible] = useState(false);
    const generatedId = useId();
    const inputId = rest.id ?? rest.name ?? generatedId;

    return (
      <TextField
        ref={ref}
        id={inputId}
        label={label}
        icon={icon}
        error={error}
        hint={hint}
        type={isVisible ? 'text' : 'password'}
        trailing={
          <button
            type="button"
            onClick={() => setIsVisible((visible) => !visible)}
            aria-label={isVisible ? 'Hide password' : 'Show password'}
            aria-pressed={isVisible}
            aria-controls={inputId}
            className="-mr-1 flex size-9 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-navy-50 hover:text-navy"
          >
            {isVisible ? (
              <EyeOff aria-hidden="true" className="size-4" />
            ) : (
              <Eye aria-hidden="true" className="size-4" />
            )}
          </button>
        }
        {...rest}
      />
    );
  },
);
