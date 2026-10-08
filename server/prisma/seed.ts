/**
 * Seeds:
 *   1. The three DEMO / DEVELOPMENT role accounts (Module 1).
 *   2. Every first-year student from RCPIT's official A.Y. 2025-26 PRN
 *      allotment list (Module 2), so Student Management has real data to
 *      search, filter, sort and paginate against.
 *
 * Names, PRNs, roll numbers, branch and division come from
 * `prisma/data/rcpit-students-2025-26.json` — real institutional data. Every
 * other field (email, mobile, date of birth, address) is NOT in that source
 * list, so it is generated deterministically as clearly-placeholder contact
 * info; see README → "Demo accounts" and "Sample student data". Safe to
 * re-run: every row is upserted by a deterministic unique key (email / PRN),
 * so running it twice does not create duplicates or touch unrelated data.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  AcademicYear,
  Course,
  Department,
  Division,
  EnrollmentStatus,
  PrismaClient,
  RecordStatus,
  Role,
  SubjectType,
} from '@prisma/client';
import { env } from '../src/config/env';
import { hashPassword } from '../src/utils/password';

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Module 1 — demo role accounts
// ---------------------------------------------------------------------------

interface DemoAccount {
  name: string;
  email: string;
  role: Role;
}

const demoAccounts: DemoAccount[] = [
  { name: 'System Administrator', email: 'admin@rcpit.ac.in', role: Role.ADMIN },
  { name: 'Demo Teacher', email: 'teacher@rcpit.ac.in', role: Role.TEACHER },
  { name: 'Demo Student', email: 'student@rcpit.ac.in', role: Role.STUDENT },
];

async function seedDemoAccounts(): Promise<void> {
  for (const account of demoAccounts) {
    // Hashed per account so the three demo rows do not share a salt.
    const passwordHash = await hashPassword(env.seedDemoPassword);

    const user = await prisma.user.upsert({
      where: { email: account.email },
      // Re-running the seed resets the demo password and re-activates the
      // account, but never renames or re-roles an account that already exists.
      update: { passwordHash, isActive: true },
      create: {
        name: account.name,
        email: account.email,
        passwordHash,
        role: account.role,
        isActive: true,
      },
    });

    console.log(`  ${user.role.padEnd(7)}  ${user.email}`);
  }

  console.log(`\n  Demo password for all three accounts: ${env.seedDemoPassword}`);
}

// ---------------------------------------------------------------------------
// Module 2 — real student records (A.Y. 2025-26 PRN allotment list)
// ---------------------------------------------------------------------------

interface RealStudentRecord {
  name: string;
  prn: string;
  rollNumber: string;
  department: Department;
  division: Division;
}

const REAL_STUDENTS = JSON.parse(
  readFileSync(join(__dirname, 'data', 'rcpit-students-2025-26.json'), 'utf-8'),
) as RealStudentRecord[];

const CITIES = ['Shirpur', 'Dhule', 'Nandurbar', 'Jalgaon', 'Amalner', 'Sindkheda'];

interface StudentSeedRecord {
  name: string;
  email: string;
  prn: string;
  rollNumber: string;
  department: Department;
  course: Course;
  year: AcademicYear;
  division: Division;
  mobile: string;
  dateOfBirth: Date;
  address: string;
  enrollmentStatus: EnrollmentStatus;
}

function buildStudentSeedRecords(): StudentSeedRecord[] {
  return REAL_STUDENTS.map((student, i) => {
    // Every field below this line is NOT in the PRN list (which only has
    // name, PRN, roll number, branch and division) — deterministic
    // placeholder contact info, not real personal data.
    const emailSlug = student.name.toLowerCase().replace(/\s+/g, '.');
    const email = `${emailSlug}.${student.rollNumber.toLowerCase()}@students.rcpit.ac.in`;

    const mobile = `9${String(700000000 + i * 11).padStart(9, '0')}`;

    // The PRN list is entirely first-year, A.Y. 2025-26 admissions.
    const birthYear = new Date().getUTCFullYear() - 18;
    const dateOfBirth = new Date(Date.UTC(birthYear, i % 12, (i % 27) + 1));

    const address = `${CITIES[i % CITIES.length]}, Maharashtra`;

    return {
      name: student.name,
      email,
      prn: student.prn,
      rollNumber: student.rollNumber,
      department: student.department,
      course: Course.BTECH,
      year: AcademicYear.FIRST,
      division: student.division,
      mobile,
      dateOfBirth,
      address,
      enrollmentStatus: EnrollmentStatus.ACTIVE,
    };
  });
}

async function seedStudents(): Promise<void> {
  const records = buildStudentSeedRecords();
  const passwordHash = await hashPassword(env.seedDemoPassword);

  for (const record of records) {
    const user = await prisma.user.upsert({
      where: { email: record.email },
      update: { isActive: record.enrollmentStatus === 'ACTIVE' },
      create: {
        name: record.name,
        email: record.email,
        passwordHash,
        role: Role.STUDENT,
        isActive: record.enrollmentStatus === 'ACTIVE',
      },
    });

    await prisma.student.upsert({
      where: { prn: record.prn },
      update: {
        rollNumber: record.rollNumber,
        department: record.department,
        course: record.course,
        year: record.year,
        division: record.division,
        mobile: record.mobile,
        dateOfBirth: record.dateOfBirth,
        address: record.address,
        enrollmentStatus: record.enrollmentStatus,
      },
      create: {
        userId: user.id,
        prn: record.prn,
        rollNumber: record.rollNumber,
        department: record.department,
        course: record.course,
        year: record.year,
        division: record.division,
        mobile: record.mobile,
        dateOfBirth: record.dateOfBirth,
        address: record.address,
        enrollmentStatus: record.enrollmentStatus,
      },
    });
  }

  const active = records.filter((r) => r.enrollmentStatus === 'ACTIVE').length;
  const departmentCount = new Set(records.map((r) => r.department)).size;
  console.log(`  Seeded ${records.length} students (${active} active, ${records.length - active} inactive)`);
  console.log(`  across ${departmentCount} departments, from RCPIT's A.Y. 2025-26 PRN allotment list.`);
  console.log(`  Student sign-in password: ${env.seedDemoPassword} (real names/PRNs; contact info is placeholder).`);
}

// ---------------------------------------------------------------------------
// Module 3 — Faculty & Academic Management: OFFICIAL RCPIT DATA ONLY
//
// Everything below is transcribed from the official RCPIT website — never
// invented. Current scope is deliberately narrow: the Department of Applied
// Sciences & Humanities (DASH) and its First-Year B.Tech common curriculum
// only (see README → "Official data policy" for the full source list and the
// reasoning behind this scope). No other departments, no fake divisions, no
// fake faculty-subject assignments — those are left for an admin to add once
// the real information is known.
// ---------------------------------------------------------------------------

interface OfficialDepartmentSeed {
  name: string;
  code: string;
  description: string;
  establishedYear: number;
  intake: number;
  headOfDepartment: string;
  source: string;
  sourceUrl: string;
  sourceVerifiedAt: string;
}

interface OfficialFacultySeed {
  officialId: string;
  name: string;
  designation: string;
  qualification: string;
  expertise: string | null;
  experience: string;
  email: string;
  photo: string;
  source: string;
  sourceUrl: string;
  sourceVerifiedAt: string;
}

interface OfficialSubjectSeed {
  code: string;
  name: string;
  semester: number;
  courseCategory: string;
  credits: number;
  teachingScheme: string;
  subjectType: SubjectType;
  source: string;
  sourceUrl: string;
  sourceVerifiedAt: string;
}

const OFFICIAL_DEPARTMENT = JSON.parse(
  readFileSync(join(__dirname, 'data', 'dash-department.json'), 'utf-8'),
) as OfficialDepartmentSeed;

const OFFICIAL_FACULTY = JSON.parse(
  readFileSync(join(__dirname, 'data', 'dash-faculty.json'), 'utf-8'),
) as OfficialFacultySeed[];

const OFFICIAL_SUBJECTS = JSON.parse(
  readFileSync(join(__dirname, 'data', 'dash-subjects.json'), 'utf-8'),
) as OfficialSubjectSeed[];

// The syllabus PDF's own cover page: "First Year B. Tech / Batch: 2025-2026".
const CURRENT_ACADEMIC_SESSION_LABEL = '2025-26';

async function seedDashDepartment(): Promise<string> {
  const d = OFFICIAL_DEPARTMENT;
  const department = await prisma.academicDepartment.upsert({
    where: { code: d.code },
    update: {
      name: d.name,
      description: d.description,
      establishedYear: d.establishedYear,
      intake: d.intake,
      headOfDepartment: d.headOfDepartment,
      source: d.source,
      sourceUrl: d.sourceUrl,
      sourceVerifiedAt: new Date(d.sourceVerifiedAt),
    },
    create: {
      code: d.code,
      name: d.name,
      description: d.description,
      establishedYear: d.establishedYear,
      intake: d.intake,
      headOfDepartment: d.headOfDepartment,
      status: RecordStatus.ACTIVE,
      source: d.source,
      sourceUrl: d.sourceUrl,
      sourceVerifiedAt: new Date(d.sourceVerifiedAt),
    },
  });

  console.log(`  Seeded 1 official department: ${d.name} (${d.code}).`);
  return department.id;
}

// One Course row is needed because AcademicSubject requires a courseId — this
// represents the FY common curriculum itself ("Program: Common to All
// Branches" / "First Year B.Tech (All Branches)" per the official course
// structure document), not a standalone DASH degree program.
async function seedFybtechCommonCourse(departmentId: string): Promise<string> {
  const code = 'FYBTECH';
  const sourceUrl = 'https://www.rcpit.ac.in/uploads/syllabus/1787307706.pdf';
  const course = await prisma.academicCourse.upsert({
    where: { departmentId_code: { departmentId, code } },
    update: {
      name: 'First Year B.Tech (Common to All Branches)',
      durationYears: 1,
      source: 'RCPIT Official Website',
      sourceUrl,
      sourceVerifiedAt: new Date('2026-09-12'),
    },
    create: {
      name: 'First Year B.Tech (Common to All Branches)',
      code,
      departmentId,
      durationYears: 1,
      status: RecordStatus.ACTIVE,
      source: 'RCPIT Official Website',
      sourceUrl,
      sourceVerifiedAt: new Date('2026-09-12'),
    },
  });

  console.log(`  Seeded 1 course: ${course.name} (${code}).`);
  return course.id;
}

async function seedCurrentAcademicSession(): Promise<string> {
  const sourceUrl = 'https://www.rcpit.ac.in/uploads/syllabus/1787307706.pdf';
  const session = await prisma.academicSession.upsert({
    where: { label: CURRENT_ACADEMIC_SESSION_LABEL },
    update: { source: 'RCPIT Official Website', sourceUrl, sourceVerifiedAt: new Date('2026-09-12') },
    create: {
      label: CURRENT_ACADEMIC_SESSION_LABEL,
      status: RecordStatus.ACTIVE,
      source: 'RCPIT Official Website',
      sourceUrl,
      sourceVerifiedAt: new Date('2026-09-12'),
    },
  });

  console.log(`  Seeded 1 academic year: ${session.label}.`);
  return session.id;
}

async function seedDashSubjects(departmentId: string, courseId: string): Promise<void> {
  for (const s of OFFICIAL_SUBJECTS) {
    await prisma.academicSubject.upsert({
      where: { courseId_code: { courseId, code: s.code } },
      update: {
        name: s.name,
        semester: s.semester,
        credits: s.credits,
        subjectType: s.subjectType,
        courseCategory: s.courseCategory,
        teachingScheme: s.teachingScheme,
        source: s.source,
        sourceUrl: s.sourceUrl,
        sourceVerifiedAt: new Date(s.sourceVerifiedAt),
      },
      create: {
        name: s.name,
        code: s.code,
        departmentId,
        courseId,
        semester: s.semester,
        credits: s.credits,
        subjectType: s.subjectType,
        courseCategory: s.courseCategory,
        teachingScheme: s.teachingScheme,
        status: RecordStatus.ACTIVE,
        source: s.source,
        sourceUrl: s.sourceUrl,
        sourceVerifiedAt: new Date(s.sourceVerifiedAt),
      },
    });
  }

  const semesterCount = new Set(OFFICIAL_SUBJECTS.map((s) => s.semester)).size;
  console.log(`  Seeded ${OFFICIAL_SUBJECTS.length} official FYBTECH subjects across ${semesterCount} semesters.`);
}

async function seedDashFaculty(departmentId: string): Promise<void> {
  const passwordHash = await hashPassword(env.seedDemoPassword);

  for (const f of OFFICIAL_FACULTY) {
    const user = await prisma.user.upsert({
      where: { email: f.email.toLowerCase() },
      // Real faculty accounts stay INACTIVE until an authorized admin
      // verifies the person and activates sign-in — importing their public
      // profile is not the same as issuing them credentials (spec §6).
      update: { name: f.name },
      create: {
        name: f.name,
        email: f.email.toLowerCase(),
        passwordHash,
        role: Role.TEACHER,
        isActive: false,
      },
    });

    await prisma.teacher.upsert({
      where: { employeeId: f.officialId },
      update: {
        departmentId,
        designation: f.designation,
        qualification: f.qualification,
        specialization: f.expertise,
        experience: f.experience,
        profilePhoto: f.photo,
        source: f.source,
        sourceUrl: f.sourceUrl,
        sourceVerifiedAt: new Date(f.sourceVerifiedAt),
      },
      create: {
        userId: user.id,
        employeeId: f.officialId,
        departmentId,
        designation: f.designation,
        qualification: f.qualification,
        specialization: f.expertise,
        experience: f.experience,
        mobile: null,
        profilePhoto: f.photo,
        status: RecordStatus.ACTIVE,
        source: f.source,
        sourceUrl: f.sourceUrl,
        sourceVerifiedAt: new Date(f.sourceVerifiedAt),
      },
    });
  }

  console.log(`  Seeded ${OFFICIAL_FACULTY.length} official DASH faculty members.`);
  console.log('  Their accounts are inactive by design — see README → "Faculty user accounts".');
  console.log('  No faculty-subject assignments seeded: not published by the official source (spec §11).');
  console.log('  No divisions seeded: not published by the official source (spec §12).');
}

// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  if (env.isProduction) {
    throw new Error('Refusing to seed demo data with NODE_ENV=production.');
  }

  console.log('Seeding demo role accounts (Module 1)…');
  await seedDemoAccounts();

  console.log('\nSeeding student records from the real A.Y. 2025-26 PRN list (Module 2)…');
  await seedStudents();

  console.log('\nSeeding official RCPIT DASH academic data (Module 3)…');
  const departmentId = await seedDashDepartment();
  const courseId = await seedFybtechCommonCourse(departmentId);
  await seedCurrentAcademicSession();
  await seedDashSubjects(departmentId, courseId);
  await seedDashFaculty(departmentId);

  console.log(
    '\nRole accounts above are DEMO/DEVELOPMENT only. Student names/PRNs are real institutional data.' +
      '\nModule 3 department/faculty/subject data is real, sourced from the official RCPIT website — see README → "Official data policy".\n',
  );
}

main()
  .catch((error) => {
    console.error('[smartattend] Seed failed:', error);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
