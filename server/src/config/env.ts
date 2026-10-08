import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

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
  seedDemoPassword: optional('SEED_DEMO_PASSWORD', 'Rcpit@2025'),
} as const;
