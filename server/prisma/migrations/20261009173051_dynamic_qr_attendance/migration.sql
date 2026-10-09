-- AlterEnum
ALTER TYPE "AttendanceSessionStatus" ADD VALUE 'EXPIRED';

-- AlterTable
ALTER TABLE "attendance_sessions" ADD COLUMN     "closedAt" TIMESTAMP(3),
ADD COLUMN     "expiresAt" TIMESTAMP(3),
ADD COLUMN     "qrExpiresAt" TIMESTAMP(3),
ADD COLUMN     "qrIssuedAt" TIMESTAMP(3),
ADD COLUMN     "qrNonce" TEXT,
ADD COLUMN     "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "timetableId" TEXT;

-- CreateIndex
CREATE INDEX "attendance_sessions_timetableId_idx" ON "attendance_sessions"("timetableId");

-- AddForeignKey
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_timetableId_fkey" FOREIGN KEY ("timetableId") REFERENCES "timetable_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "academic_divisions_courseId_yearOfStudy_academicSessionId__key" RENAME TO "academic_divisions_courseId_yearOfStudy_academicSessionId_n_key";

-- RenameIndex
ALTER INDEX "faculty_subject_assignments_teacherId_subjectId_academicSe_key" RENAME TO "faculty_subject_assignments_teacherId_subjectId_academicSes_key";
