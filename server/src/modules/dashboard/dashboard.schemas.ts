import { z } from 'zod';

const isoDate = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date.');
const MAX_RANGE_DAYS = 92;

function days(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

/**
 * Module 10 — admin dashboard filters. `from`/`to` are institute calendar
 * dates (inclusive); the client always sends both. Capped at 92 days so the
 * daily trend stays readable and the query stays bounded.
 */
export const overviewQuerySchema = z
  .object({
    from: isoDate,
    to: isoDate,
    subjectId: z.string().trim().min(1).max(64).optional(),
  })
  .refine((v) => v.from <= v.to, { message: '"From" must be on or before "To".', path: ['to'] })
  .refine((v) => days(v.from, v.to) <= MAX_RANGE_DAYS, { message: `Choose a period of at most ${MAX_RANGE_DAYS} days.`, path: ['from'] });
