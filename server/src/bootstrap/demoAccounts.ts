import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  AcademicYear,
  Course,
  type Department,
  type Division,
  type PrismaClient,
  RecordStatus,
  Role,
  type SubjectType,
} from '@prisma/client';
import { hashPassword, verifyPassword } from '../utils/password';

/**
 * TEMPORARY live demo accounts — one per role — at the project owner's request.
 *
 *   Admin    admin@rcpit.ac.in   (System Administrator)
 *   Teacher  username "teacher"  (Dr. Kiran Eknath Suryavanshi — official DASH faculty record)
 *   Student  username "hrishi"   (Mali Hrishikesh Subhash — real PRN 251109065)
 *
 * Also ensures the minimum real academic records they need: the official DASH
 * department, the FYBTECH common course, academic year 2025-26, the official
 * Chemistry subject (RCP23FBS103) and Chemistry on Friday/Saturday 10:00–11:00
 * for the teacher — all read from the official JSON files in prisma/data/.
 *
 * Runs at server start-up while DEMO_ACCOUNTS is "on" (see config/env.ts), and
 * from prisma/live-demo-accounts.ts. Idempotent: upserts and find-then-create
 * only, nothing is ever deleted, and a password is only re-set when it no
 * longer matches the demo password. Never logs passwords.
 *
 * REMOVE before real use: set DEMO_ACCOUNTS=off (and reset or deactivate the
 * three accounts in Users & Roles), and delete the login-page panel.
 */

export const DEMO_ACCOUNTS = {
  admin: { name: 'System Administrator', email: 'admin@rcpit.ac.in', password: 'Rcpit@2025' },
  teacher: { email: 'kiran.suryavanshi@rcpit.ac.in', username: 'teacher', password: 'teacher' },
  student: { prn: '251109065', username: 'hrishi', password: 'Hrishi' },
};
const ACCOUNTS = DEMO_ACCOUNTS;

/**
 * More TEMPORARY student logins, at the project owner's request: login ID and
 * password are both the first four letters of the student's first name (the
 * roster lists "Surname First-name Father's-name").
 */
export const EXTRA_STUDENTS = [
  { prn: '251109003', username: 'sidd', password: 'Sidd' }, // Kumbhar Siddhant Anil
  { prn: '251109027', username: 'kara', password: 'Kara' }, // Tayade Karankumar Vikas
  { prn: '251109063', username: 'tanu', password: 'Tanu' }, // Patil Tanushree Yogesh
];

/**
 * TEMPORARY logins for every other student on the roster, at the project
 * owner's request: login ID and password are both the student's first name (the
 * second word of "Surname First-name Father's-name"), lowercase as the ID and
 * capitalised as the password. The four students above keep their short logins.
 *
 *   IT (created first, kept stable): a first name shared within IT gets the
 *     PRN's last three digits appended ("harshal116").
 *   Other departments: the bare first name only when no other student on the
 *     roster has it, otherwise the last three PRN digits, or the full PRN if
 *     that is still taken — so every login stays unique.
 */
export function rosterAccounts(roster: RealStudent[]): Array<{ prn: string; username: string; password: string }> {
  const fixed = new Set([ACCOUNTS.student.prn, ...EXTRA_STUDENTS.map((x) => x.prn)]);
  const rest = roster.filter((x) => !fixed.has(x.prn));
  const it = rest.filter((x) => x.department === 'INFORMATION_TECHNOLOGY');
  const others = rest.filter((x) => x.department !== 'INFORMATION_TECHNOLOGY');
  const firstName = (x: RealStudent) => (x.name.trim().split(/\s+/)[1] ?? x.name.trim()).replace(/[^A-Za-z]/g, '').toLowerCase();
  const countOf = (list: RealStudent[]) => {
    const counts = new Map<string, number>();
    for (const x of list) counts.set(firstName(x), (counts.get(firstName(x)) ?? 0) + 1);
    return counts;
  };
  const itCounts = countOf(it);
  const allCounts = countOf(roster);
  const taken = new Set([ACCOUNTS.teacher.username, ACCOUNTS.student.username, ...EXTRA_STUDENTS.map((x) => x.username)]);
  const account = (x: RealStudent, login: string) => {
    taken.add(login);
    return { prn: x.prn, username: login, password: login.charAt(0).toUpperCase() + login.slice(1) };
  };
  return [
    ...it.map((x) => account(x, (itCounts.get(firstName(x)) ?? 0) > 1 ? `${firstName(x)}${x.prn.slice(-3)}` : firstName(x))),
    ...others.map((x) => {
      const first = firstName(x);
      const candidates = [...((allCounts.get(first) ?? 0) === 1 ? [first] : []), `${first}${x.prn.slice(-3)}`, `${first}${x.prn}`];
      return account(x, candidates.find((c) => !taken.has(c)) ?? `${first}${x.prn}`);
    }),
  ];
}

const CITIES = ['Shirpur', 'Dhule', 'Nandurbar', 'Jalgaon', 'Amalner', 'Sindkheda'];

