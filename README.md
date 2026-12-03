# SmartAttend Pro

**Intelligent QR-Based Attendance Management System**

Shirpur Education Society's
**R. C. Patel Institute of Technology, Shirpur** — An Autonomous Institute
Department of Information Technology · Semester III Project

---

## Status

> ### ✅ All ten modules are complete, plus a full Admin Panel.
>
> Module 10 (Admin Dashboard & System Overview) is the newest — see its section
> below. Where the data can't support a figure (most notably attendance
> percentages, which need student↔division links), the app says "Not
> available" instead of estimating — see each module's "Known limitations".
>
> The biggest remaining data gap is institutional, not code: students are not
> yet linked to Module 3 divisions, so class rosters (and therefore
> percentages) can't be established under the default `strict` policy.

The project is planned as ten modules:

| #  | Module                            | Status         |
|----|-----------------------------------|----------------|
| 01 | Authentication & Role Management  | **Complete**   |
| 02 | Student Management                | **Complete**   |
| 03 | Faculty & Academic Management     | **Complete**   |
| 04 | Timetable & Class Scheduling      | **Complete**   |
| —  | **Admin Panel** (cross-cutting)   | **Complete**   |
| 05 | Dynamic QR Attendance             | **Complete**   |
| 06 | Live Attendance Monitoring        | **Complete**   |
| 07 | Student Attendance Dashboard      | **Complete**   |
| 08 | Teacher Dashboard & Reports       | **Complete**   |
| 09 | Notifications & Alerts            | **Complete**   |
| 10 | Admin Dashboard & System Overview | **Complete**   |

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
(`VITE_API_URL`, the deployed backend's URL). `.env` files are gitignored; only the `.env.example`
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
npm test               # API integration tests (separate *_test database)
npm --prefix server start  # run the compiled API (after npm run build)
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

- **Sign-in accepts an email or an optional username** (field "Email /
  Username"). `User.username` (nullable, unique, stored lowercase — migration
  `20261009184500_user_username_sign_in`) is set per account directly in the
  database; there is no admin UI for it yet. Usernames are case-insensitive,
  passwords are not. PRN sign-in is still not implemented.
- **Passwords set directly in the database skip the 8-character rule**, which
  is enforced only on registration and password change. Local demo accounts
  set that way are weak by design and must not be used in production.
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

### Registration approval (Admin → Requests)

Anyone can register from `/register`, but every self-registered account —
student or teacher — starts **PENDING** (`User.approvalStatus`) and cannot sign
in. Students submit their PRN, roll number, mobile and class with the form, so
the admin sees everything needed to judge whether the request is genuine.

- **Admin → Requests** (`/admin/requests`) lists pending requests, with a
  sidebar badge for the count and a warning when a mobile number is already
  used by another student.
- **Approve** activates the login and the Student record and sends the user an
  in-app notification.
- **Reject** deletes the account (and its Student record), so the email and PRN
  are free for the real person. An optional reason goes into Activity Logs.
- Pending students are hidden from the Students page and from attendance rosters.
- API: `GET /api/registrations`, `GET /api/registrations/count`,
  `POST /api/registrations/:id/approve`, `POST /api/registrations/:id/reject` (admin only).

### Student email

Any valid email address is accepted for a student — the institutional
`@rcpit.ac.in` address or a personal one such as `@gmail.com`. An admin can
change it from the Edit Student form. Because email is a sign-in identifier
for `/api/auth/login`, it must stay unique; a duplicate is rejected with a
field error. Students can also keep signing in with their username.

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

## Module 5 — Dynamic QR Attendance

A teacher starts a timed attendance session for one of their own timetable
entries and shows a QR code that changes every few seconds; students scan it
with their phone camera and the server marks them present — once, and only if
the code, the session and the student all check out. Everything is written to
the existing `attendance_sessions` / `attendance_records` tables that the
Admin Panel's Attendance pages read, so those pages now show real data.

No attendance data is seeded or faked. Modules 6–10 (live monitoring tables,
percentages, reports, notifications, analytics) are **not** part of this
module; the Teacher and Student dashboards are still placeholders.

### Pages

| Route | Who | What |
|-------|-----|------|
| `/teacher/attendance` | TEACHER | The teacher's own active timetable entries — today's classes first, each with subject, code, course, year, semester, division, day, time, classroom (only if set) and academic year. **START ATTENDANCE** on today's classes; "Open Active Session" when one is already running; a plain explanation when a class can't be started. |
| `/teacher/attendance/session/:id` | TEACHER (owner) | Session details + time remaining + present count on the left, a large QR (with a full-screen button for a projector) on the right, recent submissions below. Close Session with confirmation. Stacks vertically on a phone. |
| `/student/attendance` | STUDENT | Start Scanner → camera preview with scan frame → automatic detection → server verification → "Attendance Marked Successfully" with the student's name, PRN, subject, date, server time and PRESENT. Clear messages and Try Again / Scan Again for every failure. |
| `/admin/attendance/sessions` | ADMIN | Extended: search, date, subject, teacher and status (Active/Expired/Closed) filters, pagination, and a details drawer listing the session's actual records. An admin can close an active session from there. |
| `/admin/attendance/records` | ADMIN | Extended: search (student name/PRN, subject), subject, teacher, date and status filters, plus a time column. |

### Database changes

One additive migration, `20261009173051_dynamic_qr_attendance` — no table was
dropped or recreated and no existing row is touched:

- `AttendanceSessionStatus` gains `EXPIRED` (`OPEN` stays the "accepting scans" state; `CLOSED` = ended by a person).
- `attendance_sessions` gains `timetableId` (FK → `timetable_entries`, `RESTRICT`), `startedAt`, `expiresAt`, `closedAt`, and the QR rotation state `qrNonce`, `qrIssuedAt`, `qrExpiresAt`. All nullable or defaulted.
- `attendance_records` is unchanged: its existing `@@unique([sessionId, studentId])` is the database-level duplicate guard; Module 5 writes `status = PRESENT`, `method = "QR"`, and `markedAt` from the database clock.
- Prisma also renamed two Module 3 unique-index *names* (identifier-length drift, no constraint change).

Subject, teacher, division and class times are snapshotted onto the session
from the timetable entry when it starts, so a later timetable edit never
rewrites attendance history.

### API

All under `/api/attendance`, all behind `authenticateToken` plus an explicit
per-route role check. Request bodies never carry a user, teacher or student
id — identity always comes from the auth cookie.

| Method | Path | Role | Purpose |
|--------|------|------|---------|
| `GET`  | `/eligible-timetables` | TEACHER | The caller's own active timetable entries, with `isToday`, `blockers[]` and any `activeSession`. `teacherLinked: false` when the account has no faculty profile. |
| `POST` | `/sessions` `{ timetableId }` | TEACHER | Start a session (201), or return the caller's already-open session for that class (200, `resumed: true`). |
| `GET`  | `/sessions/:id` | TEACHER (owner) / ADMIN | Session state, present count (counted from records), 10 most recent submissions, `serverNow`. |
| `GET`  | `/sessions/:id/qr` | TEACHER (owner) | The QR token to display now, rotating it first if it has expired. `Cache-Control: no-store`. |
| `POST` | `/sessions/:id/close` | TEACHER (owner) / ADMIN | Close an open session; idempotent if it already ended. |
| `POST` | `/scan` `{ token }` | STUDENT | Mark the caller present. |
| `GET`  | `/sessions`, `/records` | ADMIN | Existing admin lists — now with `EXPIRED`, `startedAt`/`expiresAt`/`closedAt`/`classroom`, and a `sessionId` filter on records. |

A teacher asking for another teacher's session (or timetable entry) gets a
404, the same "don't confirm it exists" convention the timetable API uses.

### QR rotation

A QR payload is `SAP1.<sessionId>.<mac>` where
`mac = HMAC-SHA256(qrKey, "<sessionId>.<qrNonce>")`:

- `qrNonce` is 32 bytes from Node's CSPRNG, stored on the session row. The
  token itself is **never stored** — `qrKey` is derived from `JWT_SECRET` and
  lives only in server memory, so a database dump can't produce a valid QR.
- Rotating = replacing `qrNonce`. Every earlier QR stops verifying at that
  instant; there is no list of old tokens to clean up.
- `GET /sessions/:id/qr` rotates only when the current code has under one
  second left, via a compare-and-swap on the old nonce — two open tabs get the
  same new code instead of invalidating each other's.
- The teacher screen asks for the next code exactly when the server says the
  current one expires (`qrExpiresAt`), one request at a time; failures retry
  every 2 s and show "Reconnecting…". The browser never decides validity.
- The payload contains no student, teacher or subject data.

Interval: `ATTENDANCE_QR_ROTATION_SECONDS` (default **15**).

### Session lifecycle and expiry

- Duration: `ATTENDANCE_SESSION_MINUTES` (default **10**). `expiresAt` is set
  from the server clock at start; the page's countdown is drawn against the
  server time it was sent, not the browser's clock.
- Past `expiresAt`, a session is flipped to `EXPIRED` (and its nonce dropped)
  the next time anything reads it — no background job, and a scan is rejected
  on the deadline itself regardless of the stored status.
- A teacher can have one `OPEN` session at a time. Starting is serialised per
  teacher with a PostgreSQL advisory lock, so double clicks or two tabs can't
  create two sessions; starting the same class again returns the open one.
- Refreshing the session page only *reads* it; the class list shows "Open
  Active Session" for a running one.
- Attendance can only be started on the class's scheduled weekday, decided in
  `ATTENDANCE_TIME_ZONE` (default `Asia/Kolkata`). There is no time-of-day
  window — a teacher may start a little early or late.
- Closing sets `CLOSED`, `closedAt`, drops the nonce, and is recorded in the
  audit log.

### Attendance validation (`POST /scan`)

In order — any failure returns a stable `error.code` the scanner turns into a
clear message:

1. Signed in, role `STUDENT` (route guard).
2. Token is well-formed → else `INVALID_QR`.
3. The caller has a `Student` record → else `ACADEMIC_MAPPING_INCOMPLETE`
   ("Your academic information is incomplete. Please contact the administrator.").
4. The session exists → else `INVALID_QR`.
5. Inside a transaction holding a `FOR SHARE` lock on the session row (so a
   close or rotation can't interleave): not `CLOSED` → `SESSION_CLOSED`; not
   expired → `SESSION_EXPIRED`; MAC matches the *current* nonce and the code
   hasn't expired → else `QR_EXPIRED`.
6. The session's timetable entry is still active → else `CLASS_UNAVAILABLE`.
7. Student eligibility (below) → `NOT_ELIGIBLE` / `ACADEMIC_MAPPING_INCOMPLETE`.
8. Not already marked → else `ALREADY_MARKED` ("Attendance has already been
   marked for this session."). The insert itself is `ON CONFLICT DO NOTHING`
   against the unique `(sessionId, studentId)` constraint, so simultaneous
   scans produce exactly one record.

Success is returned only after the row is committed. The audit log records
the student, PRN and subject — never the token.

### Student eligibility — and what needs admin configuration

Eligibility uses **exactly Module 4's rule** for which classes a student's own
timetable shows (`attendance.eligibility.ts`), because nothing links a
student to a Module 3 division yet:

- A FIRST-year student (Module 2 `year`) is eligible for an active FIRST-year,
  **division-agnostic** class — FYBTECH is "Common to All Branches".
- A class with a division set, or a non-FIRST-year class, cannot be matched
  to any student without inventing a mapping. The teacher sees this as a
  blocker and cannot start it; nothing is silently allowed.

To take real attendance on the current data an administrator must:

1. **Link a teacher.** The 22 official DASH faculty accounts are inactive by
   design and the demo `teacher@rcpit.ac.in` account has no faculty profile.
   Activate a faculty member and reset their password in **Users & Roles**.
2. **Schedule that teacher.** The one existing timetable entry has no teacher.
   Assign one in **Timetable** (FIRST year, no division) on the day you'll test.
3. **Use a real student account.** The demo `student@rcpit.ac.in` account has
   no student record and will see the "academic information is incomplete"
   message. Any of the 899 seeded students works.

### Camera requirements

The scanner uses `getUserMedia` and decodes frames with the browser's native
`BarcodeDetector` when available and **jsQR** otherwise (loaded only when Start
Scanner is pressed). *Changed in Module 9:* it originally used `@zxing/browser`,
whose detector failed on some perfectly clear codes — see Module 9 → "Also
fixed". Browsers only allow camera access in a **secure
context**: `https://…` in deployment, or `http://localhost` in development.
To scan from a phone, the site must be served over HTTPS — a phone opening
`http://<laptop-ip>:5173` won't be given the camera, and the page says so.
The camera is stopped as soon as a code is read, when Stop Scanner is
pressed, and when the page is left. Permission denied, no camera, and camera
in use each get their own message.

### Testing attendance locally

1. Do the three admin steps above (activate a faculty member, give them a
   FIRST-year, division-free class on today's weekday).
2. Sign in as that teacher in one browser → **Take Attendance** → **START ATTENDANCE**.
3. Sign in as a student on a phone or a second browser profile on
   `localhost` → **Scan Attendance** → **Start Scanner** → point it at the QR.
4. Watch the present count update on the teacher's screen, close the
   session, and check **Admin → Attendance → Sessions / Records**.

### Testing performed

- **`npm --prefix server test` — 25/25 passing.** Node's built-in test runner
  (via `tsx`) drives the real Express app over HTTP against a throwaway
  `<db>_test` database that is migrated and wiped each run (the suite refuses
  to run against a database whose name doesn't end in `_test`). Covers: own
  classes only, unlinked teacher, another teacher's class (start/view/QR/close
  all 404), wrong weekday, division-specific blocker, students/admins can't
  start, refresh resumes instead of duplicating, 5 concurrent starts → 1
  session, valid scan, extra `studentId` in the body ignored, duplicate scan,
  6 concurrent duplicate scans → 1 record, database-level unique constraint,
  QR changes on rotation, rotated token rejected, expired token rejected,
  invalid/forged tokens, missing student record, wrong year, teacher/admin/
  anonymous can't scan, close invalidates QR and rejects scans, session expiry,
  admin close, admin present counts equal real record counts, admin filters,
  admin endpoints closed to other roles.
- **Browser end-to-end — 31/32 checks.** Headless Chromium against the real
  dev servers and a separate, seeded copy of the database (deleted
  afterwards). The student's camera was Chrome's fake capture device playing a
  video of the QR **decoded from the teacher's rendered canvas**, so the real
  `getUserMedia` → `@zxing` → `/scan` path ran. Covered: class list, start,
  QR rendering, camera scan → success screen, camera released after the scan,
  live present count, QR rotation, old code rejected, duplicate scan in the
  UI, refresh resumes the same session, no horizontal scroll at 390 px,
  close, scan after close rejected, camera-permission denial message, admin
  sessions/drawer/records showing the real rows, admin filter empty state,
  and every Module 1–4 admin/teacher/student page still loading. The one
  "failed" check counted browser network-log lines — the existing 401 from
  `/auth/me` on the login page and the deliberate 410s — not JavaScript
  errors.
- It surfaced one real bug, fixed: the `qrcode` library pins an inline pixel
  width on the canvas, which pushed the page wider than a phone screen.
- **Not verified:** scanning with a physical phone camera pointed at a
  physical screen (needs HTTPS or the same machine). The decode path is
  identical; only the image source differs.
- `npm run typecheck`, `npm run lint`, and `npm run build` pass on both apps.
  The client bundle grew from 655 kB to 717 kB (the QR decoder is a separate
  chunk loaded only by the scanner). Vite's existing ">500 kB chunk" warning
  predates this module.

### Known limitations

- Students aren't linked to Module 3 divisions, so division-specific classes
  can't take attendance yet (see eligibility above).
- Late arrivals can't be marked: only `PRESENT` is written. Absent rows,
  manual correction and percentages belong to Modules 6–7.
- The demo teacher/student accounts can't run the flow without the admin
  steps above.
- The existing login rate limiter allows 20 attempts per 10 minutes **per IP**.
  A whole class signing in at once from behind one campus NAT could hit it;
  that limiter predates this module and was left unchanged. Scans themselves
  aren't rate-limited — a 256-bit MAC can't be guessed.

---

## Module 6 — Live Attendance Monitoring

Live, auto-refreshing views of attendance as it happens, built on Module 5's
tables and session lifecycle — no new attendance tables, no second way to
close a session, and nothing simulated: every number on these screens is
counted from real rows on every refresh.

### Pages

| Route | Who | What |
|-------|-----|------|
| `/teacher/attendance/session/:id` | TEACHER (owner) | Module 5's session screen, extended: a LIVE / RECONNECTING / CONNECTION ERROR badge, an attendance summary (present, eligible, not yet marked, percentage — see below), a searchable, sortable, paginated attendance table (cards on a phone), recent activity, and a "students who have not marked attendance" panel. Closed/expired sessions show their final status and count and stop polling. |
| `/admin/attendance/live` | ADMIN | Institution-wide: active sessions, closed today, expired today, attendance records today, subjects and teachers with active sessions, plus the active-session table (subject, teacher, division, classroom, start, time left, present, last attendance, details). |
| `/admin/attendance/sessions/:id` | ADMIN | New details page (replaces Module 5's drawer): session and academic context ("Not assigned"/"Not available" where a field is genuinely empty), summary, the full records table, recent activity, Close Session (Module 5's endpoint). Live while open. |
| `/admin/attendance/sessions` | ADMIN | Extended: sort (newest, oldest, most present, subject), a "Last attendance" column, and View Details links. Existing search/date/subject/teacher/status filters unchanged. |

The student side needed no change: Module 5's scanner already shows the
server's actual result (subject, server time, status, or the exact failure
reason), and students have no access to any monitoring endpoint.

### Eligible students, "not yet marked" and percentages

These need the class's real roster, and **no session has one yet**. Every
class that can take attendance today is a division-agnostic FYBTECH class,
which any of the ~900 first-year students may scan into, while a real
lecture is one division of one branch — and students aren't linked to
Module 3 divisions. Dividing by "every first-year student" would produce a
meaningless figure, so the server reports
`eligibility: { known: false, reason }` and the UI shows the present count
(exact) with "Not available" for the total, not-yet-marked and percentage,
plus:

> Students who have not marked attendance cannot be determined because
> academic eligibility data is incomplete.

Nobody is ever labelled ABSENT. `eligiblePopulation()` in
`attendance.eligibility.ts` is the single place to return a real count once
students are linked to divisions; the UI already renders the known case.

### Live updates

There is no WebSocket/SSE infrastructure in the project, so live views poll
— no Redis or broker was added. One hook, `useLivePoll`, drives every live view:

- Teacher monitor: every **4 s**; admin live overview and session details: every **5 s**.
- One request at a time (the next is scheduled after the previous settles),
  8 s timeout, aborted on unmount.
- Paused while the tab is hidden (QR rotation too), immediate refresh on return.
- Failures back off (×2, max 15 s) and keep retrying; the badge shows
  RECONNECTING, then CONNECTION ERROR after 3 failures, with "Unable to
  refresh attendance data. Retrying..." — never LIVE after a failed update.
  The last good figures stay on screen and nothing is invented.
- 401 → "sign-in expired"; 403/404 → "You do not have permission to view this
  session." Both stop the loop.
- Polling stops when the session is closed or expired (as reported by the
  server); the countdown is drawn against server time, so refreshes never
  reset it.
- The poll fetches only the small session summary (counts + 10 newest
  marks). The attendance table refetches **only** when the summary's present
  count or newest-mark time changes, not on every poll.

### API

| Method | Path | Role | Purpose |
|--------|------|------|---------|
| `GET` | `/attendance/sessions/:id` | TEACHER (owner) / ADMIN | Extended (Module 5 endpoint): adds `lastMarkedAt`, `eligibility`, and `status` on recent records. |
| `GET` | `/attendance/sessions/:id/records` | TEACHER (owner) / ADMIN | **New.** One session's records: `search` (name/PRN), `sortBy` (`markedAt`/`name`), `sortDir`, `page`, `pageSize` (≤100). Returns only name, PRN, time, status, method. Read-only — no write verbs exist on it. |
| `GET` | `/attendance/live` | ADMIN | **New.** Overview counts + active sessions (≤200 listed; the count is exact). |
| `GET` | `/attendance/sessions` | ADMIN | Extended: `sort` (`newest`, `oldest`, `most-present`, `subject`) and `lastMarkedAt` per row. |

Another teacher gets 404 for someone else's session (same convention as
Module 5); students get 403 on every monitoring endpoint. No response
selects `qrNonce` or contains a QR token — the admin overview uses an
explicit `select`, and the browser test scanned every admin attendance
response for the live token and nonce.

### Queries and database

- "Last attendance" for a page of sessions is one `groupBy … _max(markedAt)`,
  not a query per row; subjects/teachers with active sessions are `groupBy`
  counts. No N+1.
- "Today" is the institute's calendar day in `ATTENDANCE_TIME_ZONE` (00:00 IST
  is 18:30 UTC the day before), via `instituteDayBounds()`.
- One additive migration, `20261009180348_attendance_records_marked_at_index`:
  an index on `attendance_records.markedAt`, used by "records today" and the
  newest-first admin records list. Per-session queries use the existing
  `sessionId` index.
- Concurrent scans are still Module 5's job (unique constraint +
  `ON CONFLICT DO NOTHING`); monitoring only reads.

