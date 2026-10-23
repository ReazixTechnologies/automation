import { ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { Role } from '@/types/auth';

/**
 * TEMPORARY demo logins for the live site, at the project owner's request —
 * created at API start-up by server/src/bootstrap/demoAccounts.ts. Remove this
 * panel (and those accounts) before real use: anyone who sees the login page
 * can sign in with them.
 */
const DEMO_ACCOUNTS: Array<{ role: Role; label: string; identifier: string; password: string; detail: string }> = [
  { role: 'ADMIN', label: 'Admin', identifier: 'admin@rcpit.ac.in', password: 'Rcpit@2025', detail: 'admin@rcpit.ac.in' },
  { role: 'TEACHER', label: 'Teacher', identifier: 'teacher', password: 'teacher', detail: 'Dr. Kiran E. Suryavanshi' },
  { role: 'STUDENT', label: 'Student', identifier: 'Hrishi', password: 'Hrishi', detail: 'Mali Hrishikesh Subhash' },
  { role: 'STUDENT', label: 'Student', identifier: 'Sidd', password: 'Sidd', detail: 'Kumbhar Siddhant Anil' },
  { role: 'STUDENT', label: 'Student', identifier: 'Kara', password: 'Kara', detail: 'Tayade Karankumar Vikas' },
  { role: 'STUDENT', label: 'Student', identifier: 'Tanu', password: 'Tanu', detail: 'Patil Tanushree Yogesh' },
];

interface DemoAccountsProps {
  onSelect: (email: string, password: string) => void;
  className?: string;
}

export function DemoAccounts({ onSelect, className }: DemoAccountsProps) {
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
          Demo accounts
        </h2>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {DEMO_ACCOUNTS.map(({ label, identifier, password, detail }) => (
          <button
            key={identifier}
            type="button"
            onClick={() => onSelect(identifier, password)}
            className="rounded-md border border-line-strong bg-surface px-3 py-2 text-left transition-colors hover:border-navy hover:bg-navy-50"
          >
            <span className="block text-xs font-semibold text-navy">{label}</span>
            <span className="mt-0.5 block truncate text-[11px] text-muted">{detail}</span>
          </button>
        ))}
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-muted">
        Temporary demo logins — selecting one fills the form; you still sign in against
        the backend. Every student on the roster can also sign in with their first name
        as both login ID and password (e.g. Pranjal / Pranjal).
      </p>
    </section>
  );
}
