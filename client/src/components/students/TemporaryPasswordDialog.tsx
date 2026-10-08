import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface TemporaryPasswordDialogProps {
  personName: string;
  email: string;
  temporaryPassword: string;
  onClose: () => void;
  /** "student" (default) or "faculty" — only changes the wording, reused by Module 3's Add Faculty flow. */
  roleLabel?: string;
  /** Overrides the default "X added successfully" heading — used by the Users & Roles reset-password flow. */
  title?: string;
}

/**
 * Shown exactly once, right after a student or faculty account is created.
 * The server never returns this password again (see `students.service.ts` /
 * `faculty.service.ts`), so this is the admin's only chance to copy it down.
 */
export function TemporaryPasswordDialog({
  personName,
  email,
  temporaryPassword,
  onClose,
  roleLabel = 'student',
  title,
}: TemporaryPasswordDialogProps) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be denied by the browser; the password stays visible either way.
    }
  };

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-navy/30 backdrop-blur-[1px]"
        />

        <motion.div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="temp-password-title"
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          className="relative w-full max-w-sm rounded-[--radius-card] border border-line bg-surface p-6 shadow-[0_12px_32px_rgba(11,42,74,0.18)]"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-gold-50">
            <KeyRound aria-hidden="true" className="size-5 text-gold-600" />
          </span>

          <h2 id="temp-password-title" className="mt-4 text-lg font-bold text-navy">
            {title ?? (roleLabel === 'faculty' ? 'Faculty added successfully' : 'Student added successfully')}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            A one-time sign-in password was generated for{' '}
            <strong className="font-semibold text-ink">{personName}</strong> ({email}). Share it with
            them now — it will not be shown again.
          </p>

          <div className="mt-4 flex items-center justify-between gap-2 rounded-[--radius-field] border border-line-strong bg-canvas px-3.5 py-3">
            <span className="font-mono text-base font-semibold tracking-wide text-navy">
              {temporaryPassword}
            </span>
            <button
              type="button"
              onClick={copy}
              aria-label="Copy temporary password"
              className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-navy-50 hover:text-navy"
            >
              {copied ? (
                <Check aria-hidden="true" className="size-4 text-success" />
              ) : (
                <Copy aria-hidden="true" className="size-4" />
              )}
            </button>
          </div>

          <Button onClick={onClose} fullWidth className="mt-5">
            Done
          </Button>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body,
  );
}
