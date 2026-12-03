-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED');

-- AlterTable
ALTER TABLE "users" ADD COLUMN "approvalStatus" "ApprovalStatus" NOT NULL DEFAULT 'APPROVED';

-- Teachers who self-registered before this migration are still inactive and
-- have no faculty record: they are the pending requests.
UPDATE "users" SET "approvalStatus" = 'PENDING'
WHERE "role" = 'TEACHER' AND "isActive" = false
  AND "id" NOT IN (SELECT "userId" FROM "teachers" WHERE "userId" IS NOT NULL);
