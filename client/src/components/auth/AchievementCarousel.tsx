import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ACHIEVEMENTS } from '@/data/achievements';
import { cn } from '@/lib/cn';

const SLIDE_DURATION_MS = 4500;

/**
 * Institutional achievement showcase for the login screen.
 *
 * Advances on its own every 4.5s, and pauses whenever the user is plausibly
 * reading or interacting — pointer over the panel, keyboard focus inside it,
 * or the tab in the background. Manual controls always win: using them resets
 * the timer rather than fighting it.
 */
export function AchievementCarousel({ className }: { className?: string }) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isPaused, setIsPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const count = ACHIEVEMENTS.length;
  const current = ACHIEVEMENTS[index]!;

  const goTo = useCallback(
    (next: number, dir: 1 | -1) => {
      setDirection(dir);
      setIndex(((next % count) + count) % count);
    },
    [count],
  );

  const goNext = useCallback(() => goTo(index + 1, 1), [goTo, index]);
  const goPrevious = useCallback(() => goTo(index - 1, -1), [goTo, index]);

  // Auto-advance. Re-created on every index change, so a manual jump restarts
  // the full interval instead of cutting the new slide short.
  useEffect(() => {
    if (isPaused) return;

    const timer = window.setTimeout(() => {
      setDirection(1);
      setIndex((value) => (value + 1) % count);
    }, SLIDE_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [index, isPaused, count]);

  // Don't cycle slides nobody is looking at.
  useEffect(() => {
    const onVisibilityChange = () => setIsPaused(document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  const regionRef = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrevious();
    }
  };

  const slideOffset = prefersReducedMotion ? 0 : 24;

  return (
    <section
      ref={regionRef}
      aria-roledescription="carousel"
      aria-label="Institute placement and achievement highlights"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsPaused(false);
      }}
      onKeyDown={onKeyDown}
      className={cn('flex flex-col', className)}
    >
      <header className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-600">
            {current.category}
          </p>
          <h2 className="mt-0.5 text-base font-semibold text-navy">Institute Highlights</h2>
        </div>

        <div className="flex items-center gap-1.5">
          <CarouselButton label="Previous achievement" onClick={goPrevious}>
            <ChevronLeft aria-hidden="true" className="size-4" />
          </CarouselButton>
          <CarouselButton label="Next achievement" onClick={goNext}>
            <ChevronRight aria-hidden="true" className="size-4" />
          </CarouselButton>
        </div>
      </header>

      <div className="relative flex-1 overflow-hidden rounded-[--radius-card] border border-line bg-surface shadow-[0_1px_3px_rgba(11,42,74,0.06),0_12px_32px_-16px_rgba(11,42,74,0.25)]">
        <AnimatePresence initial={false} mode="wait" custom={direction}>
          <motion.div
            key={current.id}
            custom={direction}
            initial={{ opacity: 0, x: direction * slideOffset }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -slideOffset }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.35, ease: 'easeOut' }}
            className="flex h-full flex-col"
          >
            {/* object-contain on a white ground: the posters are portrait and
                must not be cropped or stretched to fit this panel. */}
            {/* Absolutely positioned so the image always has a definite box to
                fit inside, whether the panel is stretched (desktop two-column)
                or sized by its own min-height (stacked on mobile). */}
            <div className="relative min-h-[19rem] flex-1 bg-white">
              <img
                src={current.image}
                alt={current.alt}
                loading={index === 0 ? 'eager' : 'lazy'}
                decoding="async"
                className="absolute inset-0 size-full rounded-lg object-contain p-3 sm:p-4"
              />
            </div>

            <div className="border-t border-line bg-navy-50/50 px-5 py-4 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                {current.category}
              </p>
              <p className="mt-1.5 text-2xl font-bold leading-none text-navy">
                {current.headline}
              </p>
              <p className="mt-1.5 text-sm font-semibold text-ink">{current.organisation}</p>
              <p className="mt-0.5 text-xs text-muted">{current.period}</p>
              <p className="mt-2 text-[11px] font-medium uppercase tracking-[0.1em] text-navy/70">
                R. C. Patel Institute of Technology, Shirpur
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Announces slide changes to screen readers without moving focus. */}
      <p aria-live="polite" className="sr-only">
        {`Slide ${index + 1} of ${count}: ${current.headline}, ${current.organisation}.`}
      </p>

      <div className="mt-4 flex items-center justify-center gap-2">
        {ACHIEVEMENTS.map((achievement, dotIndex) => {
          const isCurrent = dotIndex === index;
          return (
            <button
              key={achievement.id}
              type="button"
              onClick={() => goTo(dotIndex, dotIndex > index ? 1 : -1)}
              aria-label={`Show achievement ${dotIndex + 1}: ${achievement.headline}, ${achievement.organisation}`}
              aria-current={isCurrent || undefined}
              className={cn(
                'h-2 rounded-full transition-all duration-300',
                isCurrent ? 'w-6 bg-navy' : 'w-2 bg-navy/25 hover:bg-navy/45',
              )}
            />
          );
        })}
      </div>
    </section>
  );
}

function CarouselButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex size-9 items-center justify-center rounded-full border border-line-strong bg-surface text-navy transition-colors hover:bg-navy-50"
    >
      {children}
    </button>
  );
}
