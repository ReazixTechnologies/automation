# SmartAttend Pro

**Intelligent QR-Based Attendance Management System**

Shirpur Education Society's
**R. C. Patel Institute of Technology, Shirpur** — An Autonomous Institute
Department of Information Technology · Semester III Project

---

## Status

> ### ✅ Modules 1–4 are complete, plus a full Admin Panel.
>
> The remaining six modules have **not** been built. SmartAttend Pro as a whole
> is not finished — what exists today is a working, secured authentication layer,
> full Student, Faculty & Academic Management, and Timetable CRUD systems for
> administrators, plus real (empty-until-populated) read-only timetable views
> for Teacher and Student, plus a complete, database-backed Admin Panel
> (Dashboard, Users & Roles, Activity Logs, Academic Years, Attendance
> infrastructure, Admin Profile & Settings) tying all of it together.

The project is planned as ten modules:

| #  | Module                            | Status         |
|----|-----------------------------------|----------------|
| 01 | Authentication & Role Management  | **Complete**   |
| 02 | Student Management                | **Complete**   |
| 03 | Faculty & Academic Management     | **Complete**   |
| 04 | Timetable & Class Scheduling      | **Complete**   |
| —  | **Admin Panel** (cross-cutting)   | **Complete**   |
| 05 | Dynamic QR Attendance             | Not started    |
| 06 | Live Attendance Monitoring        | Not started    |
| 07 | Student Attendance Dashboard      | Not started    |
| 08 | Teacher Dashboard & Reports       | Not started    |
| 09 | Notifications & Alerts            | Not started    |
| 10 | Admin Dashboard & System Overview | Not started    |

---

## Purpose

Manual attendance in lecture halls is slow and easy to falsify. SmartAttend Pro
replaces the roll-call with a rotating QR code that students scan from their own
device, giving teachers an accurate register and students a live view of their
own attendance.

Module 1 delivers the identity layer every later module depends on: who a person
is, which of the three roles they hold, and what the server will let them reach.

---

## Technology stack

**Frontend** — React 18 · TypeScript · Vite 6 · Tailwind CSS v4 · React Router 7 ·
React Hook Form · Zod · Framer Motion · Lucide icons

**Backend** — Node.js · Express 4 · TypeScript

**Database** — PostgreSQL · Prisma ORM

**Auth** — JSON Web Tokens in an httpOnly cookie · bcryptjs password hashing

```
Sem project/
├── client/                  React + Vite web client
│   ├── public/assets/
│   │   ├── college/         RCPIT crest, lockup, campus backdrop
│   │   └── achievements/    Institute placement & achievement posters
│   └── src/
│       ├── components/      auth/, branding/, layout/, students/, ui/
│       ├── context/         AuthProvider, ToastProvider — global state
│       ├── routes/          ProtectedRoute, RoleRoute, PublicOnlyRoute
│       ├── pages/           login, register, forgot-password, 403, portals, admin/
│       ├── data/            achievements.ts (slideshow content)
│       └── lib/             api client, student API, validation schemas
└── server/                  Express API
    ├── prisma/              schema.prisma, migrations, seed.ts
    └── src/
        ├── config/env.ts        validated environment loading
        ├── middleware/          authenticate, authorizeRole, error, rate limit
        ├── modules/auth/        routes → controller → service
        ├── modules/students/    routes → controller → service (Module 2)
        └── utils/               jwt, password, apiError
```

---

## Installation

**Requirements:** Node.js 20+, npm 10+, and a running PostgreSQL 14+ server.

```bash
# 1. Install dependencies for both applications
npm run install:all

# 2. Create the database
createdb smartattend

# 3. Configure the backend environment (see below)
cp server/.env.example server/.env
$EDITOR server/.env

# 4. Create the schema and seed the demo accounts
npm run db:migrate
npm run db:seed
```

### Environment variables

Copy `server/.env.example` to `server/.env` and fill it in. The server refuses
to start if anything required is missing or if `JWT_SECRET` is too short — it
never falls back to a built-in default.

| Variable                  | Required | Description                                                        |
|---------------------------|----------|--------------------------------------------------------------------|
| `DATABASE_URL`            | yes      | PostgreSQL connection string used by Prisma.                       |
| `JWT_SECRET`              | yes      | Signing key for access tokens. Minimum 32 characters.              |
| `JWT_EXPIRES_IN`          | no       | Token lifetime for a normal sign-in. Default `12h`.                |
| `JWT_REMEMBER_EXPIRES_IN` | no       | Token lifetime when "Remember me" is ticked. Default `30d`.        |
| `PORT`                    | no       | API port. Default `4000`.                                          |
| `NODE_ENV`                | no       | `development` \| `production` \| `test`. Default `development`.    |
| `CLIENT_ORIGIN`           | no       | Origin allowed to send credentialed requests. Default `:5173`.     |
| `SEED_DEMO_PASSWORD`      | no       | Password given to the seeded demo accounts. Default `Rcpit@2025`.  |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`client/.env.example` documents one optional client variable
(`VITE_DEMO_PASSWORD`). `.env` files are gitignored; only the `.env.example`
templates are committed.

---

## Running

Two terminals:

```bash
npm run dev:server     # API on http://localhost:4000
npm run dev:client     # Web on http://localhost:5173
```

The Vite dev server proxies `/api` to the backend, so the browser talks to a
single origin and the auth cookie needs no cross-site exemptions.

### Other commands

```bash
npm run build          # Type-check and build both applications
npm run typecheck      # TypeScript, both applications
npm run lint           # ESLint on the client
npm run db:migrate     # prisma migrate dev
npm run db:seed        # Re-seed the demo accounts
npm --prefix server run prisma:studio    # Browse the database
```

---

## Demo accounts

> ⚠️ **These are DEMO / DEVELOPMENT credentials only.**
> They are not real institutional accounts and no real person's credentials
> appear anywhere in this project. They exist so role-based routing can be
> tested. Never seed them into a production database — `npm run db:seed`
> refuses to run when `NODE_ENV=production`.

