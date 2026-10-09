import type { AcademicYear, Prisma, RecordStatus, Student } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';

/**
 * Which students belong to which class.
 *
 * This is deliberately the *same* rule Module 4 uses to scope a student's
 * timetable (timetable.service.ts → listTimetable, STUDENT branch), because
 * attendance must never accept a student for a class their own timetable
 * doesn't show them:
 *
 *   - Module 3's only course (FYBTECH) is "Common to All Branches", so a
 *     student's Module 2 `year` of FIRST is enough to place them in it.
 *   - Students are not linked to Module 3's AcademicDivision rows (Module 2
 *     stores division as a per-branch enum — IT "A" and Computer "A" are
 *     different classes), so a division-specific class cannot be matched to
 *     any student without inventing that link.
 *
 * Anything this rule cannot establish is rejected with an explanation —
 * never silently allowed.
 */

export const MAPPING_INCOMPLETE_MESSAGE =
  'Your academic information is incomplete. Please contact the administrator.';

interface ClassShape {
  yearOfStudy: AcademicYear;
  divisionId: string | null;
}

/**
 * Teacher-side: why no student could ever be verified for this class, or
 * null when the class is matchable. Used to block starting a session that
 * nobody could attend.
 */
export function classMappingProblem(entry: ClassShape): string | null {
  if (entry.divisionId !== null) {
    return 'Students are not yet linked to divisions, so attendance cannot be verified for a division-specific class. Ask the administrator to remove the division from this timetable entry or link students to divisions.';
  }
  if (entry.yearOfStudy !== 'FIRST') {
    return 'Only first-year (FYBTECH) classes can currently be matched to student records. Ask the administrator to review this timetable entry.';
  }
  return null;
}

export type StudentEligibility =
  | { eligible: true }
  | { eligible: false; code: 'ACADEMIC_MAPPING_INCOMPLETE' | 'NOT_ELIGIBLE'; message: string };

/** Student-side: may this student be marked present for this class? */
export function checkStudentEligibility(
  student: Pick<Student, 'year' | 'enrollmentStatus'>,
  entry: ClassShape & { status: RecordStatus },
): StudentEligibility {
  if (student.enrollmentStatus !== 'ACTIVE') {
    return { eligible: false, code: 'NOT_ELIGIBLE', message: 'Your enrollment is not active. Please contact the administrator.' };
  }

  const problem = classMappingProblem(entry);
  if (problem) {
    return {
      eligible: false,
      code: 'ACADEMIC_MAPPING_INCOMPLETE',
      message: 'This class cannot be matched to student records yet. Please ask your teacher to contact the administrator.',
    };
  }

  if (student.year !== entry.yearOfStudy) {
    return { eligible: false, code: 'NOT_ELIGIBLE', message: 'You are not enrolled in this class.' };
  }

  return { eligible: true };
}

export type EligiblePopulation =
  | { known: true; eligibleCount: number }
  | { known: false; eligibleCount: null; reason: string };

export const ELIGIBILITY_UNKNOWN_MESSAGE =
  'Students who have not marked attendance cannot be determined because academic eligibility data is incomplete.';

/**
 * How many students are *expected* at this class — the denominator for
 * "not yet marked" and percentages (Module 6), decided by
 * ATTENDANCE_ROSTER_POLICY:
 *
 *   strict (default) — the rule above decides who *may* scan, but it is not a
 *     class roster: every startable class today is division-agnostic FYBTECH,
 *     which any first-year student may attend, while a real lecture is one
 *     division of one branch, and students are not linked to Module 3
 *     divisions. So the count is reported as unknown rather than guessed.
 *   year-wide — the institution has declared that a class scheduled with no
 *     division is for the whole year group, so every active student of that
 *     year is expected.
 */
export async function eligiblePopulation(entry: ClassShape | null): Promise<EligiblePopulation> {
  const roster = sessionRosterWhere(entry);
  if (!roster) return { known: false, eligibleCount: null, reason: ELIGIBILITY_UNKNOWN_MESSAGE };
  return { known: true, eligibleCount: await prisma.student.count({ where: roster }) };
}

/**
 * The students a class expects, as a Prisma filter — or null when that
 * can't be established. The single definition behind Module 6's class total,
 * Module 7's denominator and Module 8's teacher reports.
 */
export function sessionRosterWhere(entry: ClassShape | null): Prisma.StudentWhereInput | null {
  if (env.attendanceRosterPolicy !== 'year-wide' || !entry || classMappingProblem(entry)) return null;
  return { year: entry.yearOfStudy, enrollmentStatus: 'ACTIVE', user: { isActive: true } };
}

/**
 * Module 7 — which *completed* sessions a student was expected to attend,
 * as a Prisma filter, or null when that cannot be established (strict
 * policy, or a student outside the matchable year). Same policy as
 * `eligiblePopulation`, seen from the student's side.
 */
export function expectedSessionsFilter(
  student: Pick<Student, 'year' | 'enrollmentStatus'>,
): Prisma.AttendanceSessionWhereInput | null {
  if (env.attendanceRosterPolicy !== 'year-wide') return null;
  if (classMappingProblem({ yearOfStudy: student.year, divisionId: null })) return null;
  return {
    status: { in: ['CLOSED', 'EXPIRED'] },
    timetable: { divisionId: null, yearOfStudy: student.year },
  };
}

/** Why a student's totals/percentages are unavailable, for the UI. */
export const STUDENT_TOTALS_UNKNOWN_MESSAGE =
  'Total classes, absences and percentages are not available because your class roster (division) is not linked in the system yet. Your attended classes below are exact.';