/** One real roster student with a sign-in: upserts the user and the Student record (never deletes). */
async function ensureStudent(
  prisma: PrismaClient,
  roster: RealStudent[],
  account: { prn: string; username: string; password: string },
  options: { keepPassword?: boolean } = {},
): Promise<{ name: string; prn: string; username: string }> {
  const index = roster.findIndex((x) => x.prn === account.prn);
  const st = roster[index];
  if (!st) throw new Error(`PRN ${account.prn} not found in prisma/data/rcpit-students-2025-26.json.`);
  // Same deterministic placeholder contact fields the dev seed generates (not real personal data).
  const email = `${st.name.toLowerCase().replace(/\s+/g, '.')}.${st.rollNumber.toLowerCase()}@students.rcpit.ac.in`;
  const existing = await prisma.user.findUnique({ where: { email } });
  // Bulk accounts that already have their login skip the (slow) bcrypt check on every start-up.
  const keep = options.keepPassword && existing?.username === account.username;
  const user = existing
    ? await prisma.user.update({
        where: { email },
        data: { username: account.username, role: Role.STUDENT, isActive: true, ...(keep ? {} : await passwordUpdate(existing.passwordHash, account.password)) },
      })
    : await prisma.user.create({
        data: { name: st.name, email, username: account.username, role: Role.STUDENT, isActive: true, passwordHash: await hashPassword(account.password) },
      });
  await prisma.student.upsert({
    where: { prn: st.prn },
    update: { enrollmentStatus: 'ACTIVE' },
    create: {
      userId: user.id, prn: st.prn, rollNumber: st.rollNumber, department: st.department, course: Course.BTECH,
      year: AcademicYear.FIRST, division: st.division, mobile: `9${String(700000000 + index * 11).padStart(9, '0')}`,
      dateOfBirth: new Date(Date.UTC(new Date().getUTCFullYear() - 18, index % 12, (index % 27) + 1)),
      address: `${CITIES[index % CITIES.length]}, Maharashtra`, enrollmentStatus: 'ACTIVE',
    },
  });
  return { name: st.name, prn: st.prn, username: account.username };
}
const SUBJECT_CODE = 'RCP23FBS103'; // Chemistry, Semester I — official FYBTECH course structure
const ACADEMIC_YEAR = '2025-26';
const SYLLABUS_URL = 'https://www.rcpit.ac.in/uploads/syllabus/1787307706.pdf';

/** prisma/data, found from the TypeScript source, the compiled build, or the working directory. */
function dataDir(): string {
  const candidates = [
    join(__dirname, '..', '..', 'prisma', 'data'),
    join(__dirname, '..', '..', '..', 'prisma', 'data'),
    join(process.cwd(), 'prisma', 'data'),
  ];
  const found = candidates.find((dir) => existsSync(join(dir, 'dash-department.json')));
  if (!found) throw new Error('Official data files (prisma/data) not found.');
  return found;
}
const data = (file: string) => JSON.parse(readFileSync(join(dataDir(), file), 'utf-8'));

interface RealStudent { name: string; prn: string; rollNumber: string; department: Department; division: Division }
interface OfficialFaculty {
  officialId: string; name: string; email: string; designation: string; qualification: string;
  expertise: string | null; experience: string | null; photo: string | null; source: string; sourceUrl: string; sourceVerifiedAt: string;
}
interface OfficialSubject {
  code: string; name: string; semester: number; credits: number; subjectType: SubjectType; courseCategory: string | null;
  teachingScheme: string | null; source: string; sourceUrl: string; sourceVerifiedAt: string;
}

/** Hash only when the stored password doesn't already match — keeps start-up fast and avoids needless writes. */
async function passwordUpdate(existingHash: string | undefined, password: string) {
  if (existingHash && (await verifyPassword(password, existingHash))) return {};
  return { passwordHash: await hashPassword(password) };
}

export interface DemoAccountsResult {
  admin: string;
  teacher: string;
  student: string;
  prn: string;
  extraStudents: string[];
  rosterStudents: number;
  timetableCreated: number;
}

export async function ensureDemoAccounts(prisma: PrismaClient): Promise<DemoAccountsResult> {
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
  const existingAdmin = await prisma.user.findUnique({ where: { email: ACCOUNTS.admin.email } });
  const admin = await prisma.user.upsert({
    where: { email: ACCOUNTS.admin.email },
    update: { role: Role.ADMIN, isActive: true, ...(await passwordUpdate(existingAdmin?.passwordHash, ACCOUNTS.admin.password)) },
    create: { name: ACCOUNTS.admin.name, email: ACCOUNTS.admin.email, role: Role.ADMIN, isActive: true, passwordHash: await hashPassword(ACCOUNTS.admin.password) },
  });

  // --- Teacher: the official faculty record ------------------------------
  const f = (data('dash-faculty.json') as OfficialFaculty[]).find((x) => x.email.toLowerCase() === ACCOUNTS.teacher.email);
  if (!f) throw new Error(`Faculty ${ACCOUNTS.teacher.email} not found in prisma/data/dash-faculty.json.`);
  const existingTeacher = await prisma.user.findUnique({ where: { email: ACCOUNTS.teacher.email } });
  const teacherUser = await prisma.user.upsert({
    where: { email: ACCOUNTS.teacher.email },
    update: { username: ACCOUNTS.teacher.username, role: Role.TEACHER, isActive: true, ...(await passwordUpdate(existingTeacher?.passwordHash, ACCOUNTS.teacher.password)) },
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

  // --- Students: real PRN records ------------------------------------
  const roster = data('rcpit-students-2025-26.json') as RealStudent[];
  const hrishi = await ensureStudent(prisma, roster, ACCOUNTS.student);
  const extra = [];
  for (const account of EXTRA_STUDENTS) extra.push(await ensureStudent(prisma, roster, account));
  const rosterLogins = rosterAccounts(roster);
  for (const account of rosterLogins) await ensureStudent(prisma, roster, account, { keepPassword: true });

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

  return {
    admin: admin.email,
    teacher: teacherUser.name,
    student: hrishi.name,
    prn: hrishi.prn,
    extraStudents: extra.map((x) => `${x.name} (${x.username})`),
    rosterStudents: rosterLogins.length,
    timetableCreated: created,
  };
}