| Role    | Email                 | Password     |
|---------|-----------------------|--------------|
| Admin   | `admin@rcpit.ac.in`   | `Rcpit@2025` |
| Teacher | `teacher@rcpit.ac.in` | `Rcpit@2025` |
| Student | `student@rcpit.ac.in` | `Rcpit@2025` |

Change the password by setting `SEED_DEMO_PASSWORD` in `server/.env` before
seeding. In a development build the login screen shows a panel that fills the
form with one of these accounts; that panel is stripped from production builds.

---

## Authentication architecture

```
  Browser                          Express API                     PostgreSQL
     │                                  │                               │
     │  POST /api/auth/login            │                               │
     │─────────────────────────────────►│                               │
     │                                  │  find user by email           │
     │                                  │──────────────────────────────►│
     │                                  │  bcrypt.compare(pw, hash)     │
     │                                  │  check isActive               │
     │                                  │  sign JWT { userId, role }    │
     │  Set-Cookie: sap_token           │                               │
     │  (httpOnly, SameSite=Lax)        │                               │
     │◄─────────────────────────────────│                               │
     │                                  │                               │
     │  GET /api/auth/me  (cookie)      │                               │
     │─────────────────────────────────►│  verify signature + expiry    │
     │                                  │  RE-READ the user row ────────►│
     │  { id, name, email, role }       │  (role is never taken from    │
     │◄─────────────────────────────────│   the token alone)            │
```

Key decisions:

- **The token lives in an httpOnly cookie**, not `localStorage`. Page scripts
  cannot read it, and `POST /api/auth/logout` genuinely clears the browser's
  copy rather than just forgetting it client-side.
- **The client holds no token and trusts no local flag.** On load, the app asks
  `/api/auth/me` who the cookie belongs to. That answer is what makes the UI
  consider a user signed in, so the browser can never *appear* authenticated
  while the server disagrees.
- **Roles are re-read from the database on every request.** The JWT carries a
  role claim for convenience, but `authenticateToken` looks the user up again,
  so deactivating or demoting an account takes effect immediately instead of
  when the token expires.
- **"Remember me"** issues a 30-day token in a persistent cookie; without it the
  token lasts 12 hours. Both lifetimes are configurable.
- **Passwords are bcrypt hashes at cost 12**, generated per account.
  `passwordHash` is never selected into an API response — every response is
  built from a `SafeUser` projection that has no such field.
- **Route guards are a usability layer, not the security boundary.**
  `ProtectedRoute` and `RoleRoute` stop a browser from rendering a page it
  shouldn't, including on direct URL entry, but the real protection is
  `authenticateToken` + `authorizeRole` on the server, which refuse the request
  no matter what the UI does.

### Why ADMIN is not self-service

Public registration accepts **Student** and **Teacher** only:

- **Student** — created active, can sign in immediately.
- **Teacher** — created with `isActive: false`. The account exists but cannot
  sign in until an administrator activates it; attempting to do so returns a
  clear "awaiting approval" message.
- **Admin** — rejected outright. `registerSchema` does not accept `ADMIN`, so
  posting `"role": "ADMIN"` to `/api/auth/register` fails validation regardless
  of what the form offers. Administrator accounts are provisioned by seeding or
  directly in the database.

This is the safer of the two options in the brief: there is no "admin
registration key" to leak, because there is no public path to an admin account
at all.

### API

| Method | Endpoint             | Auth | Purpose                                        |
|--------|----------------------|------|------------------------------------------------|
| `POST` | `/api/auth/register` | –    | Create a Student or Teacher account.           |
| `POST` | `/api/auth/login`    | –    | Verify credentials, issue the session cookie.  |
| `POST` | `/api/auth/logout`   | –    | Clear the session cookie.                      |
| `GET`  | `/api/auth/me`       | ✅   | Current user's safe profile.                   |
| `GET`  | `/api/health`        | –    | Liveness check.                                |

Errors come back in a single shape, with a generic message where detail would
help an attacker (a wrong password and an unknown account both return
`Invalid email or password.`):

```json
{ "error": { "code": "BAD_REQUEST", "message": "…", "fieldErrors": { "email": "…" } } }
```

`/api/auth/register` and `/api/auth/login` are rate-limited to 20 attempts per
IP per 10 minutes.

### Database

```prisma
enum Role { ADMIN TEACHER STUDENT }

model User {
  id           String   @id @default(cuid())
  name         String
  email        String   @unique
  passwordHash String
  role         Role     @default(STUDENT)
  isActive     Boolean  @default(true)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}
```

Deliberately minimal. PRN, department, semester, division and the rest are
academic facts that belong to the `Student` and `Teacher` models introduced in
Modules 2 and 3; those will reference `User.id` rather than bloating this table.

---

## Routes

| Route                 | Access                 | Notes                                   |
|-----------------------|------------------------|-----------------------------------------|
| `/login`              | Signed-out             | Signed-in users go to their portal.      |
| `/register`           | Signed-out             | Student / Teacher only.                  |
| `/forgot-password`    | Public                 | Guidance only — see the note below.      |
| `/unauthorized`       | Public                 | 403 page.                                |
| `/admin`              | **ADMIN**              | Minimal dashboard placeholder.           |
| `/admin/students`     | **ADMIN**              | Student Management (Module 2).           |
| `/admin/students/:id` | **ADMIN**              | Student profile view.                    |
| `/teacher`            | **TEACHER**            | Placeholder portal.                      |
| `/student`            | **STUDENT**            | Placeholder portal.                      |

The Teacher and Student portals are intentionally empty shells confirming that
the right role reached the right page — their real dashboards are Modules 7 and
8. The Admin portal now has a working Student Management section (below); its
full dashboard is Module 10.

**Password reset is not implemented.** `/forgot-password` explains that recovery
goes through the department office. There is no reset endpoint and no email is
sent; a real flow needs mail delivery and signed single-use tokens, which are
out of scope for this module. The screen says so rather than showing a form that
silently does nothing.

---

## Interface

Light theme only — there is no dark mode anywhere in the product.

