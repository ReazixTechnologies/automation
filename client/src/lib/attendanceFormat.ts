/** Module 7 — formatting shared by the student attendance screens. */

/** "Not available" for a missing value — never a zero standing in for unknown data. */
export function formatPercentage(value: number | null): string {
  return value === null ? 'Not available' : `${value.toFixed(value % 1 === 0 ? 0 : 2)}%`;
}

export function formatCount(value: number | null): string {
  return value === null ? 'Not available' : String(value);
}

export function formatDay(iso: string): string {
  // Session dates are the institute's calendar date stored at UTC midnight.
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function formatClock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export function greetingFor(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

// ---------------------------------------------------------------------------
// Module 8 — report date ranges, in the institute's time zone
// ---------------------------------------------------------------------------

const INSTITUTE_TIME_ZONE = 'Asia/Kolkata';

/** Today's date (YYYY-MM-DD) on the institute's calendar, whatever the browser's zone. */
export function instituteDate(date = new Date()): string {
  return date.toLocaleDateString('en-CA', { timeZone: INSTITUTE_TIME_ZONE });
}

function shiftDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type RangePreset = 'today' | 'week' | 'month' | 'academic-year' | 'all' | 'custom';

export function presetRange(preset: RangePreset, academicYear?: { startDate: string | null; endDate: string | null } | null) {
  const today = instituteDate();
  switch (preset) {
    case 'today':
      return { from: today, to: today };
    case 'week': {
      const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
      return { from: shiftDays(today, -weekday), to: today };
    }
    case 'month':
      return { from: `${today.slice(0, 8)}01`, to: today };
    case 'academic-year':
      return academicYear?.startDate ? { from: academicYear.startDate, to: academicYear.endDate ?? today } : {};
    default:
      return {};
  }
}
