import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, XCircle } from 'lucide-react';
import { ToastContext, type ToastTone } from '@/context/toast-context';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

const AUTO_DISMISS_MS = 4000;

/**
 * SmartAttend Pro has no toast system yet (Module 1 only needed inline
 * `Alert`s on forms). This is the first one, kept generic enough that later
 * modules can reuse it via `useToast()` rather than inventing their own.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      const id = Date.now() + Math.random();
      setToasts((current) => [...current, { id, message, tone }]);
      window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}

      {createPortal(
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:px-6"
        >
          <AnimatePresence>
            {toasts.map((toast) => (
              <motion.div
                key={toast.id}
                role="status"
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ duration: 0.18 }}
                className={
                  'pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-[--radius-field] border p-3.5 shadow-[0_8px_24px_rgba(11,42,74,0.14)] ' +
                  (toast.tone === 'success'
                    ? 'border-success/25 bg-surface text-ink'
                    : 'border-danger/25 bg-surface text-ink')
                }
              >
                {toast.tone === 'success' ? (
                  <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
                ) : (
                  <XCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger" />
                )}
                <p className="text-sm font-medium leading-relaxed">{toast.message}</p>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}
