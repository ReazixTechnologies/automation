import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './lib/prisma';
import { ensureDemoAccounts } from './bootstrap/demoAccounts';

async function main(): Promise<void> {
  // Fail fast with a clear message if the database is unreachable, rather than
  // letting every request time out later.
  await prisma.$connect();

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[smartattend] API listening on http://localhost:${env.port}`);
    console.log(`[smartattend] Accepting credentialed requests from ${env.clientOrigin}`);
  });

  // TEMPORARY demo logins (DEMO_ACCOUNTS=on). Runs after the server is up and
  // never stops it: a failure is logged and the API keeps serving.
  if (env.demoAccounts) {
    ensureDemoAccounts(prisma)
      .then((r) => console.log(`[smartattend] Demo logins ready: admin, teacher (${r.teacher}), students (${[r.student, ...r.extraStudents].join(', ')}), plus ${r.itDepartmentStudents} IT department students.`))
      .catch((error) => console.error('[smartattend] Demo logins could not be prepared:', (error as Error).message));
  }

  const shutdown = async (signal: string) => {
    console.log(`\n[smartattend] ${signal} received, shutting down.`);
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error) => {
  console.error('[smartattend] Failed to start:', error);
  process.exit(1);
});