### Testing performed

- **`npm --prefix server test` — 32/32 passing** (25 from Module 5 + 7 new):
  institute-day bounds in IST, live payload counts and `lastMarkedAt`,
  eligibility reported as unknown, no QR nonce in responses, session records
  search/sort/pagination and minimal fields, other-teacher 404 / student 403 /
  anonymous 401 / admin allowed, monitoring endpoints read-only, live
  overview counts equal direct database counts (including a past-deadline
  session counted as expired, not active), admin sort and `lastMarkedAt`.
- **Browser end-to-end — 43/43 checks**, headless Chromium against the real
  dev servers and a separate seeded database copy (dropped afterwards). A
  real camera-path scan (fake webcam playing the QR decoded from the
  teacher's screen) appeared in the teacher's table and recent activity with
  no reload; a second scan via the API; table search and sort; network
  failure → RECONNECTING/CONNECTION ERROR with the retry banner and an
  unchanged count, then back to LIVE; zero requests while the tab is hidden
  and an immediate refresh on return; another teacher sees "You do not have
  permission to view this session." (and 404 from the API); a student gets
  403 from all four monitoring/admin endpoints; admin live counts equal the
  database; admin details show the real records and "Not assigned"; no token
  or nonce in any admin response; close → final status, records preserved,
  zero further polls; a session expired in the database is shown as expired
  without a reload; admin "No active attendance sessions."; zero polls after
  navigating away; no horizontal scroll at 390 px (teacher monitor uses cards);
  Module 1–5 pages still load; no uncaught page errors.
- `npm run typecheck`, `npm run lint`, `npm run build` pass on both apps.

### Known limitations

- Eligible totals, not-yet-marked lists and percentages are "Not available"
  for every current session (see above) until students are linked to
  divisions — a data/schema task for an administrator or a later module.
- The attendance table has no status filter: Module 5 only records PRESENT,
  so a filter would have nothing to filter.
- Polling, not push: a new mark appears within ~4 s, not instantly.
- The admin live table lists at most 200 active sessions (the count above it
  is always exact).
- The Admin Panel dashboard's own "today's attendance records" KPI (Module
  10's area) still counts by UTC day rather than the institute's day; the
  Module 6 live page uses the institute's day.

---

## Module 7 — Student Attendance Dashboard

The student's Dashboard tab is now a real, personal attendance dashboard,
plus a new **Attendance History** page with a list and a calendar. Everything
is computed on the server from that student's own records; there is no mock
data, and anything that can't be established is shown as **Not available**,
never as a zero or an estimate.

### Pages

| Route | What |
|-------|------|
| `/student` (Dashboard) | Greeting with the student's real name; PRN, roll number, department, course and year, division (Module 2 record) and the active academic year; low-attendance warnings (only from real percentages); overall attendance with a status band; classes attended / held / absences / subjects tracked; subject-wise cards with progress bars; recent attendance (8, link to full history); upcoming classes (from the existing role-scoped timetable API — no new scheduling logic); a weekly trend once two or more weeks have data. |
| `/student/attendance/history` | **List:** search (subject/teacher), date range, subject and status filters, newest first, 15 per page; a table on wide screens, cards on a phone. **Calendar:** month view; tap a day to see its records. Days with no record are never shown as absences. |
| `/student/attendance` | Unchanged — Module 5's scanner already shows the server's actual result. |

There is no semester on a student's record, so semester isn't shown.

### Calculation rules

- **Completed classes only.** Totals use sessions that are `CLOSED` or
  `EXPIRED`. An `OPEN` session is "in progress": it is listed, never counted
  as an absence, and counts once it ends.
- **Attended** = a `PRESENT` or `LATE` record. **`EXCUSED`** removes that
  class from the denominator. `ABSENT`, or any unrecognised status, is not
  attended. (Module 5 only ever writes `PRESENT`; the other statuses exist in
  the schema.)
- **Percentage** = attended ÷ (classes held for the student − excused), to 2
  decimals. The numerator is restricted to classes inside the denominator.
- Counting is per session id, and the database's unique
  `(sessionId, studentId)` constraint already forbids duplicates.
- **Who was expected at a class (the denominator)** is decided by
  `ATTENDANCE_ROSTER_POLICY` — the same setting Module 6's class total uses,
  in one function each (`eligiblePopulation`, `expectedSessionsFilter` in
  `attendance.eligibility.ts`):
  - **`strict` (default).** Students are not linked to Module 3 divisions, and
    every class that can take attendance today is a no-division FYBTECH class
    any first-year student may scan into. That is not a class roster, so
    classes held, absences, percentages, status bands, warnings and
    "missed" calendar days are **Not available**. Classes attended (and the
    weekly count of them) are exact.
  - **`year-wide`.** The institution declares that a class scheduled with no
    division is for the whole year group: every completed, no-division class
    of the student's year counts as held for them. Percentages, bands,
    warnings and missed days then appear. This is a **policy choice**, not a
    fact the data proves — enable it only if that matches how classes run.
  - Students outside the matchable year (anything but first year today) never
    get a guessed denominator under either policy.

### Thresholds

Configurable in `server/.env`; the dashboard reads them from the API so every
page agrees. Defaults are **suggested dashboard bands, not verified RCPIT
regulations**, and the UI says so:

| Setting | Default | Meaning |
|---------|---------|---------|
| `ATTENDANCE_GOOD_THRESHOLD` | 75 | ≥ this → "Good Standing" |
| `ATTENDANCE_WARNING_THRESHOLD` | 65 | ≥ this (and below good) → "Needs Attention"; below → "Low Attendance" |
| `ATTENDANCE_MIN_SESSIONS_FOR_STATUS` | 3 | Fewer completed classes → no band and no warning ("Not enough data") |
| `ATTENDANCE_ROSTER_POLICY` | `strict` | See above |

### API

All `STUDENT`-only, all resolve "me" from the auth cookie — there is no id in
the path or query to change, and any extra `studentId` parameter is ignored.

| Method | Path | Returns |
|--------|------|---------|
| `GET` | `/api/attendance/me/summary` | Profile facts, policy/thresholds, overall and per-subject tallies, in-progress count, weekly trend, 8 most recent records. |
| `GET` | `/api/attendance/me/history` | Paginated own records: `from`, `to` (YYYY-MM-DD), `subjectId`, `status`, `search`, `page`, `pageSize` (≤50). |
| `GET` | `/api/attendance/me/calendar?month=YYYY-MM` | Days with records, plus missed classes only under `year-wide`. |

A signed-in student with no student record (e.g. the demo
`student@rcpit.ac.in`) gets `422 ACADEMIC_MAPPING_INCOMPLETE` and the page says
"Your academic information is incomplete. Please contact the administrator."
Teachers and admins get 403. Upcoming classes reuse `GET /api/timetable`.

Queries touch only the student's own records (indexed by `studentId`) plus,
under `year-wide`, the expected sessions — never other students' rows. Per-
subject and weekly tallies are computed from those two result sets in one
pass; no N+1. **No database changes** were needed for Module 7.

### Corrections

Students can't edit records and no correction workflow exists. Every record
shows the teacher who took the class, and the dashboard and history pages tell
the student to contact that faculty member or the department office.

### Also fixed

The shared `Select` component rendered its placeholder ("All statuses", "All
departments", …) as a **disabled** option, so on every filter dropdown in the
app (36 across 14 pages, back to Module 2) you could not return to "All" after
picking a value. The placeholder is now selectable; required form fields are
still enforced by their validation schemas.

### Testing performed

- **`npm --prefix server test` — 40/40 passing** (32 existing + 8 new). The
  new tests build an exact scenario (attended, missed, excused, explicit
  ABSENT, an in-progress class and an other-division class) and check: strict
  policy → attended exact, everything else null; year-wide → held 4, attended
  2, absent 2, 50 %, "Low"; overall figures equal independent database
  counts; the other-division class never counts (its week's denominator stays
  1); Module 6's class total follows the same policy; second-year student
  gets no guessed denominator; history is own-records-only (a `studentId`
  parameter is ignored), newest first, with status/subject/date filters and
  pagination; calendar shows no inferred absences under strict and the
  right missed class under year-wide; teacher/admin 403, anonymous 401,
  student without a record 422; empty student → honest empty summary.
- **Browser end-to-end — 35/35 (strict) + 10/10 (year-wide).** Headless
  Chromium against the dev servers and a seeded throwaway database copy
  (dropped afterwards). Hrishi signed in by username, saw the empty
  dashboard, scanned a real QR by (fake) camera; a second class he missed and
  an in-progress class were run through the real teacher flow; a few weeks of
  backdated history were inserted into the copy only, to exercise the trend
  and calendar. Checked: every tile equals a direct database count; strict
  shows Not available and no warning; in-progress noted not counted; history
  filters (date range, status) and own-records-only; calendar shows records
  and no inferred "Missed"; another student sees only their own records;
  teacher/admin 403; demo student 422 message; no horizontal scroll at
  390 px (cards on phone); Module 1–6 pages load; no page errors. After
  restarting with `year-wide`: held 6, attended 4, absences 2, 66.67 %,
  "Needs Attention", warning shown, missed class on the calendar, Module 6
  total = 899 active first-years.
- `npm run typecheck`, `npm run lint`, `npm run build` pass on both apps.

### Known limitations

- Under the default `strict` policy, percentages, absences, warnings and
  missed days stay "Not available" until students are linked to divisions
  (or the institution adopts `year-wide`).
- History lists actual records only; under `year-wide`, missed classes are
  shown on the calendar and in the counts, not as history rows.
- The weekly trend lists weeks that have data; empty weeks are omitted rather
  than drawn as zero.

---

## Module 8 — Teacher Dashboard & Reports

The teacher's Dashboard tab is now a real teaching overview, plus **Session
History**, a **Reports** center with six report types, server-generated
**Excel (.xlsx)** and **PDF** exports, a print layout, and a per-student
attendance page. Everything is computed on the server from the signed-in
teacher's own data.

### Pages

| Route | What |
|-------|------|
| `/teacher` (Dashboard) | Greeting; designation, department, academic year (real faculty record); period filter; cards for assigned subjects, weekly scheduled classes, completed sessions, attendance records, active sessions and students tracked; subject overview (code, course, semester, divisions, sessions, present marks, attendance %, link to the subject report); low-attendance preview; recent sessions (open the Module 5/6 session monitor); report shortcuts. |
| `/teacher/attendance/history` | The teacher's own sessions with subject, division (when any exist), date range and status filters; eligible count when the roster is known; rows open the existing session monitor. |
| `/teacher/reports` | Six report types (below), filters kept in the URL, paginated preview, **Export Excel**, **Export PDF**, **Print**. `/teacher/reports/students` redirects to the student report. |
| `/teacher/students/:id/attendance` | One student's attendance *in this teacher's classes only*: subject-wise tallies and records (plus missed classes under `year-wide`). |

### Report types

| Type | Contents |
|------|----------|
| Subject summary | Per subject: sessions, completed, present marks, expected marks, absent marks, attendance %. |
| Subject | Every in-scope student for one subject (subject required). |
| Students | In-scope students across all the teacher's subjects (searchable). |
| Session | Everyone recorded in one of the teacher's sessions (session required; status filter). |
| Date range | Every record in the teacher's sessions for the period (subject/status/student filters). |
| Low attendance | Student × subject rows below the configured threshold — only when percentages can be calculated. |

Every type shares one server-side builder (`buildReport`), so the on-screen
preview, the Excel file, the PDF and the printout always contain the same
rows for the same filters. Empty results say "No attendance records match
the selected filters."

### Scope and authorization

- All endpoints require a signed-in **TEACHER** (`authorizeRole('TEACHER')`);
  students and admins get 403, anonymous callers 401. The teacher is always
  resolved from the cookie (`Teacher.userId`); a `teacherId` in the query is
  ignored.
- **Subjects**: those the teacher actually teaches — their timetable entries,
  active faculty-subject assignments, or sessions they ran. Never inferred
  from department. Another teacher's subject, session or student returns 404.
- **Students**: anyone with a record in one of the teacher's sessions, plus —
  only under `ATTENDANCE_ROSTER_POLICY=year-wide` — the roster of their
  sessions. A student id in the URL is never proof of access: the detail
  endpoint checks for a record in the teacher's sessions (or roster
  membership) before returning anything.
- Reports contain names, PRNs, branch/division and attendance only — no
  email, phone, passwords, tokens or QR data. Exports are recorded in the
  audit log (title, format, row count — no student data).

### Calculation rules

Module 8 reuses Module 7's policy, now shared in `attendance.calc.ts`
(attended = PRESENT/LATE, EXCUSED leaves the denominator, completed =
CLOSED/EXPIRED, in-progress never an absence, no division by zero) and
`attendance.eligibility.ts` (`sessionRosterWhere`, the one roster rule behind
Modules 6, 7 and 8). Sessions whose roster can't be established count toward
nobody's denominator. A test asserts that a teacher's figure for a student
equals what that student sees on their own dashboard.

Under the default **`strict`** policy, eligible sessions, absences,
percentages and the low-attendance list are "Not available" — with
"Attendance percentages cannot be calculated because eligible session
information is incomplete." Present counts and session counts are exact, and
"Students tracked" counts students with recorded attendance.

Under **`year-wide`**, every completed no-division class of a year counts as
expected for every active student of that year. Be aware of what that means
in practice: in testing, with two students scanning a class, **898 of 899**
first-years appeared in the low-attendance list. Enable it only if classes
really are for the whole year group.

### Low-attendance threshold

Below `ATTENDANCE_GOOD_THRESHOLD` (default **75%**) with at least
`ATTENDANCE_MIN_SESSIONS_FOR_STATUS` (default 3) completed classes. A
configurable dashboard threshold, **not** a verified RCPIT regulation — every
report and the dashboard say so. No disciplinary action is taken.

### Date ranges

Presets — Today, This week (Monday start), This month, **Academic year**
(only when the active academic year has real start/end dates), All dates,
Custom — computed on the institute's calendar (`Asia/Kolkata`). **There is no
"current semester" preset**: no semester dates exist in the schema, so none
are invented; the control says so.

### Exports

- **Excel**: `exceljs` builds a genuine `.xlsx` (a zip workbook, not a renamed
  CSV) with a header block (product, institution, faculty, filters,
  generation time, summary), a navy header row frozen in place, the rows, and
  the policy notes. **Formula injection**: any text cell beginning with `=`,
  `+`, `-`, `@`, tab or CR is prefixed with `'`; a test confirms no cell is
  ever stored as a formula.
- **PDF**: `pdfmake` (server-side, built-in Helvetica — no font files or
  network), landscape A4, text-based header (no logo file is used),
  filters and generation time, summary, a table whose header row repeats on
  every page, zebra rows, "Page X of Y" footer, notes. Text outside the PDF
  standard font's character set is transliterated, never dropped.
- Filenames: `SmartAttend_<Report_Title>_<YYYY-MM-DD>.xlsx|pdf` using the
  institute date. Exports are capped at 10,000 rows with a visible notice.
- **Print** loads the whole report and uses a print stylesheet that hides the
  header, sidebar, filters, buttons and campus backdrop.

### API

All `GET`, all `TEACHER`-only, under `/api/attendance/teacher`:

| Path | Purpose |
|------|---------|
| `/options` | The teacher's subjects, active academic year (with dates if set), policy/thresholds. |
| `/dashboard?from&to` | Profile, cards, subject overview, low-attendance preview, recent sessions. |
| `/reports?type&from&to&subjectId&sessionId&status&search&page&pageSize` | A page of a report. |
| `/reports/export?…&format=xlsx\|pdf` | The same report as a file. |
| `/sessions?…` | The teacher's session history (reuses the Module 5/6 session list with the teacher forced), plus `eligibleCount`. |
| `/students/:studentId?from&to` | One in-scope student's attendance in this teacher's classes. |

The existing admin session list gained optional `from`/`to` range filters.
**No database changes** were needed.

### Testing performed

- **`npm --prefix server test` — 50/50 passing** (40 existing + 10 new):
  dashboard identity and every card against direct database counts; date
  range narrows consistently and rejects from > to; another teacher sees none
  of the data and gets 404 for the subject/session/student/export (and a
  `teacherId` parameter can't widen scope); students/admins 403, anonymous
  401; strict → exact present counts, "Not available" absences, no low list;
  year-wide → teacher figures equal the student's own dashboard, roster =
  active first-years only, low list all below 75%, student detail with missed
  classes; session and date-range reports return exactly the matching
  records; Excel parsed back with `exceljs` (same rows as the preview, the
  `=1+1` student name stored as `'=1+1`, no formula cells); PDF valid and
  multi-page for a long report, other teacher's PDF contains none of it;
  exports audited without student data.
- **Browser end-to-end — 45/45 (strict) + 9/9 (year-wide)**, headless
  Chromium against the dev servers and a seeded throwaway copy (dropped
  afterwards): the real flow (start class → Hrishi scans by camera → Patil
  scans → close), plus a few backdated classes inserted into the copy only;
  every dashboard card equals the database; "Today" filter; academic-year
  preset appears only when real dates exist and there is never a semester
  preset; student/session/date-range/low/summary reports; real downloads of
  `.xlsx` (parsed back) and `.pdf`; print media hides the chrome; student
  detail; session history opening the monitor; second real faculty account
  gets 404 everywhere; student/admin 403; no overflow at 390 px with exports
  reachable; Module 1–7 pages still load; no page errors. Year-wide: roster
  899, teacher's 3/4 = 75% for Hrishi equals his own dashboard, 898 below
  threshold, a 38-page PDF with the header repeated on every page.
- `npm run typecheck`, `npm run lint`, `npm run build` pass on both apps.

### Known limitations

- Under `strict` (the default), absences, percentages and low-attendance
  lists are "Not available" until students are linked to divisions.
- No faculty-subject assignments exist in the data yet, so "assigned
  subjects" currently come from timetable entries and sessions.
- Exports are generated in memory (capped at 10,000 rows), not streamed.
- The fake-camera step of the browser test timed out intermittently (twice
  across all runs, not reproduced with diagnostics); the API-level scan path
  is covered by the automated tests.
- Dependency audit: `exceljs` brings `uuid@8` (moderate advisory affecting
  v3/v5/v6 with a buffer argument — not believed to apply to how exceljs uses
  it); `proxy-addr` (via Express, pre-existing) has a critical advisory about
  trusted *subnets* — this app trusts one proxy hop; `npm audit fix` is
  available and non-breaking.

---

## Module 9 — Notifications & Alerts

In-app notifications for all three roles: a bell with the real unread count
in every header, a compact dropdown, a notification center
(`/student|teacher|admin/notifications`; `/notifications` redirects), mark
one / mark all read, type and unread filters, pagination, and per-user
preferences. Every notification comes from a real server-side event; nothing
is seeded, and nothing is created by opening a page or polling.

### Model (migration `20261009191501_notifications`, additive)

- `Notification` — `recipientId` → `User` (cascade), `type`
  (`ATTENDANCE | SESSION | ACADEMIC | SYSTEM | SECURITY`), `title`, `message`
  (plain text), `linkPath` (server-built in-app path, nullable),
  `relatedEntityType/Id`, **`dedupeKey`**, `readAt`, `createdAt`, `expiresAt`.
  `@@unique([recipientId, dedupeKey])`; indexes on `(recipientId, readAt)` and
  `(recipientId, createdAt)`.
- `NotificationPreference` — one optional row per user (absent = all on):
  attendance confirmations, low-attendance warnings, session updates,
  timetable changes, academic updates. **Security notices and account-
  approval requests have no switch.**

### Events that create notifications

| Event (server-side, after it commits) | Recipient | Type | Dedupe key |
|---|---|---|---|
| Attendance record committed by a QR scan | that student | ATTENDANCE | `attendance-recorded:<recordId>` |
| A session completes and the student's subject attendance is below the threshold — **only when a percentage exists** (`year-wide`); never under `strict` | each such student | ATTENDANCE | `low-attendance:<subject>:<band>:<week>` (cooldown: once per band per week) |
| A session **expires**, or is **closed by an administrator** (not when teachers close their own) | its teacher | SESSION | `session-ended:<sessionId>` |
| Timetable entry created / edited / deactivated / reactivated by an admin | its teacher (old and new, if reassigned) and — for a first-year entry with no division — every active first-year student (the students whose *My Timetable* shows it) | ACADEMIC | `timetable:<entryId>:<updatedAt>` |
| Admin resets a user's password | that user | SECURITY (mandatory) | per event |
| A user changes their own password | that user | SECURITY (mandatory) | per event |
| Someone registers as a teacher (account awaiting approval) | active admins | SYSTEM (mandatory) | `teacher-approval:<userId>` |
| An admin sets the active academic year | the *other* active admins | ACADEMIC | per event |

Not notified, on purpose: every QR rotation, every individual scan (to the
teacher), routine admin CRUD (that's the audit log's job), rejected scans,
dashboard views. No correction workflow exists, so none is notified.

### Delivery, deduplication and reliability

- All writes go through `notifyMany`: it filters by preferences, then inserts
  with `ON CONFLICT DO NOTHING` on `(recipientId, dedupeKey)` — so retries,
  double clicks and concurrent pollers can't duplicate a notification — and it
  **never throws**. A test makes the notification insert fail and confirms the
  scan still returns 201 and the attendance record is saved.
- Session expiry is lazy (Module 5); expiry now uses
  `UPDATE … RETURNING` (`updateManyAndReturn`) so only the request that
  actually flips a session to EXPIRED fires its event; the dedupe key covers
  any remaining race.
- Fan-out events (timetable, low attendance) run in the background after the
  response; the attendance confirmation is written before the scan response.
- Messages are plain text rendered by React (never HTML). Links are stored
  only if they match an in-app path (`/x/y` — no scheme, no `//host`), and
  the client re-checks before navigating. No token, password or hash ever
  appears in a message.

### Read / unread

`readAt` is persisted per notification, so state survives sign-out and
other devices. Every query is filtered by the signed-in user's id —
including the `UPDATE` for mark-read — so another user's id simply matches
nothing (404). The bell polls `/unread-count` every **30 s** (via the shared
`useLivePoll`: one request at a time, paused when the tab is hidden, stopped
on sign-out) and says "Updates every 30 s" — it does not claim to be
real-time. Changing read state in the bell or the center refreshes the other
immediately on the same page.

### API (`/api/notifications`, any signed-in role, own data only)

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/?status=all\|unread&type&page&pageSize` | Paginated history + unread count (expired items hidden). |
| `GET` | `/unread-count` | The bell's count. |
| `PATCH` | `/:id/read` | Mark one read (404 if it isn't yours). |
| `PATCH` | `/read-all` | Mark all of yours read. |
| `GET` / `PATCH` | `/preferences` | Read / update your switches (unknown keys rejected). |

### Email

**Not implemented.** The project has no email provider and none was added —
no fake sending, no fake delivery log. The preferences panel says
"notifications appear in the app only". To add email later: choose a
provider (SMTP or an API such as SES/Postmark — the cost is the
institution's choice), put credentials in `server/.env`, and send from
`notifyMany` in the background after the row is written (the existing
`TODO(Module 9)` in `students.service.ts` marks where onboarding email would
go).

### Also fixed (Module 5 scanner)

While testing Module 9 the student scanner repeatedly failed to read a code
that was clearly visible in its preview. On the same video frame `jsQR`
decoded it and `@zxing/browser`'s detector threw "Dimensions could be not
found" — a detector weakness that depends on the code's pixel pattern, which
is why it looked intermittent with rotating tokens. The scanner now runs its
own loop: the browser's `BarcodeDetector` when available, otherwise jsQR on
every frame (scaled to ≤800 px, both polarities). A repeat probe went from
0/6 to 6/6 detections (~0.3 s each). `@zxing/*` was removed; jsQR is loaded
on demand (131 kB vs 458 kB).

### Testing performed

- **`npm --prefix server test` — 60/60 passing** (50 existing + 10 new):
  committed scan → exactly one confirmation, duplicate and forged scans →
  none; notification-insert failure doesn't break the scan; students/
  teachers can't read or mark others' notifications (404), read-all is
  scoped, no internal fields exposed, anonymous 401; mark one / mark all and
  unread count, persistence across sign-ins; session expiry notifies once
  even with concurrent pollers, admin close notifies, self-close doesn't;
  low-attendance warnings absent under strict, present and de-duplicated
  under year-wide; timetable change reaches its teacher and first-year
  students but not the second-year student or another teacher; opting out
  stops a category while the security notice still arrives; unknown
  preference keys rejected; teacher registration alerts admins once; unsafe
  links are never stored.
- **Browser end-to-end — 33/33** on a seeded throwaway copy (dropped
  afterwards). The real admin action of creating a class produced 900
  notifications (the teacher + 899 first-years, one each). Bell count = DB;
  dropdown shows the real notice; camera scan → exactly one confirmation;
  duplicate/forged scans add none; opening a notice follows its link and
  marks it read; admin closing the teacher's session notifies the teacher
  once; unread tab; mark all → zero and the bell clears immediately; state
  persists after a fresh sign-in; preference saved; no security switch;
  another student can't see/change Hrishi's notices; password reset delivers
  the security notice; friendly error when the API is unreachable; admin bell;
  no overflow at 390 px; `/notifications` redirect; Module 1–8 pages load; no
  page errors.
- `npm run typecheck`, `npm run lint`, `npm run build` pass on both apps.

### Known limitations

- Polling, not push: a new notification shows within ~30 s (immediately when
  the dropdown is opened).
- Low-attendance warnings need a calculable percentage, so they never fire
  under the default `strict` policy.
- A timetable change to a first-year class reaches every first-year student
  (~900 rows) because that is who sees it; division-specific entries reach no
  student until students are linked to divisions.
- No email/SMS delivery, and no notification retention job (expired rows are
  hidden, not deleted).
- No admin alert for application errors: errors aren't captured anywhere
  safe to surface yet.

---

## Module 10 — Admin Dashboard & System Overview

`/admin` is now the institutional control center. It improves the existing
Admin Panel dashboard in place (same route, same layout, same notification
bell and profile menu) rather than adding a second one.

### What it shows

| Section | Source | Notes |
|---|---|---|
| Header | — | Title, subtitle, today's date in the institute's time zone, Live Monitor shortcut. |
| Filters | — | Period (Today, last 7/14/30 days, this month, custom ≤ 92 days) and subject. Applied filters are shown as chips with a Reset. **Every attendance section uses the same filters**; inventory cards are "current" counts and say so. |
| KPI cards | `/dashboard/overview` | **Students** (active enrollments, of N records), **Active faculty** (`Teacher.status = ACTIVE`, plus how many can sign in), **Subjects** (distinct active `AcademicSubject` rows — assignments never inflate it), **Active sessions** (status `OPEN` after lazy expiry), **Today's attendance** (% only when it can be calculated — see below; otherwise "Not available" + today's record count). Each card links to its management page. |
| Attendance trend | `/dashboard/overview` | One slot per day of the period. Days without a completed session are grey ("no completed sessions") — never drawn as 0%. Bars are % under `year-wide`, present marks under `strict`. |
| Period summary | `/dashboard/overview` | Completed sessions, records, present marks, expected marks, %, and counts of the statuses that exist in the schema (PRESENT/LATE/EXCUSED/ABSENT) from records in completed sessions. |
| Active sessions | `/attendance/live` (Module 6) | Polled every 10 s with the shared `useLivePoll` (no overlap, paused when hidden, LIVE/RECONNECTING badge). Rows open the admin session details page. No teacher-only controls are added. |
| Low attendance | `/dashboard/overview` | Student × subject rows below `ATTENDANCE_GOOD_THRESHOLD` with ≥ `ATTENDANCE_MIN_SESSIONS_FOR_STATUS` completed classes, over the selected period, linking to the student profile. Labelled as a configurable dashboard threshold, not RCPIT policy. Unavailable under `strict`. |
| Subjects | `/dashboard/overview` | Per subject in the period: completed sessions, present marks, %. |
| Academic configuration | `/dashboard/overview` | Active departments, courses, academic years (+ which is active), divisions, subjects, timetable entries — with a note that the configured scope is DASH / first-year B.Tech, and that no divisions exist yet. |
| Recent activity | `/dashboard/recent-activity` (audit log) | The 8 newest real audit entries, labelled from their action code ("Attendance session started"), linked to the related record where a page exists. |
| Quick access | — | Links to the existing management pages only (all verified to resolve). |

Each section loads and fails independently; a failed refresh keeps the last
figures with a visible "latest refresh failed — Retry" notice rather than
presenting them as fresh.

### Calculation definitions

All attendance figures reuse the shared Module 7/8 policy
(`attendance.calc.ts`, `attendance.eligibility.ts`) through the same loader
the teacher reports use (`loadAttendanceData`, now generalised from a
teacher scope to any session scope):

- **One attendance record** = one student's mark in one session (unique per
  session × student — duplicates are impossible).
- **Completed session** = `CLOSED` or `EXPIRED`. `OPEN` sessions never count,
  so a class in progress is never an absence.
- **Present marks** = `PRESENT`/`LATE` records in completed sessions — always
  exact.
- **Expected marks** = Σ over completed sessions whose class roster is known
  of (roster size − excused). The roster is known only under
  `ATTENDANCE_ROSTER_POLICY=year-wide` (a no-division class expects every
  active student of that year). The **percentage** = present marks in those
  same sessions ÷ expected marks.
- Under the default **`strict`** policy no roster is known (students aren't
  linked to divisions), so expected marks, percentages, absences and the
  low-attendance list are **Not available**. A missing record is never
  treated as an absence.
- "Today" and every date are the institute's calendar day
  (`ATTENDANCE_TIME_ZONE`, default `Asia/Kolkata`).

### API

| Method | Path | Notes |
|--------|------|-------|
| `GET` | `/api/dashboard/overview?from&to&subjectId` | **New.** `ADMIN` only. `from`/`to` required (YYYY-MM-DD, `from ≤ to`, ≤ 92 days). Returns inventory, today, period (totals, status counts, daily series, per-subject), low-attendance preview, policy. Read-only. |
| `GET` | `/api/dashboard/stats` | **Fixed:** "today's attendance records" now uses the institute day, not the UTC day. |
| `GET` | `/api/dashboard/recent-activity`, `/api/attendance/live` | Reused unchanged. |

Students and teachers get 403, anonymous 401 — enforced on the server, not
just by hiding the route. No database changes were needed for Module 10.

### Testing performed

- **`npm --prefix server test` — 69/69 passing** (60 existing + 9 new): admin
  only (teacher/student 403, anonymous 401); inventory counts equal direct
  database counts and two assignments of one subject still count once;
  active sessions exclude closed and past-deadline ones; today's % is null
  under strict and equals present ÷ (roster − excused) under year-wide, with
  open sessions excluded; every date of the period present and empty days
  unavailable (not 0%); status counts equal the database; subject filter
  respected; low attendance unavailable under strict and only real,
  sufficiently-sampled, below-threshold rows under year-wide; invalid,
  reversed, over-long and missing ranges rejected, empty periods handled;
  dashboard reads leave every attendance record byte-for-byte unchanged;
  stats use the institute day; recent activity returns only real audit rows.
- **Browser — 16/16 against the real development database** (read-only):
  header with today's IST date, bell and profile menu intact, every KPI equals
  a direct database count, today's % "Not available" under strict, all 16
  dashboard links lead to real pages, period/custom/reset filters, the 92-day
  limit, no overflow at 390 px, 899 students untouched, attendance records
  unchanged, no page errors.
- **Browser — 19/19 against a populated throwaway copy** under `year-wide`,
  served by a second API on port 4001 so the shared dev servers stayed on the
  real database: a real session (3 students scanned via the API) plus
  backdated classes; today's 0.33% = 3 ÷ 899; low-attendance list populated;
  trend shows grey no-session days and % days; all 23 links resolve. Copy
  dropped afterwards.
- `npm run typecheck`, `npm run lint`, `npm run build` pass on both apps.

### Known limitations

- Under `strict` (default), percentages, absences and the low-attendance list
  are "Not available" until students are linked to divisions. Under
  `year-wide` they appear — but with only a few students scanning a class,
  nearly every first-year shows as low attendance (0.33% today in testing),
  which is the policy's literal meaning.
- No academic-year or semester filter: sessions are dated but no semester
  calendar exists; the date range covers the need. No department filter:
  only one department is configured.
- The trend is a lightweight CSS bar chart (no charting library was present
  and none was added).
- Recent activity is dominated by sign-in events when little else happens —
  it shows what really occurred.

---

## Temporary live demo logins

The login page has a "Demo accounts" panel with these logins, for
showing the live deployment. **Remove the panel and these accounts before real
use** — anyone who sees the login page can use them.

| Role | Login ID | Who |
|---|---|---|
| Admin | `admin@rcpit.ac.in` | System Administrator |
| Teacher | `teacher` | Dr. Kiran Eknath Suryavanshi (official DASH faculty record), Chemistry on Fri/Sat 10:00 |
| Student | `Hrishi` | Mali Hrishikesh Subhash (PRN 251109065) |
| Student | `Sidd` | Kumbhar Siddhant Anil (PRN 251109003) |
| Student | `Kara` | Tayade Karankumar Vikas (PRN 251109027) |
| Student | `Tanu` | Patil Tanushree Yogesh (PRN 251109063) |

Each student's password is the same as the login ID (first four letters of the
first name); login IDs are case-insensitive, passwords are case-sensitive.

**Every other student on the real 2025-26 roster** (895 more, all
departments) also has a login: login ID and password are both the first name,
capitalised as a password (e.g. `pranjal` / `Pranjal`).

- **IT students:** the bare first name; a first name shared within IT gets the
  last three digits of the PRN appended (e.g. `harshal116` / `Harshal116`).
- **Other departments:** the bare first name only when no other student on the
  roster has it; otherwise the last three PRN digits are appended
  (`gaurav111` / `Gaurav111`), or the full PRN if that is already taken.

The full list is generated by `rosterAccounts()` in
`server/src/bootstrap/demoAccounts.ts`. The first start-up after deploying
hashes about 900 passwords, so the accounts can take several minutes to appear;
later start-ups skip accounts that already exist.

**The API creates (or repairs) them automatically every time it starts**
while `DEMO_ACCOUNTS` is `on` (the default for now), together with the minimum
official academic records they need — idempotent and non-destructive
(`server/src/bootstrap/demoAccounts.ts`). To stop: set `DEMO_ACCOUNTS=off` on
Render, deactivate these accounts in Users & Roles, and remove the panel.
The same setup can also be run manually against any database:

```bash
cd server
CONFIRM_DEMO_ACCOUNTS=yes npx tsx prisma/live-demo-accounts.ts
```

## Demo attendance data (local database only)

At the project owner's request, the development database contains a tiny,
clearly-labelled demo set so the dashboards aren't empty: three past
Chemistry classes by Dr. Kiran Eknath Suryavanshi (26 Sep, 2 Oct, 3 Oct 2026)
with Mali Hrishikesh Subhash present in two and Patil Mayur Dattu in one.
These are **not real attendance**. Every row's id starts with `demo_`;
remove them with:

```sql
DELETE FROM attendance_records  WHERE id LIKE 'demo_%';
DELETE FROM attendance_sessions WHERE id LIKE 'demo_%';
```

## Project status

All ten planned modules are implemented and verified as described above.
Development stops here; see `TODO.md`.
