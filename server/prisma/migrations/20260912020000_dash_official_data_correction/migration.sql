-- Module 3 data correction: replace fictional demo academic data with real
-- official RCPIT data (Department of Applied Sciences & Humanities), and
-- adjust the schema to hold it faithfully:
--   * Teacher.designation becomes free text (official designations like
--     "Head of Department, Professor" don't fit a fixed enum).
--   * Teacher.mobile becomes optional (RCPIT doesn't publish faculty phone
--     numbers, and nothing may be fabricated to satisfy a NOT NULL column).
--   * source / sourceUrl / sourceVerifiedAt added across every Module 3
--     entity, to distinguish official-sourced rows from admin-entered ones.
--
-- All existing Module 3 rows (departments/courses/subjects/divisions/
-- teachers/assignments) were fictional demo data from the previous seed and
-- are cleared here; the reseed with real data is expected to run immediately
-- after. Module 1/2 data (users, students) is untouched.

DELETE FROM "faculty_subject_assignments";
DELETE FROM "academic_divisions";
DELETE FROM "teachers";
DELETE FROM "academic_subjects";
DELETE FROM "academic_courses";
DELETE FROM "academic_departments";

-- AcademicDepartment: new official-info + source columns
ALTER TABLE "academic_departments"
  ADD COLUMN "establishedYear" INTEGER,
  ADD COLUMN "intake" INTEGER,
  ADD COLUMN "headOfDepartment" TEXT,
  ADD COLUMN "source" TEXT,
  ADD COLUMN "sourceUrl" TEXT,
  ADD COLUMN "sourceVerifiedAt" TIMESTAMP(3);

-- AcademicCourse: source columns
ALTER TABLE "academic_courses"
  ADD COLUMN "source" TEXT,
  ADD COLUMN "sourceUrl" TEXT,
  ADD COLUMN "sourceVerifiedAt" TIMESTAMP(3);

-- AcademicSession: source columns
ALTER TABLE "academic_sessions"
  ADD COLUMN "source" TEXT,
  ADD COLUMN "sourceUrl" TEXT,
  ADD COLUMN "sourceVerifiedAt" TIMESTAMP(3);

-- AcademicSubject: official category/scheme + source columns
ALTER TABLE "academic_subjects"
  ADD COLUMN "courseCategory" TEXT,
  ADD COLUMN "teachingScheme" TEXT,
  ADD COLUMN "source" TEXT,
  ADD COLUMN "sourceUrl" TEXT,
  ADD COLUMN "sourceVerifiedAt" TIMESTAMP(3);

-- Teacher: designation enum -> free text
ALTER TABLE "teachers" ALTER COLUMN "designation" TYPE TEXT USING ("designation"::text);
DROP TYPE "Designation";

-- Teacher: mobile becomes optional (not published by RCPIT)
ALTER TABLE "teachers" ALTER COLUMN "mobile" DROP NOT NULL;

-- Teacher: experience + source columns
ALTER TABLE "teachers"
  ADD COLUMN "experience" TEXT,
  ADD COLUMN "source" TEXT,
  ADD COLUMN "sourceUrl" TEXT,
  ADD COLUMN "sourceVerifiedAt" TIMESTAMP(3);
