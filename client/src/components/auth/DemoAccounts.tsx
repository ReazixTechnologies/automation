import { ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { Role } from '@/types/auth';

/**
 * Development convenience: one-click fill for the seeded demo accounts.
 *
 * Rendered only in a development build (`import.meta.env.DEV`), so the panel
 * and the demo password never reach a production bundle. These credentials
 * exist purely to exercise role-based routing — they are not real institutional
 * accounts. See `server/prisma/seed.ts`.
 */
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD ?? 'Rcpit@2025';

const DEMO_ACCOUNTS: Array<{ role: Role; email: string }> = [
  { role: 'ADMIN', email: 'admin@rcpit.ac.in' },
  { role: 'TEACHER', email: 'teacher@rcpit.ac.in' },
  { role: 'STUDENT', email: 'student@rcpit.ac.in' },
];

interface DemoAccountsProps {
  onSelect: (email: string, password: string) => void;
  className?: string;
}

export function DemoAccounts({ onSelect, className }: DemoAccountsProps) {
  if (!import.meta.env.DEV) return null;

  return (
    <section
      className={cn('rounded-[--radius-field] border border-dashed border-line-strong bg-canvas p-4', className)}
      aria-labelledby="demo-accounts-heading"
    >
      <div className="flex items-center gap-2">
        <ShieldCheck aria-hidden="true" className="size-4 text-gold-600" />
        <h2
          id="demo-accounts-heading"
          className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted"
        >
          Demo accounts — development only
        </h2>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {DEMO_ACCOUNTS.map(({ role, email }) => (
          <button
            key={role}
            type="button"
            onClick={() => onSelect(email, DEMO_PASSWORD)}
            className="rounded-md border border-line-strong bg-surface px-3 py-2 text-left transition-colors hover:border-navy hover:bg-navy-50"
          >
            <span className="block text-xs font-semibold text-navy">{role}</span>
            <span className="mt-0.5 block truncate text-[11px] text-muted">{email}</span>
          </button>
        ))}
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-muted">
        Seeded development credentials, not real institutional accounts. Selecting one fills the
        form; you still sign in against the backend.
      </p>
    </section>
  );
}
