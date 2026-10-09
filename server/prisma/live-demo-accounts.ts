/**
 * TEMPORARY live demo accounts — one per role — at the project owner's request.
 *
 *   Admin    admin@rcpit.ac.in   (System Administrator)
 *   Teacher  username "teacher"  (Dr. Kiran Eknath Suryavanshi — official DASH faculty record)
 *   Student  username "hrishi"   (Mali Hrishikesh Subhash — real PRN 251109065)
 *
 * Also creates the minimum real academic records those accounts need: the
 * official DASH department, the FYBTECH common course, academic year 2025-26,
 * the official Chemistry subject (RCP23FBS103), and Chemistry on Friday and
 * Saturday 10:00–11:00 for the teacher. All academic values come from the same
 * official JSON files the dev seed uses (prisma/data/).
 *
 * Safe to run against a database that already has data: everything is an
 * upsert or a find-then-create, nothing is deleted, and running it twice
 * changes nothing. It never prints passwords or the connection string.
 *
 * The passwords are deliberately simple and are shown on the login page.
 * REMOVE these accounts (or reset their passwords) before real use.
 *
 * Run (with the production DATABASE_URL in the environment, not in a file):
 *   CONFIRM_DEMO_ACCOUNTS=yes npx tsx prisma/live-demo-accounts.ts
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AcademicYear, Course, Department, Division, PrismaClient, RecordStatus, Role, SubjectType } from '@prisma/client';
import { hashPassword } from '../src/utils/password';

const ACCOUNTS = {
  admin: { name: 'System Administrator', email: 'admin@rcpit.ac.in', password: 'Rcpit@2025' },
  teacher: { email: 'kiran.suryavanshi@rcpit.ac.in', username: 'teacher', password: 'teacher' },
  student: { prn: '251109065', username: 'hrishi', password: 'Hrishi' },
};
const SUBJECT_CODE = 'RCP23FBS103'; // Chemistry, Semester I — official FYBTECH course structure
const ACADEMIC_YEAR = '2025-26';
const SYLLABUS_URL = 'https://www.rcpit.ac.in/uploads/syllabus/1787307706.pdf';

const data = (file: string) => JSON.parse(readFileSync(join(__dirname, 'data', file), 'utf-8'));

interface RealStudent { name: string; prn: string; rollNumber: string; department: Department; division: Division }
interface OfficialFaculty {
  officialId: string; name: string; email: string; designation: string; qualification: string;
  expertise: string | null; experience: string | null; photo: string | null; source: string; sourceUrl: string; sourceVerifiedAt: string;
}
interface OfficialSubject {
  code: string; name: string; semester: number; credits: number; subjectType: SubjectType; courseCategory: string | null;
  teachingScheme: string | null; source: string; sourceUrl: string; sourceVerifiedAt: string;
}

async function main() {
  if (process.env.CONFIRM_DEMO_ACCOUNTS !== 'yes') {
    throw new Error('Refusing to run: set CONFIRM_DEMO_ACCOUNTS=yes to create the temporary demo accounts.');
  }
  const prisma = new PrismaClient();
  try {
    // --- Academic structure (official values) ----------------------------
    const d = data('dash-department.json');
    const department = await prisma.academicDepartment.upsert({
      where: { code: d.code },
      update: {},
      create: {
        code: d.code, name: d.name, description: d.description, establishedYear: d.establishedYear, intake: d.intake,
        headOfDepartment: d.headOfDepartment, status: RecordStatus.ACTIVE,
        source: d.source, sourceUrl: d.sourceUrl, sourceVerifiedAt: new Date(d.sourceVerifiedAt),
      },
    });
    const course = await prisma.academicCourse.upsert({
      where: { departmentId_code: { departmentId: department.id, code: 'FYBTECH' } },
      update: {},
      create: {
        name: 'First Year B.Tech (Common to All Branches)', code: 'FYBTECH', departmentId: department.id, durationYears: 1,
        status: RecordStatus.ACTIVE, source: 'RCPIT Official Website', sourceUrl: SYLLABUS_URL, sourceVerifiedAt: new Date('2026-09-12'),
      },
    });
    const year = await prisma.academicSession.upsert({
      where: { label: ACADEMIC_YEAR },
      update: {},
      create: {
        label: ACADEMIC_YEAR, status: RecordStatus.ACTIVE,
        source: 'RCPIT Official Website', sourceUrl: SYLLABUS_URL, sourceVerifiedAt: new Date('2026-09-12'),
      },
    });
    const s = (data('dash-subjects.json') as OfficialSubject[]).find((x) => x.code === SUBJECT_CODE);
    if (!s) throw new Error(`Subject ${SUBJECT_CODE} not found in prisma/data/dash-subjects.json.`);
    const subject = await prisma.academicSubject.upsert({
      where: { courseId_code: { courseId: course.id, code: s.code } },
      update: {},
      create: {
        name: s.name, code: s.code, departmentId: department.id, courseId: course.id, semester: s.semester, credits: s.credits,
        subjectType: s.subjectType, courseCategory: s.courseCategory, teachingScheme: s.teachingScheme, status: RecordStatus.ACTIVE,
        source: s.source, sourceUrl: s.sourceUrl, sourceVerifiedAt: new Date(s.sourceVerifiedAt),
      },
    });

    // --- Admin ------------------------------------------------------------
    const admin = await prisma.user.upsert({
      where: { email: ACCOUNTS.admin.email },
      update: { role: Role.ADMIN, isActive: true, passwordHash: await hashPassword(ACCOUNTS.admin.password) },
      create: { name: ACCOUNTS.admin.name, email: ACCOUNTS.admin.email, role: Role.ADMIN, isActive: true, passwordHash: await hashPassword(ACCOUNTS.admin.password) },
    });

    // --- Teacher: the official faculty record ------------------------------
    const f = (data('dash-faculty.json') as OfficialFaculty[]).find((x) => x.email.toLowerCase() === ACCOUNTS.teacher.email);
    if (!f) throw new Error(`Faculty ${ACCOUNTS.teacher.email} not found in prisma/data/dash-faculty.json.`);
    const teacherUser = await prisma.user.upsert({
      where: { email: ACCOUNTS.teacher.email },
      update: { username: ACCOUNTS.teacher.username, role: Role.TEACHER, isActive: true, passwordHash: await hashPassword(ACCOUNTS.teacher.password) },
      create: {
        name: f.name, email: ACCOUNTS.teacher.email, username: ACCOUNTS.teacher.username, role: Role.TEACHER, isActive: true,
        passwordHash: await hashPassword(ACCOUNTS.teacher.password),
      },
    });
    const teacher = await prisma.teacher.upsert({
      where: { employeeId: f.officialId },
      update: { status: RecordStatus.ACTIVE },
      create: {
        userId: teacherUser.id, employeeId: f.officialId, departmentId: department.id, designation: f.designation,
        qualification: f.qualification, specialization: f.expertise, experience: f.experience, mobile: null, profilePhoto: f.photo,
        status: RecordStatus.ACTIVE, source: f.source, sourceUrl: f.sourceUrl, sourceVerifiedAt: new Date(f.sourceVerifiedAt),
      },
    });

    // --- Student: the real PRN record ------------------------------------
    const roster = data('rcpit-students-2025-26.json') as RealStudent[];
    const index = roster.findIndex((x) => x.prn === ACCOUNTS.student.prn);
    const st = roster[index];
    if (!st) throw new Error(`PRN ${ACCOUNTS.student.prn} not found in prisma/data/rcpit-students-2025-26.json.`);
    // Same deterministic placeholder contact fields the dev seed generates (not real personal data).
    const email = `${st.name.toLowerCase().replace(/\s+/g, '.')}.${st.rollNumber.toLowerCase()}@students.rcpit.ac.in`;
    const cities = ['Shirpur', 'Dhule', 'Nandurbar', 'Jalgaon', 'Amalner', 'Sindkheda'];
    const studentUser = await prisma.user.upsert({
      where: { email },
      update: { username: ACCOUNTS.student.username, role: Role.STUDENT, isActive: true, passwordHash: await hashPassword(ACCOUNTS.student.password) },
      create: {
        name: st.name, email, username: ACCOUNTS.student.username, role: Role.STUDENT, isActive: true,
        passwordHash: await hashPassword(ACCOUNTS.student.password),
      },
    });
    await prisma.student.upsert({
      where: { prn: st.prn },
      update: { enrollmentStatus: 'ACTIVE' },
      create: {
        userId: studentUser.id, prn: st.prn, rollNumber: st.rollNumber, department: st.department, course: Course.BTECH,
        year: AcademicYear.FIRST, division: st.division, mobile: `9${String(700000000 + index * 11).padStart(9, '0')}`,
        dateOfBirth: new Date(Date.UTC(new Date().getUTCFullYear() - 18, index % 12, (index % 27) + 1)),
        address: `${cities[index % cities.length]}, Maharashtra`, enrollmentStatus: 'ACTIVE',
      },
    });

    // --- The teacher's Chemistry classes (first year, all divisions) -------
    let created = 0;
    for (const dayOfWeek of ['FRIDAY', 'SATURDAY'] as const) {
      const existing = await prisma.timetable.findFirst({ where: { teacherId: teacher.id, subjectId: subject.id, dayOfWeek, startTime: '10:00' } });
      if (existing) continue;
      await prisma.timetable.create({
        data: {
          departmentId: department.id, courseId: course.id, yearOfStudy: AcademicYear.FIRST, semester: subject.semester,
          subjectId: subject.id, teacherId: teacher.id, academicSessionId: year.id, dayOfWeek,
          startTime: '10:00', endTime: '11:00', status: RecordStatus.ACTIVE,
        },
      });
      created += 1;
    }

    console.log('Temporary demo accounts are ready (passwords not printed):');
    console.log(`  Admin    ${admin.email}`);
    console.log(`  Teacher  username "${ACCOUNTS.teacher.username}"  → ${teacherUser.name}`);
    console.log(`  Student  username "${ACCOUNTS.student.username}"  → ${studentUser.name} (PRN ${st.prn})`);
    console.log(`  Chemistry timetable entries created this run: ${created} (Friday/Saturday 10:00–11:00).`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('Failed:', (error as Error).message);
  process.exit(1);
});
