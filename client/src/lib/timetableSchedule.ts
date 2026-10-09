import { DAYS_OF_WEEK, type DayOfWeek, type TimetableEntry } from '@/types/timetable';

/** JS's weekday name already matches our enum spelling — just needs uppercasing. */
export function todayAsDayOfWeek(date = new Date()): DayOfWeek {
  return date.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase() as DayOfWeek;
}

export function currentTimeHHmm(date = new Date()): string {
  return date.toTimeString().slice(0, 5);
}

export function classesForDay(entries: TimetableEntry[], day: DayOfWeek): TimetableEntry[] {
  return entries
    .filter((entry) => entry.dayOfWeek === day)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

/**
 * The next upcoming class: the earliest remaining class today, or — if
 * today has none left — the first class on the next day (of the *supported*
 * 7-day week, spec §16) that has any, searching forward up to a full week.
 * Returns null when nothing is scheduled at all (never invents one).
 */
export function findNextClass(entries: TimetableEntry[], now = new Date()): TimetableEntry | null {
  const today = todayAsDayOfWeek(now);
  const nowTime = currentTimeHHmm(now);

  const remainingToday = classesForDay(entries, today).find((entry) => entry.startTime > nowTime);
  if (remainingToday) return remainingToday;

  const todayIndex = DAYS_OF_WEEK.indexOf(today);
  for (let offset = 1; offset <= 7; offset += 1) {
    const day = DAYS_OF_WEEK[(todayIndex + offset) % 7];
    const dayEntries = classesForDay(entries, day);
    if (dayEntries.length > 0) return dayEntries[0];
  }

  return null;
}

/**
 * The next `limit` classes from now — the rest of today, then following days
 * of the week. Only ever returns real timetable entries (Module 7 dashboard).
 */
export function upcomingClasses(
  entries: TimetableEntry[],
  limit: number,
  now = new Date(),
): Array<{ entry: TimetableEntry; dayOffset: number }> {
  const today = todayAsDayOfWeek(now);
  const nowTime = currentTimeHHmm(now);
  const todayIndex = DAYS_OF_WEEK.indexOf(today);
  const result: Array<{ entry: TimetableEntry; dayOffset: number }> = [];

  for (let offset = 0; offset < 7 && result.length < limit; offset += 1) {
    const day = DAYS_OF_WEEK[(todayIndex + offset) % 7];
    if (!day) continue;
    for (const entry of classesForDay(entries, day)) {
      if (offset === 0 && entry.startTime <= nowTime) continue;
      result.push({ entry, dayOffset: offset });
      if (result.length >= limit) break;
    }
  }
  return result;
}
