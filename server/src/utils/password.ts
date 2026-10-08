import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';

/** Cost factor for bcrypt. 12 is a sane 2025 default for a web login. */
const SALT_ROUNDS = 12;

export function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

export function verifyPassword(plainPassword: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

// Excludes visually ambiguous characters (0/O, 1/I/l) so a password read
// aloud or handwritten by the department office is less likely to be mistyped.
const TEMP_PASSWORD_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

/**
 * A one-time password for accounts an administrator creates on someone else's
 * behalf (Module 2: adding a student). There is no invitation/email flow yet
 * (see README → password reset), so this is generated server-side, hashed
 * immediately with `hashPassword`, and returned to the admin exactly once in
 * the create-student response — never logged, never stored in the clear,
 * never returned by any read endpoint.
 */
export function generateTemporaryPassword(length = 12): string {
  let password = '';
  for (let i = 0; i < length; i += 1) {
    password += TEMP_PASSWORD_ALPHABET[randomInt(TEMP_PASSWORD_ALPHABET.length)];
  }
  return password;
}
