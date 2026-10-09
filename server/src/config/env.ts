import path from 'node:path';
import dotenv from 'dotenv';

// server/.env, found from both the TypeScript source (src/config → ../../)
// and the compiled build (dist/src/config → ../../../). Variables already set
// in the environment (e.g. by a hosting platform) always take precedence.
dotenv.config({ path: [path.resolve(__dirname, '../../.env'), path.resolve(__dirname, '../../../.env')] });

/** Reads a required variable, failing loudly instead of silently defaulting. */
function required(key: string): string {
  const value = process.env[key];
  if (!value || value.trim() === '') {
    throw new Error(
      `Missing required environment variable "${key}". ` +
        `Copy server/.env.example to server/.env and fill it in.`,
    );
  }
  return value.trim();
}

function optional(key: string, fallback: string): string {
  const value = process.env[key];
  return value && value.trim() !== '' ? value.trim() : fallback;
}

/** Reads a positive integer, falling back when unset and failing loudly when malformed. */
function positiveInt(key: string, fallback: number, max: number): number {
  const raw = optional(key, String(fallback));
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new Error(`Environment variable "${key}" must be a whole number between 1 and ${max}.`);
  }
  return value;
}

function oneOf<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  const value = optional(key, fallback);
  if (!(allowed as readonly string[]).includes(value)) {
    throw new Error(`Environment variable "${key}" must be one of: ${allowed.join(', ')}.`);
  }
  return value as T;
}

/**
 * CLIENT_ORIGIN: the exact frontend origin(s) allowed to call the API with
 * credentials — comma-separated for more than one (e.g. a custom domain plus
 * the vercel.app address). Each must be a bare origin: scheme + host [+ port],
 * no path; a trailing slash is tolerated and removed.
 */
function originList(key: string, fallback: string): string[] {
  return optional(key, fallback)
    .split(',')
    .map((value) => value.trim().replace(/\/+$/, ''))
    .filter(Boolean)
    .map((value) => {
      let origin: string;
      try {
        origin = new URL(value).origin;
      } catch {
        throw new Error(`${key} contains an invalid URL: "${value}".`);
      }
      if (origin !== value) throw new Error(`${key} must list bare origins like https://example.com (got "${value}").`);
      return origin;
    });
}

const isProductionEnv = optional('NODE_ENV', 'development') === 'production';
if (isProductionEnv && !process.env.CLIENT_ORIGIN?.trim()) {
  // Without it the API would only accept the localhost dev origin — fail loudly instead.
  throw new Error('CLIENT_ORIGIN must be set in production to the deployed frontend origin.');
}

const jwtSecret = required('JWT_SECRET');

if (jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters long.');
}

export const env = {
  nodeEnv: optional('NODE_ENV', 'development'),
  isProduction: optional('NODE_ENV', 'development') === 'production',
  port: Number(optional('PORT', '4000')),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret,
  jwtExpiresIn: optional('JWT_EXPIRES_IN', '12h'),
  jwtRememberExpiresIn: optional('JWT_REMEMBER_EXPIRES_IN', '30d'),
  clientOrigin: optional('CLIENT_ORIGIN', 'http://localhost:5173'),
  clientOrigins: originList('CLIENT_ORIGIN', 'http://localhost:5173'),
  seedDemoPassword: optional('SEED_DEMO_PASSWORD', 'Rcpit@2025'),

  // Module 5 — Dynamic QR Attendance.
  attendanceSessionMinutes: positiveInt('ATTENDANCE_SESSION_MINUTES', 10, 180),
  attendanceQrRotationSeconds: positiveInt('ATTENDANCE_QR_ROTATION_SECONDS', 15, 300),
  // The institute's wall clock: decides which weekday "today" is when a
  // teacher starts a class, and which calendar date the session belongs to.
  attendanceTimeZone: optional('ATTENDANCE_TIME_ZONE', 'Asia/Kolkata'),

  // Modules 6/7 — who is *expected* at a class (the attendance denominator).
  //   strict    — only explicit student↔class links count; none exist yet, so
  //               totals, absences and percentages are "Not available".
  //   year-wide — a class scheduled with no division is attended by every
  //               active student of that year of study (FYBTECH is "Common to
  //               All Branches"). An institutional policy choice, not a fact.
  attendanceRosterPolicy: oneOf('ATTENDANCE_ROSTER_POLICY', ['strict', 'year-wide'] as const, 'strict'),
  // Module 7 — dashboard colour bands. Suggested defaults, NOT verified RCPIT rules.
  attendanceGoodThreshold: positiveInt('ATTENDANCE_GOOD_THRESHOLD', 75, 100),
  attendanceWarningThreshold: positiveInt('ATTENDANCE_WARNING_THRESHOLD', 65, 100),
  // A percentage over fewer completed classes than this gets no status or warning.
  attendanceMinSessionsForStatus: positiveInt('ATTENDANCE_MIN_SESSIONS_FOR_STATUS', 3, 1000),

  // TEMPORARY: create/repair the three live demo logins at start-up
  // (src/bootstrap/demoAccounts.ts). Set to "off" before real use.
  demoAccounts: oneOf('DEMO_ACCOUNTS', ['on', 'off'] as const, 'on') === 'on',
} as const;

if (env.attendanceWarningThreshold > env.attendanceGoodThreshold) {
  throw new Error('ATTENDANCE_WARNING_THRESHOLD must not be greater than ATTENDANCE_GOOD_THRESHOLD.');
}