| Token          | Value     | Use                          |
|----------------|-----------|------------------------------|
| Primary navy   | `#0B2A4A` | Headings, primary buttons    |
| Gold           | `#D9A928` | Accent rule, category labels |
| Institutional red | `#B51217` | Alerts, the 403 screen    |
| Background     | `#F7F9FC` | Application canvas           |
| Surface        | `#FFFFFF` | Cards and fields             |
| Primary text   | `#162033` | Body copy                    |
| Secondary text | `#64748B` | Hints and captions           |
| Success        | `#198754` | Confirmations                |
| Warning        | `#F59E0B` | Pending states               |
| Error          | `#DC2626` | Validation failures          |

Defined once as CSS custom properties in `client/src/index.css` and consumed
through Tailwind's theme, so no screen invents its own colours.

**Layout** — the login and registration screens are a two-column split on
desktop and tablet (credentials left, achievement showcase right) and stack on
mobile as branding → form → showcase, keeping the fields above the fold.
Verified free of horizontal scrolling at 360, 430, 768, 1024 and 1440 px.

**Accessibility** — semantic landmarks, a visible focus ring on every
interactive element, labels bound to inputs, `role="alert"` on validation
errors, alt text on every image, accessible names on icon-only buttons
(including the password toggle and carousel controls), arrow-key navigation in
the carousel, and a `prefers-reduced-motion` rule that disables the slideshow
animation.

---

## Assets

Supplied institute material lives in `client/public/assets/`:

```
college/
  rcpit-logo.png        SES crest (cropped from the institute's own poster)
  rcpit-lockup.png      Full branding lockup, kept for reference
  rcpit-building.jpg    ← NOT SUPPLIED YET (see below)
achievements/
  placement-tcs-9lpa.png
  placement-amazon-7lpa.png
  placement-recruitcrm-7lpa.png
  placement-webmd-6-7lpa.png
  placement-amazon-6lpa.png
  achievement-tech-expo-iitg.png
```

The slideshow content in `client/src/data/achievements.ts` is transcribed
verbatim from those posters. No package figure, company, award or ranking has
been invented — if it is not printed on the poster, it is not in the file.

### Campus backdrop — action needed

`CollegeBackground.tsx` uses `assets/college/rcpit-building.jpg` as the global
backdrop (~8 % opacity behind a white wash) on every page. **That photograph was
not among the supplied assets**, so the backdrop currently falls back to a plain
navy tint — deliberately abstract rather than a stock photo of some other campus
standing in for RCPIT.

To finish it, drop the campus photograph in at exactly that path:

```
client/public/assets/college/rcpit-building.jpg
```

No code change is required; the component picks it up automatically.

---

## Testing performed

All fourteen scenarios from the module brief were run against the real
application in a headless browser (registration and sign-in go through the
actual API and database — nothing is mocked), plus two extra security checks.
**22 of 22 passed.**

| # | Scenario | Result |
|---|----------|--------|
| 1  | Register a student → success state, then redirect to `/login` | ✅ |
| 2  | Log in as that new student | ✅ |
| 3  | Student lands on `/student` | ✅ |
| 4  | Logout → back to `/login`, and `/api/auth/me` then returns 401 | ✅ |
| 5  | Log in as teacher | ✅ |
| 6  | Teacher lands on `/teacher` | ✅ |
| 7  | Log in as admin | ✅ |
| 8  | Admin lands on `/admin` | ✅ |
| 9  | Student types `/admin` → 403 page; server still reports `STUDENT` | ✅ |
| 10 | Signed-out visitor types `/student`, `/teacher`, `/admin` → `/login` | ✅ |
| 11 | Wrong password → "Invalid email or password.", stays on `/login` | ✅ |
| 12 | Duplicate email → registration rejected with a field error | ✅ |
| 13 | Refresh an authenticated page → session survives | ✅ |
| 14 | Forged/invalid token → user returned to `/login` | ✅ |
| +  | `/api/auth/me` never returns `passwordHash` or any bcrypt string | ✅ |
| +  | Auth cookie is httpOnly and unreadable from JavaScript | ✅ |

Also verified directly against the API: teacher registration creates an inactive
account, an inactive account is refused at login, `role: "ADMIN"` is rejected by
public registration, mismatched passwords are refused server-side, and every
stored password is a 60-character bcrypt `$2a$12$` hash.

`npm run typecheck`, `npm run lint` and `npm run build` all pass with no errors
or warnings, and both applications report **0 npm audit vulnerabilities**.

---

## Known limitations

- **PRN sign-in is not live.** The login field is labelled "Email / PRN" per the
  design, but only an email resolves to an account today; entering something
  without an `@` returns a message rather than a misleading "invalid
  credentials". Wiring PRN lookup into `/api/auth/login` was not part of the
  Module 2 brief and was left untouched so Module 1's authentication flow
  stays exactly as tested.
- **No password reset**, as described above. A newly created student's
  one-time password (see below) is shown to the admin instead.
- **Teacher approval has no UI.** A pending teacher is activated by flipping
  `isActive` in the database (or via Prisma Studio). The admin screen that does
  this belongs to Module 10.
- **The rate limiter is in-process.** It resets on restart and is per-instance,
  which suits a single-node college deployment; a shared store would be needed
  behind more than one server.
- **The campus backdrop photograph is still missing** — see above.
- **Module 2's `Student.department`/`course`/`division` are still controlled
  enum values, not a relation to Module 3's `AcademicDepartment` table.**
  `students.options.ts` remains the single source of truth for those dropdown
  labels — see Module 3 → "Why a separate set of tables" for why the two
  systems weren't merged.
- **No profile photo upload.** `profilePhoto` is a URL field; there is no file
  storage yet, so students without one get an initials avatar instead.

---

## Module 2 — Student Management

Admin-only CRUD for student records, layered on top of Module 1's `User`
table rather than bloating it — the same pattern the Module 1 README called
out in advance.

### Database

```prisma
model Student {
  id     String @id @default(cuid())
  userId String @unique
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)

  prn        String @unique
  rollNumber String

  department Department
  course     Course
  year       AcademicYear
  division   Division

  mobile       String
  profilePhoto String?
  dateOfBirth  DateTime?
  address      String?

  enrollmentStatus EnrollmentStatus @default(ACTIVE)

  @@unique([department, year, division, rollNumber], name: "rollNumberPerClass")
}
```

