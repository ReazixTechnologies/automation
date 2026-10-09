import type { AttendanceStatus } from '@prisma/client';
import { env } from '../../config/env';

/**
 * The one attendance calculation policy, shared by the student dashboard
 * (Module 7) and the teacher dashboard & reports (Module 8). See README →
 * Module 7 "Calculation rules".
 *
 *   - Only completed sessions (CLOSED/EXPIRED) count; OPEN is "in progress".
 *   - Attended = PRESENT or LATE. EXCUSED leaves the denominator. ABSENT, or
 *     any unrecognised status, is not attended.
 *   - The denominator (who was expected) comes from ATTENDANCE_ROSTER_POLICY
 *     via attendance.eligibility.ts; when it can't be established every
 *     derived figure is null ("Not available").
 */

export const ATTENDED_STATUSES: ReadonlySet<AttendanceStatus> = new Set(['PRESENT', 'LATE']);
export const COMPLETED_SESSION_STATUSES = ['CLOSED', 'EXPIRED'] as const;
const COMPLETED: ReadonlySet<string> = new Set(COMPLETED_SESSION_STATUSES);

export function isCompleted(status: string): boolean {
  return COMPLETED.has(status);
}

export type Standing = 'GOOD' | 'ATTENTION' | 'LOW';

export interface Tally {
  attended: number;
  /** Null when the denominator cannot be established. */
  eligible: number | null;
  absent: number | null;
  excused: number;
  percentage: number | null;
  standing: Standing | null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function standingFor(percentage: number | null, eligible: number | null): Standing | null {
  if (percentage === null || eligible === null || eligible < env.attendanceMinSessionsForStatus) return null;
  if (percentage >= env.attendanceGoodThreshold) return 'GOOD';
  if (percentage >= env.attendanceWarningThreshold) return 'ATTENTION';
  return 'LOW';
}

/** `expected` = classes the student was expected at (null = unknown). Never divides by zero. */
export function finishTally(attended: number, expected: number | null, excused: number): Tally {
  if (expected === null) {
    return { attended, eligible: null, absent: null, excused, percentage: null, standing: null };
  }
  const eligible = Math.max(0, expected - excused);
  const percentage = eligible > 0 ? round2((attended / eligible) * 100) : null;
  return {
    attended,
    eligible,
    absent: Math.max(0, eligible - attended),
    excused,
    percentage,
    standing: standingFor(percentage, eligible),
  };
}

/** Below the configured "good" threshold, with enough classes for the figure to mean something. */
export function isLowAttendance(tally: Tally): boolean {
  return tally.standing === 'ATTENTION' || tally.standing === 'LOW';
}
