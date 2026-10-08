-- CreateEnum
CREATE TYPE "Department" AS ENUM ('INFORMATION_TECHNOLOGY', 'COMPUTER_ENGINEERING', 'COMPUTER_SCIENCE', 'ELECTRONICS_TELECOMMUNICATION', 'MECHANICAL_ENGINEERING', 'CIVIL_ENGINEERING', 'ELECTRICAL_ENGINEERING');

-- CreateEnum
CREATE TYPE "Course" AS ENUM ('BTECH', 'MTECH', 'DIPLOMA');

-- CreateEnum
CREATE TYPE "AcademicYear" AS ENUM ('FIRST', 'SECOND', 'THIRD', 'FOURTH');

-- CreateEnum
CREATE TYPE "Division" AS ENUM ('A', 'B', 'C', 'D');

-- CreateEnum
CREATE TYPE "EnrollmentStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateTable
CREATE TABLE "students" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "prn" TEXT NOT NULL,
    "rollNumber" TEXT NOT NULL,
    "department" "Department" NOT NULL,
    "course" "Course" NOT NULL,
    "year" "AcademicYear" NOT NULL,
    "division" "Division" NOT NULL,
    "mobile" TEXT NOT NULL,
    "profilePhoto" TEXT,
    "dateOfBirth" TIMESTAMP(3),
    "address" TEXT,
    "enrollmentStatus" "EnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "students_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "students_userId_key" ON "students"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "students_prn_key" ON "students"("prn");

-- CreateIndex
CREATE INDEX "students_department_idx" ON "students"("department");

-- CreateIndex
CREATE INDEX "students_year_idx" ON "students"("year");

-- CreateIndex
CREATE INDEX "students_division_idx" ON "students"("division");

-- CreateIndex
CREATE INDEX "students_enrollmentStatus_idx" ON "students"("enrollmentStatus");

-- CreateIndex
CREATE UNIQUE INDEX "students_department_year_division_rollNumber_key" ON "students"("department", "year", "division", "rollNumber");

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
