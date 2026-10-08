-- Replaces the placeholder Department list with RCPIT's real branch list
-- (matching the A.Y. 2025-26 PRN allotment list): drops COMPUTER_SCIENCE and
-- adds ARTIFICIAL_INTELLIGENCE_DATA_SCIENCE, ARTIFICIAL_INTELLIGENCE_MACHINE_LEARNING
-- and DATA_SCIENCE.
--
-- Existing student/student-user rows are dev-only fictional demo data
-- (see prisma/seed.ts), so they are cleared here rather than remapped -- the
-- reseed with real PRN data is expected to run immediately after.
DELETE FROM "students";
DELETE FROM "users" WHERE "role" = 'STUDENT';

BEGIN;
CREATE TYPE "Department_new" AS ENUM ('INFORMATION_TECHNOLOGY', 'COMPUTER_ENGINEERING', 'ARTIFICIAL_INTELLIGENCE_DATA_SCIENCE', 'ARTIFICIAL_INTELLIGENCE_MACHINE_LEARNING', 'DATA_SCIENCE', 'ELECTRONICS_TELECOMMUNICATION', 'MECHANICAL_ENGINEERING', 'CIVIL_ENGINEERING', 'ELECTRICAL_ENGINEERING');
ALTER TABLE "students" ALTER COLUMN "department" TYPE "Department_new" USING ("department"::text::"Department_new");
ALTER TYPE "Department" RENAME TO "Department_old";
ALTER TYPE "Department_new" RENAME TO "Department";
DROP TYPE "Department_old";
COMMIT;