- **One `Student` row per `User` row**, linked 1:1 and cascade-deleted with it.
  Academic facts live on `Student`; identity and credentials stay on `User`.
- **PRN is globally unique.** Roll numbers are only unique *within* a class —
  `[department, year, division, rollNumber]` — since two students in different
  classes can legitimately both be "01".
- **Department, Course, Year and Division are enums**, seeded from a single
  label map (`students.options.ts`) that both the `/api/students/options`
  endpoint and the seed script read from, so the dropdown list and the
  database constraint can never drift apart.

### API

| Method  | Endpoint                    | Auth      | Purpose                                          |
|---------|------------------------------|-----------|---------------------------------------------------|
| `GET`   | `/api/students/options`     | ✅ ADMIN  | Department/course/year/division/status dropdowns. |
| `GET`   | `/api/students/stats`       | ✅ ADMIN  | Total / active / inactive / by-year counts.        |
| `GET`   | `/api/students`             | ✅ ADMIN  | Paginated, searchable, filterable, sortable list.  |
| `GET`   | `/api/students/:id`         | ✅ ADMIN  | A single student's full profile.                   |
| `POST`  | `/api/students`             | ✅ ADMIN  | Create a student + linked `User` account.          |
| `PUT`   | `/api/students/:id`         | ✅ ADMIN  | Update academic/contact fields.                    |
| `PATCH` | `/api/students/:id/status`  | ✅ ADMIN  | Deactivate / reactivate.                           |

Every route in `students.routes.ts` runs `authenticateToken` then
`authorizeRole('ADMIN')` — there is no partial access for Teacher or Student.
This is enforced on the server; the client's route guard and hidden sidebar
links are a usability layer only, exactly as Module 1 established.

`GET /api/students` accepts `search`, `department`, `year`, `division`,
`status`, `sortBy` (`name` \| `prn` \| `rollNumber` \| `year`), `sortDir`,
`page` and `pageSize` — all combinable, all executed as a single Prisma query
so the database does the filtering rather than the browser.

### Creating a student

`POST /api/students` creates the `User` (role hardcoded to `STUDENT` — there is
no field the request body could use to ask for anything else) and the
`Student` row in one transaction, generates a random one-time password, and
returns it **once** in the response body. It is bcrypt-hashed before storage
and is never retrievable again — the admin must copy it down immediately
(the client shows it in a dedicated dialog with a copy button). A real
outbound-email flow is Module 9's job.

Deactivating a student (`enrollmentStatus: INACTIVE`) also flips the linked
`User.isActive` to `false` in the same transaction, so an inactive student
cannot sign in — the two states never drift apart.

### Why email is read-only after creation

Email is the identifier `/api/auth/login` resolves against. Letting the Edit
form change it would mean quietly rewriting how a student signs in from a
screen that isn't the authentication module, with no re-verification step.
The edit form displays it disabled instead; changing a student's email is out
of scope until a dedicated, verified flow exists.

### Frontend

```
client/src/
├── components/students/   StudentTable, StudentFilters, StudentForm,
│                           StudentAvatar, StudentStatusBadge,
│                           StudentActionMenu, StudentStats,
│                           TemporaryPasswordDialog
├── components/layout/      AdminLayout, AdminSidebar (new — sidebar + topbar
│                           shell for the Admin portal specifically)
├── components/ui/          Select, Drawer, ConfirmDialog, Pagination,
│                           ToastProvider (new, generic — any later module
│                           can call useToast() rather than inventing its own)
├── lib/studentApi.ts       Typed wrapper over `api` for every endpoint above
├── lib/studentValidation.ts  Zod mirror of the server schemas
└── pages/admin/            DashboardPage, StudentsPage, StudentProfilePage
```

Add/Edit open in a right-hand drawer rather than a separate page, so the admin
never loses their filtered list underneath it. The student list is desktop
tables / mobile cards from the same data, per the same responsive rule Module
1 set for its own screens.

### Testing performed

All seventeen scenarios from the module brief were run directly against the
running API (login → cookie → request), since the browser automation tool was
unavailable in this environment; the frontend was verified by type-checking,
linting and building cleanly against the same contracts.

| # | Scenario | Result |
|---|----------|--------|
| 1  | Admin signs in, requests `/api/students` | ✅ 200 |
| 2  | Student signs in, requests `/api/students` | ✅ 403 |
| 3  | Teacher signs in, requests `/api/students` | ✅ 403 |
| +  | No session at all, requests `/api/students` | ✅ 401 |
| 4  | Admin creates a student | ✅ Row created, temporary password returned once |
| 5  | Admin creates a student with a duplicate PRN | ✅ 409 with a field-level message |
| 6  | Search by PRN | ✅ Correct single match |
| 7  | Search by name | ✅ Correct match |
| 8  | Filter by department | ✅ Correct subset |
| 9  | Filter by year | ✅ Correct subset |
| 10 | Filter by division | ✅ Correct subset |
| 11 | Combine department + year + division | ✅ Correct intersection |
| 12 | Admin edits a student (`PUT`) | ✅ Database and response updated |
| 13 | Admin deactivates a student (`PATCH .../status`) | ✅ `enrollmentStatus` → `INACTIVE`, linked `User.isActive` → `false` |
| 14 | Admin reactivates that student | ✅ Both flip back |
| +  | `GET /api/students/:id` | ✅ Full profile, no `passwordHash` anywhere in the response |
| +  | `npm run typecheck`, `npm run lint`, `npm run build` (both apps) | ✅ Clean |

`npm run db:seed` loads all 899 first-year students from RCPIT's official
A.Y. 2025-26 PRN allotment list (`server/prisma/data/rcpit-students-2025-26.json`),
spanning all 9 departments, so the list, filters, sort and pagination have
real data to exercise the moment the app starts. Names, PRNs, roll numbers,
department and division are real institutional data; email, mobile, date of
birth and address are not in that source list and are generated as
placeholder contact info.

---

## Module 3 — Faculty & Academic Management

Admin-only CRUD for the academic foundation later modules build on: Faculty,
Department, Course, Subject, Division and Academic Year, plus a
Faculty↔Subject assignment. No timetable, QR attendance, or dashboards — those
are Modules 4–10.

