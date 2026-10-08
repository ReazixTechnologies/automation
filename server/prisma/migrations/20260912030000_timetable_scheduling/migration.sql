-- Module 4 — Timetable & Class Scheduling.
-- Purely additive: one new enum and one new table. Nothing in Module 1-3 is
-- touched, and no rows are seeded here — see README → "Official data policy".

-- CreateEnum
CREATE TYPE "DayOfWeek" AS ENUM ('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY');

-- CreateTable
CREATE TABLE "timetable_entries" (
    "id" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "yearOfStudy" "AcademicYear" NOT NULL,
    "semester" INTEGER NOT NULL,
    "divisionId" TEXT,
    "subjectId" TEXT NOT NULL,
    "teacherId" TEXT,
    "academicSessionId" TEXT NOT NULL,
    "dayOfWeek" "DayOfWeek" NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "classroom" TEXT,
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "timetable_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "timetable_entries_departmentId_idx" ON "timetable_entries"("departmentId");
CREATE INDEX "timetable_entries_courseId_idx" ON "timetable_entries"("courseId");
CREATE INDEX "timetable_entries_divisionId_idx" ON "timetable_entries"("divisionId");
CREATE INDEX "timetable_entries_subjectId_idx" ON "timetable_entries"("subjectId");
CREATE INDEX "timetable_entries_teacherId_idx" ON "timetable_entries"("teacherId");
CREATE INDEX "timetable_entries_academicSessionId_idx" ON "timetable_entries"("academicSessionId");
CREATE INDEX "timetable_entries_dayOfWeek_idx" ON "timetable_entries"("dayOfWeek");
CREATE INDEX "timetable_entries_status_idx" ON "timetable_entries"("status");

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "academic_departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "academic_courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_divisionId_fkey" FOREIGN KEY ("divisionId") REFERENCES "academic_divisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "academic_subjects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "teachers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_academicSessionId_fkey" FOREIGN KEY ("academicSessionId") REFERENCES "academic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
