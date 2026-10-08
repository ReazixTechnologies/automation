import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';

/**
 * A single shared Prisma client. Cached on `globalThis` so `tsx watch`
 * reloads do not open a new connection pool on every file change.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.isProduction ? ['error'] : ['error', 'warn'],
  });

if (!env.isProduction) {
  globalForPrisma.prisma = prisma;
}