### Official data policy

**SmartAttend Pro uses official RCPIT website data for institutional faculty
and academic information wherever available — never invented.** Module 3's
seed data is transcribed from:

- Department: <https://www.rcpit.ac.in/department-of-applied-sciences-and-humanities>
- Faculty: <https://www.rcpit.ac.in/applied-sciences-and-humanities-faculties>
- Syllabus: <https://www.rcpit.ac.in/applied-sciences-and-humanities-syllabus>
  (current FYBTECH Syllabus 2025-2026 PDF, linked from that page)

**Current academic scope is deliberately narrow: First Year B.Tech (FYBTECH),
Department of Applied Sciences & Humanities (DASH) only.** No other RCPIT
department, no second/third/fourth-year subjects, no divisions, and no
faculty-subject assignments are seeded — RCPIT doesn't publish the latter two
for this scope, and inventing them was explicitly out of bounds. An admin can
add real divisions and assignments through the UI once that information is
known; every list page's empty state says so.

Every Module 3 entity carries optional `source` / `sourceUrl` /
`sourceVerifiedAt` fields, populated only by the seed script — never by the
admin CRUD forms — so an "RCPIT Official Website" badge (linking to the
source page) always distinguishes verified institutional data from anything
an admin enters by hand. A field RCPIT doesn't publish (e.g. a faculty
member's mobile number, or their Area of Expertise) renders as **"Not
published"** rather than a blank or a guess.

### Why a separate set of tables, not an extension of Module 2's enums

Module 2's `Student.department` / `course` / `division` are fixed enums (see
"Known limitations" above). Module 3 needed real, admin-managed records
instead — so it adds seven new tables (`AcademicDepartment`, `AcademicCourse`,
`AcademicSubject`, `AcademicDivision`, `AcademicSession`, `Teacher`,
`FacultySubjectAssignment`) rather than converting those enums to relations.
Migrating existing student data onto new foreign keys was judged riskier than
the gain was worth for this module, so the two systems describe RCPIT's
departments independently — Module 2 still lists all nine engineering
branches from the PRN roster; Module 3 currently holds only DASH, per the
scope above. A future module can migrate `Student` onto `AcademicDepartment`
etc. without re-touching this module's schema.

