import { Loader2 } from 'lucide-react';

/** Shown while the app asks the server whether the stored session is still valid. */
export function LoadingScreen({ message = 'Checking your session…' }: { message?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-canvas px-6 text-center"
    >
      <img
        src="/assets/college/rcpit-logo.png"
        alt=""
        aria-hidden="true"
        className="h-14 w-auto opacity-90"
      />
      <div className="flex items-center gap-2 text-sm font-medium text-muted">
        <Loader2 aria-hidden="true" className="size-4 animate-spin text-navy" />
        {message}
      </div>
    </div>
  );
}
