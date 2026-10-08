import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  confirmVariant?: 'primary' | 'danger';
  isConfirming?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** A small centered confirmation modal used for deactivate/reactivate actions. */
export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel,
  confirmVariant = 'primary',
  isConfirming = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onCancel}
            aria-hidden="true"
            className="absolute inset-0 bg-navy/30 backdrop-blur-[1px]"
          />

          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.16 }}
            className="relative w-full max-w-sm rounded-[--radius-card] border border-line bg-surface p-6 shadow-[0_12px_32px_rgba(11,42,74,0.18)]"
          >
            <span
              className={
                confirmVariant === 'danger'
                  ? 'flex size-11 items-center justify-center rounded-full bg-danger-50'
                  : 'flex size-11 items-center justify-center rounded-full bg-navy-50'
              }
            >
              <TriangleAlert
                aria-hidden="true"
                className={confirmVariant === 'danger' ? 'size-5 text-danger' : 'size-5 text-navy'}
              />
            </span>

            <h2 id="confirm-dialog-title" className="mt-4 text-lg font-bold text-navy">
              {title}
            </h2>
            <div className="mt-1.5 text-sm leading-relaxed text-muted">{description}</div>

            <div className="mt-6 flex justify-end gap-3">
              <Button variant="secondary" onClick={onCancel} disabled={isConfirming}>
                Cancel
              </Button>
              <Button
                className={confirmVariant === 'danger' ? '!bg-danger !border-danger hover:!bg-danger/90' : undefined}
                onClick={onConfirm}
                isLoading={isConfirming}
              >
                {confirmLabel}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
