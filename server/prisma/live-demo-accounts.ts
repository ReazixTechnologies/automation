/**
 * Creates the TEMPORARY live demo accounts on demand — the same code the server
 * runs at start-up while DEMO_ACCOUNTS is "on". See src/bootstrap/demoAccounts.ts.
 *
 * Run (with the target DATABASE_URL in the environment, not in a file):
 *   CONFIRM_DEMO_ACCOUNTS=yes npx tsx prisma/live-demo-accounts.ts
 */
import { PrismaClient } from '@prisma/client';
import { ensureDemoAccounts } from '../src/bootstrap/demoAccounts';

async function main() {
  if (process.env.CONFIRM_DEMO_ACCOUNTS !== 'yes') {
    throw new Error('Refusing to run: set CONFIRM_DEMO_ACCOUNTS=yes to create the temporary demo accounts.');
  }
  const prisma = new PrismaClient();
  try {
    const r = await ensureDemoAccounts(prisma);
    console.log('Temporary demo accounts are ready (passwords not printed):');
    console.log(`  Admin    ${r.admin}`);
    console.log(`  Teacher  username "teacher"  → ${r.teacher}`);
    console.log(`  Student  username "hrishi"  → ${r.student} (PRN ${r.prn})`);
    console.log(`  Students  ${r.extraStudents.join(', ')}`);
    console.log(`  IT department  ${r.itDepartmentStudents} more students (login ID = password = first name)`);
    console.log(`  Chemistry timetable entries created this run: ${r.timetableCreated} (Friday/Saturday 10:00–11:00).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('Failed:', (error as Error).message);
  process.exit(1);
});