`AcademicSession` (e.g. "2025-26" — the official syllabus PDF's own "Batch:
2025-2026" cover line) is a separate concept from the `AcademicYear` enum
(`FIRST`/`SECOND`/`THIRD`/`FOURTH`, a student's *year of study*) — the model
name avoids colliding with a value that already meant something else on
`Student`.

`AcademicCourse` currently holds one row: "First Year B.Tech (Common to All
Branches)" (code `FYBTECH`) under DASH — the official course-structure
document's own title for the shared first-year curriculum every branch
follows, not a standalone DASH degree program. `AcademicSubject.courseId`
requires *some* course, so this row exists to hang the 38 real FYBTECH
subjects off of.

### Database

```prisma
model AcademicDepartment {
  id  name  code @unique  description?
  establishedYear?  intake?  headOfDepartment?  status
  source?  sourceUrl?  sourceVerifiedAt?  …
}
model AcademicCourse  { id  name  code  departmentId→  durationYears  status  source?  sourceUrl?  … }
model AcademicSession { id  label @unique  startDate?  endDate?  status  source?  sourceUrl?  … }
model AcademicSubject {
  id  name  code  departmentId→  courseId→  semester  credits  subjectType
  courseCategory?  teachingScheme?  status  source?  sourceUrl?  sourceVerifiedAt?  …
}
model AcademicDivision { id  name  courseId→  yearOfStudy  academicSessionId→  capacity?  status  … }

model Teacher {
  id  userId→ @unique  employeeId @unique  departmentId→
  designation  qualification  specialization?  experience?  mobile?  profilePhoto?  status
  source?  sourceUrl?  sourceVerifiedAt?  …
}

model FacultySubjectAssignment {
  id  teacherId→  subjectId→  academicSessionId→  status  …
  @@unique([teacherId, subjectId, academicSessionId])
}
```

- **One `Teacher` row per `User` row**, the same 1:1/cascade pattern Module 2
  uses for `Student` — identity and credentials stay on `User`.
- **`Teacher.designation` is free text, not an enum.** Official RCPIT
  designations ("Head of Department, Professor", "Controller of Examination")
  don't fit a fixed category set the way Module 2's controlled academic
  fields do — the Faculty list page's designation filter is populated from
  the *distinct values actually in the data*, not a static list.
- **`Teacher.mobile` is optional.** RCPIT does not publish faculty phone
  numbers; nothing may be fabricated to satisfy a `NOT NULL` column.
- **`Teacher.employeeId`, for official records, is the identifier the RCPIT
  website itself publishes per faculty entry** (e.g. `"1-439824081"`) — not
  an asserted HR employee number (RCPIT doesn't publish those), simply the
  one unique value the source provides. Admin-added faculty get an
  admin-chosen ID instead.
- **Course/Subject codes are unique within their parent**, not institute-wide:
  `[departmentId, code]` on Course, `[courseId, code]` on Subject — mirrors
  Module 2's per-class roll-number uniqueness. Subject codes are transcribed
  exactly as printed, including a trailing `*` the syllabus uses on two codes.
- **A faculty member cannot be assigned the same subject twice in the same
  academic year** — `@@unique([teacherId, subjectId, academicSessionId])`. A
  faculty member *can* teach multiple subjects, and a subject *can* have
  multiple assignments (spec's "prevent accidental duplicate assignments" is
  enforced by this constraint, not by the API layer alone) — though none are
  seeded (see "Official data policy" above).
- **Nothing is ever hard-deleted.** Every entity has a `RecordStatus`
  (`ACTIVE`/`INACTIVE`) and a `PATCH .../status` endpoint; foreign keys use
  `onDelete: Restrict` so a referenced department/course can't be deleted out
  from under a course/subject that still points to it.

### API

All Module 3 routes require a signed-in `ADMIN`, same as Module 2's students
router — no partial access for Teacher or Student.

| Resource            | Base path                  | Notes                                                        |
|----------------------|----------------------------|---------------------------------------------------------------|
| Departments          | `/api/departments`         | `GET /all` (unpaginated, active-only) feeds dropdowns.         |
| Courses              | `/api/courses`             | Same `GET /all` pattern; validates department exists.          |
| Subjects              | `/api/subjects`             | Validates the selected course belongs to the selected department. |
| Divisions             | `/api/divisions`            | Validates course & academic year exist.                        |
| Academic Years        | `/api/academic-years`       | Backend-complete; no dedicated admin page (see below).          |
| Faculty               | `/api/faculty`              | `GET /options` (departments + *actually-used* designations), full CRUD, `GET /:id` also returns subject assignments. |
| Faculty Assignments    | `/api/faculty-assignments`  | Create/update/status; rejects duplicate teacher+subject+year.   |

Each list endpoint accepts `search`, relevant filter params, `page` and
`pageSize`, executed as a single Prisma query — same convention as
`GET /api/students`.

### Adding a faculty member

`POST /api/faculty` creates the `User` (role hardcoded to `TEACHER`) and
`Teacher` row in one transaction. For an admin manually adding a faculty
member, this returns a one-time password exactly like Module 2's
`POST /api/students`, and the account starts **active** immediately (the
admin has vetted the person; this differs from Module 1's self-registered
teacher accounts, which start inactive pending approval). **The 22 official
DASH faculty imported by the seed script are the one exception**: their `User`
rows exist (so the `Teacher` row's required relation is satisfiable) but stay
**inactive**, and no temporary password is ever shown for them — importing a
public profile page is not the same as issuing that real person credentials.
An authorized admin can activate a specific account later if the project
needs that faculty member to actually sign in.

### Scope trims

- **Academic Year (`AcademicSession`) has no dedicated admin page or sidebar
  link.** The API is complete (spec §23/§29), but the spec's own navigation
  list (§32) doesn't include it — Division's form reads the one seeded
  academic year (`2025-26`) from `GET /api/academic-years/all`. Managing
  academic years beyond the seed data is done via Prisma Studio for now, the
  same trim Module 2 applied to teacher approval.
- **Department/Course/Subject/Division pages don't use Module 2's
  `StudentTable`/`StudentFilters` components** (those are Student-specific);
  they share a lighter set of primitives (`RecordStatusBadge`,
  `EntityActionMenu`, `SourceBadge`) instead of one generic table component,
  so each page's columns stay simple TSX rather than a config-driven
  abstraction.
- **Program Core (`PC`) electives from the official course-structure document
  were not imported.** Semester II offers eight branch-taster electives
  (Foundation of IT, Fundamentals of AI & ML, Elements of Mechanical
  Engineering, …) — these belong to their respective engineering departments,
  not DASH, and creating those departments is out of the current scope (see
  "Official data policy"). "Biology for Computing" and "Lean Thinking",
  mentioned in DASH's own department-page prose, were also not imported: they
  don't appear as course-structure rows in the reviewed 2025-26 syllabus
  table, and nothing is fabricated to fill the gap.

### Demo data

`npm run db:seed` adds, after Module 2's real student data: **1 real
department** (DASH, with its official established year/intake/HOD), **1
course** (the FYBTECH common curriculum), **1 academic year** (`2025-26`),
**38 real subjects** (the full official Semester I + II FYBTECH course
structure, minus Program Core electives — see "Scope trims"), and **22 real
DASH faculty members** transcribed from the official faculty page, each with
their real photo, qualification, area of expertise, experience and email.
Zero divisions and zero faculty-subject assignments are seeded — see
"Official data policy". Module 1's three demo accounts (admin/teacher/student)
are unrelated fictional accounts and still use the `Rcpit@2025` demo password;
the 22 real faculty accounts are inactive and have no usable password (see
"Adding a faculty member" above).

---

## Module 4 — Timetable & Class Scheduling

Admin-managed class scheduling on top of Module 3's real academic records,
plus read-only "My Timetable" views for Teacher and Student. No QR, no
attendance sessions, no reports — those are Modules 5, 6 and 8.

**Timetable records are not fabricated. Actual schedule information is
displayed only when sourced from official RCPIT information or entered by an
authorized administrator.** No official RCPIT timetable was found to be
published for FYBTECH/DASH, so `npm run db:seed` creates **zero** timetable
rows — see "Official data policy" below.

### Database

```prisma
model Timetable {
  id                String
  departmentId      String    // → AcademicDepartment
  courseId          String    // → AcademicCourse
  yearOfStudy       AcademicYear
  semester          Int       // validated against the chosen subject's own semester
  divisionId        String?   // → AcademicDivision, optional — none exist yet (Module 3)
  subjectId         String    // → AcademicSubject
  teacherId         String?   // → Teacher, optional — "Not assigned" until a real one is entered
  academicSessionId String    // → AcademicSession
  dayOfWeek         DayOfWeek // MONDAY … SUNDAY
  startTime         String    // "HH:mm", 24-hour
  endTime           String    // "HH:mm", 24-hour
  classroom         String?   // optional — never a placeholder like "Room 101"
  status            RecordStatus @default(ACTIVE)
}
```

- **Faculty and classroom are the only two fields allowed to be empty.**
  Everything else that identifies *what class, for whom, when* is required —
  matching the spec's "only populate values that are known" rule without
  making the whole record optional.
- **No separate `Classroom` model.** A free-text field was the simpler
  architecture the spec explicitly allowed, and nothing today needs a managed
  classroom entity (capacity, building, equipment, …) — that can still be
  added later without touching `Timetable`'s other fields.
- **`semester` is denormalized from `AcademicSubject.semester`** (and
  validated to match it on every write) so list/filter queries don't need to
  join through Subject just to filter by semester — the same pattern Module 3
  uses for `AcademicSubject.courseCategory`.
- **Nothing is hard-deleted.** Same `RecordStatus` + `PATCH .../status`
  pattern as every Module 3 entity.

### Conflict detection

Before every create/update (and before reactivating a previously-deactivated
entry), the service checks all other **ACTIVE** entries on the same
`dayOfWeek` whose time range overlaps (`existing.start < new.end &&
existing.end > new.start`) against whichever of faculty / division /
classroom the new entry actually sets — a schedule with none of the three
assigned yet has nothing to conflict on, by construction. On edit, the entry
being edited is excluded from its own conflict check. Three distinct messages
for the three kinds of conflict:

> Schedule conflict detected. Faculty is already assigned during this time.
>
> Schedule conflict detected. This division already has a class during this time.
>
> Schedule conflict detected. This classroom is already occupied during this time.

### API

| Method  | Endpoint                    | Auth                          | Notes |
|---------|------------------------------|--------------------------------|-------|
| `GET`   | `/api/timetable`            | Any signed-in role, scoped     | `search`, `academicSessionId`, `departmentId`, `courseId`, `yearOfStudy`, `semester`, `divisionId`, `teacherId`, `day`, `status`, `page`, `pageSize`. |
| `GET`   | `/api/timetable/:id`        | Any signed-in role, scoped     | 404s (not 403) for a Teacher/Student requesting an entry that isn't theirs. |
| `POST`  | `/api/timetable`            | ✅ ADMIN                       | Validates every reference and runs conflict detection. |
| `PUT`   | `/api/timetable/:id`        | ✅ ADMIN                       | Same validation; excludes itself from conflict detection. |
| `PATCH` | `/api/timetable/:id/status` | ✅ ADMIN                       | Reactivating re-runs conflict detection. |

**One endpoint, scoped by caller role**, rather than separate admin/teacher/
student endpoints:

- **ADMIN** — every query filter above is honoured.
- **TEACHER** — forced to their own `Teacher.id` (resolved from
  `Teacher.userId === req.user.id`); any other scoping filter is ignored.
  No linked `Teacher` row (e.g. Module 1's demo teacher account) → empty list.
- **STUDENT** — forced to their resolvable academic grouping. Module 3's only
  course (`FYBTECH`) is explicitly *"Common to All Branches"* per the official
  course-structure document, so a first-year student's Module 2 `year`
  (`FIRST`) alone is enough to match it — regardless of their Module 2
  `department` enum, which has no relation to Module 3's tables (see Module 3
  → "Why a separate set of tables"). Since Module 3 has seeded zero
  divisions, only division-agnostic entries (`divisionId IS NULL`) are shown.
  A student outside `FIRST` year, or with no linked `Student` row, gets an
  empty list.

The list response includes `matched: boolean` for TEACHER/STUDENT callers —
`false` specifically means "couldn't resolve who you are academically",
distinct from "resolved you, but you have zero scheduled classes". The
Student page uses this distinction (spec §25); the Teacher page collapses
both into the same "not assigned yet" message (spec §24), since the spec
doesn't ask Teacher to distinguish them.

### Admin UI

`/admin/timetable` — filters (Academic Year, Department, Course, Year,
Semester, Division, Faculty, Day, Status) plus search, a Grid/List view
toggle, and a Create/Edit drawer with the full dependent-dropdown chain
(Department → Course → Semester, filtered to real subjects for that course;
Division and Faculty from real Module 3 records, defaulting to "Not
assigned"). The weekly grid is Monday–Saturday on desktop/tablet (matching
the spec's own grid header) and a day-selector-plus-vertical-list on mobile —
never a squeezed 6-column grid on a phone.

### Teacher / Student UI

`/teacher/timetable` and `/student/timetable` share one `MyTimetableView`
component: a "Next Class" card, a "Today" section, and the same weekly grid
the admin page uses — all driven by the single scoped `GET /api/timetable`
call. Both roles also gained a real sidebar (`PortalLayout`) with Dashboard +
My Timetable, replacing Module 1's single static placeholder page (whose
Dashboard tab remains a placeholder — Modules 7/8 build the rest).

### Official data policy

No official RCPIT-published timetable was found for FYBTECH/DASH at
<https://www.rcpit.ac.in/applied-sciences-and-humanities-syllabus> or the
department page — the syllabus document covers curriculum structure (subject
codes, credits, L-T-P scheme), not day/time/room scheduling. **No timetable
data is seeded.** Every schedule entry in a running instance of this app was
entered by an admin through `/admin/timetable`, using the real departments,
courses, subjects and faculty Module 3 already imported.

### A bug Module 4 found in Module 3

Building the Faculty dropdown for the schedule form surfaced a pre-existing
bug: `FacultyAssignmentForm.tsx` (Module 3) requested `pageSize: 200` from
`GET /api/faculty`, whose schema caps `pageSize` at 50 — so that dropdown was
silently returning a 400 and rendering empty the entire time. Fixed alongside
Module 4's own two call sites that had copied the same mistake.

---

## Admin Panel — Complete Administrative Control Center

Built after Module 4, as a deliberate pause on the module-by-module plan: a
single, professional control center tying Modules 1–4 together, rather than a
fifth vertical slice. Every screen reads and writes the real PostgreSQL
database through real Express/Prisma endpoints — nothing here is a mockup,
and nothing was rebuilt from what Modules 1–4 already delivered.

### What was added

**Sidebar restructure** — `AdminSidebar.tsx` now groups every admin route
under Dashboard / Academic (Departments, Courses, Academic Years, Subjects,
Faculty Assignments, Divisions) / People (Students, Faculty, Users & Roles) /
Scheduling (Timetable) / Attendance (Sessions, Records) / System (Activity
Logs, Settings) / Profile — replacing the old flat list and the placeholder
"Coming soon" section.

**Top bar** — `AdminLayout.tsx` gained a breadcrumb row (`Breadcrumb.tsx`,
derived from the current route, not hand-maintained per page) and a real
profile dropdown (`AdminProfileMenu.tsx`: Profile / Settings / Logout) in
place of the old bare sign-out button. No fake notification bell was added.

**Dashboard (`/admin`)** — Rewritten from Module 1's placeholder. Eight KPI
cards are backed by fourteen parallel `COUNT()`/`findFirst()` Prisma queries
in a new `dashboard` module (`GET /api/dashboard/stats`) — total/active
students, total/active faculty, departments, subjects, courses, the active
academic year, timetable entries, attendance sessions, today's attendance
records, total/active users. A missing active academic year renders "Not
available", never a fabricated label. Quick Actions link to the real pages
that do that work. Recent Activity reads real audit-log rows
(`GET /api/dashboard/recent-activity`) or renders "No recent activity
available." when there are none.

**Users & Roles (`/admin/users`, new `users` module)** — Every `User` row
(Admin/Teacher/Student) in one searchable, filterable, paginated list. A
detail drawer shows role, status, creation date, and whether the account is
linked to a Student or Faculty record. Two admin actions, both backend-
enforced, not just hidden client-side: **Reset Password** (reuses the exact
one-time-temporary-password mechanism already used for Student/Faculty
account creation — `generateTemporaryPassword()` + `hashPassword()`, shown
exactly once via `TemporaryPasswordDialog`) and **Activate/Deactivate**.
Deactivation is blocked by the server with a clear error when the target is
the signed-in admin's own account, or the last remaining active `ADMIN`
account (`prisma.user.count({ role: 'ADMIN', isActive: true })` guard in
`users.service.ts`) — both were exercised live (see Testing performed below).
Deactivating a user cascades, inside a `$transaction`, to the linked
`Student.enrollmentStatus` / `Teacher.status`, mirroring the existing
reverse-direction cascade Module 2/3 already had.

**Academic Years (`/admin/academic-years`)** — A full CRUD list for
`AcademicSession` that Module 3 only exposed through a raw dropdown. A
dedicated "Set Active" action and `PATCH /academic-years/:id/activate`
endpoint enforce **exactly one active academic year at a time**: any
transition to `ACTIVE` (via this endpoint, the status toggle, or a full
edit) runs inside a `$transaction` that first sets every other academic year
to `INACTIVE`.

**Activity Logs (`/admin/activity`, new `audit-logs` module)** — A new,
deliberately small `AuditLog` model (id, userId, userName, action,
entityType?, entityId?, description, createdAt). `recordAuditLog(...)` is
called from the controller layer — never the service layer — immediately
after every successful create/update/status-change across every existing
module (Students, Faculty, Departments, Courses, Subjects, Divisions,
Faculty Assignments, Timetable, Academic Years) plus the new Users & Roles
and Profile actions, and is wrapped in an internal try/catch so a logging
failure can never break the real mutation it's describing. The page lists
real entries with search + action filter; an empty system renders "No
activity has been recorded yet.", not a fabricated feed.

**Attendance Sessions & Records (`/admin/attendance/sessions`,
`/admin/attendance/records`, new `attendance` module)** — Infrastructure
only, exactly as scoped: the `AttendanceSession`/`AttendanceRecord` Prisma
models and read-only list endpoints exist and are wired into real pages with
real filters, but **no QR workflow, scanner, or "mark attendance" action was
built**. Both pages currently render "No attendance sessions/records
available." against a genuinely empty table — nothing is seeded or faked.

**Admin Profile & Settings (`/admin/profile`, `/admin/settings`)** — Profile
lets the signed-in admin edit their name and change their password
(`PATCH /auth/profile`, `POST /auth/change-password`, both newly added to the
existing `auth` module — email stays read-only by design, matching Module
2/3's own forms). Settings is deliberately minimal: it surfaces the same
active-academic-year control as the Academic Years page (so it's one place
an admin can check/change it) plus links to Profile/Security. No fake
integrations, feature toggles, or notification settings were added — the
page says so explicitly.

**Subject Detail (`/admin/subjects/:id`)** — Subjects rows are now clickable.
The detail page shows the subject's own record plus three real, independently-
loaded sections: assigned faculty (`GET /api/faculty-assignments?subjectId=`),
timetable entries (`GET /api/timetable?subjectId=`), and attendance sessions
(`GET /api/attendance/sessions?subjectId=`) — each renders its own "none yet"
state rather than hiding when empty. `subjectId` was a new optional filter
added to both the timetable and faculty-assignments list endpoints for this.

**Faculty Profile timetable section** — The "Timetable & Attendance" block
on `/admin/faculty/:id`, which was a static Module-3-era placeholder, now
calls `GET /api/timetable?teacherId=` and renders the same `WeeklyGrid`
component the Timetable and Teacher/Student portal pages already use.

### Official data policy (unchanged, extended)

Every list above reads real rows only. Where RCPIT hasn't published a piece
of data (a subject's teaching scheme, a faculty member's mobile number, a
timetable slot), the UI says "Not published" / "Not assigned" / "Not
available" — nothing is invented to fill a gap, including in the new
Dashboard KPIs, Activity Log descriptions, and Attendance pages.

### Security

- `PATCH /users/:id/status`, `POST /users/:id/reset-password`,
  `GET /audit-logs`, `GET /attendance/*`, `GET/PATCH /dashboard/*` are all
  `authenticateToken + authorizeRole('ADMIN')`-gated server-side — the
  sidebar hiding these routes from non-admins is a convenience, not the
  enforcement boundary.
- The self-lockout and last-admin guards live in `users.service.ts`, not the
  client — a direct API call is blocked exactly the same way the UI button
  is.
- No `passwordHash` is ever included in any DTO returned by the new `users`
  module.

### Testing performed

Beyond `npm run typecheck` / `npm run build` passing clean on both `server/`
and `client/`, a full Playwright pass against the live dev servers covered:
every new/changed admin route loads without a console error or failed
request; the Users & Roles self-lockout guard (blocked, correct message);
Reset Password end-to-end (temporary password dialog, correct title);
Deactivate → Reactivate on a real account (state restored afterward); the
Academic Years "Set Active" single-active-year enforcement (toggled and
restored); Activity Logs reflecting the real actions just taken; the Subject
Detail and Faculty Profile timetable sections rendering real, filtered data.
All test-generated `AuditLog` rows created while exercising these flows were
deleted afterward — the delivered `audit_logs` table starts empty, exactly
like `attendance_sessions`/`attendance_records`.

---

## Next: Module 5 — Dynamic QR Attendance

Development stops here until Module 5 is explicitly requested. See `TODO.md`
for the full ten-module tracker.
