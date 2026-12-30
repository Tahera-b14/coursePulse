# Project Implementation Plan (`Plan.md`)

**Project:** coursePulse — University Course & Learning Management System  
**Team:** Tanvir Rahman Rahi (`242-112-011`) & Mst Tahera Begum Tahi (`242-112-019`)  
**Version Target:** `1.0.x`

---

## 1. Vision & Objectives

**coursePulse** is designed as a calm, structured, full-stack Learning Management System (LMS) tailored for university courses. Rather than relying on bloated third-party UI kits or external cloud databases, the platform prioritizes:

- **Clarity & Speed:** A responsive React 19 Single Page Application backed by a custom Vanilla CSS design system (`DM Sans` & `Manrope`) with zero heavy UI library overhead.
- **Role-Driven Workflows:** Purpose-built experiences for **Students**, **Instructors**, and **Platform Administrators**.
- **Reliable Local Persistence:** An embedded SQLite database (`better-sqlite3` in WAL mode) with strict foreign-key integrity, atomic transactions, and safe local file attachment storage.
- **Interactive Classroom Workspace:** A unified course hub combining a Stream feed (announcements + class comments), Classwork (topic-grouped assignments & study materials), People roster, and Gradebook.
- **Production & Demo Readiness:** Clean environment configuration, automated demo seeding with backups, anchor snapshot resets for local demos, and straightforward deployment.

---

## 2. User Roles & Functional Requirements

### 2.1 Student
- Register and sign in securely using persistent `httpOnly` cookie sessions.
- Browse the course catalog with real-time search (code, title, description) and category filtering (`Development`, `Data & AI`, `Design`, `Business`).
- Inspect full course details in a modal, bookmark courses to a private wishlist (`Saved Courses`), and enroll/drop with real-time seat count enforcement.
- View a personalized Student Dashboard with enrolled courses, credit stats, and upcoming deadlines.
- Enter any enrolled course's **Classroom Workspace** to view the announcement Stream, comment on announcements, browse topic-organized Classwork & course materials, submit homework (text notes and/or file attachment up to 10 MB), withdraw ungraded submissions, and view classmates.
- Review weighted course percentages, earned vs. possible points, and instructor feedback on the **Grades** page.
- Receive and manage in-app notifications via the notification bell menu (unread badge, mark individual or all read).
- Explore the **People** directory, inspect public profiles, update own profile/password, and post comments on profiles.

### 2.2 Instructor
- Access the **Instructor Dashboard** summarizing managed courses, active learners, and pending assignments.
- Create, edit, and delete courses with code, title, description, category, level, credits (1–12), and seat capacity (1–500).
- Manage each course's **Classroom Workspace**:
  - Publish and delete announcements (automatically triggering notifications for enrolled students) and moderate announcement comments.
  - Create and delete topic-organized **Assignments** (title, description, due date, max points 1–1,000, topic) and **Course Materials** (title, description, resource URL, topic).
  - Inspect the class roster and unenroll students when necessary (with student notification).
  - Review student submissions side-by-side, securely download/preview submitted files, and record numeric grades and written feedback.

### 2.3 Platform Administrator
- Access the **Admin Dashboard** with platform-wide telemetry (students, instructors, courses, enrollments).
- Provision new Student, Instructor, or Admin accounts directly with server-side validation and bcrypt hashing.
- Manage existing user accounts: promote/demote roles and delete accounts while enforcing referential safeguards (no self-deletion; cannot delete or demote instructors with active courses; automatic cleanup of stored homework files).
- Full oversight access to manage courses, rosters, announcements, materials, comments, and grading when needed.

---

## 3. System Architecture

```text
+-----------------------------------------------------------------------------+
|                           CLIENT (React 19 + Vite 7)                        |
|  src/main.jsx (Hash Router, ConfirmProvider, API client, Pages, Workspace)  |
|  src/styles.css (Design Tokens, Collapsible Sidebar, Classroom & Modals)    |
+-----------------------------------------------------------------------------+
                      |  Dev: Vite Proxy (/api -> :5000)
                      |  Prod: Express Static (dist/) + Same-Origin /api
                      v
+-----------------------------------------------------------------------------+
|                          BACKEND (Express 5 + Node)                         |
|  server/index.js (JWT Cookie Auth, RBAC, Multer Uploads, REST Endpoints)    |
+-----------------------------------------------------------------------------+
                      |                                  |
         better-sqlite3 (WAL + FK)                Node fs (UUID keys)
                      v                                  v
+----------------------------------------+   +--------------------------------+
|            SQLite Database             |   |       Homework Storage         |
|        data/courseflow.sqlite          |   |         data/uploads/          |
|    (+ courseflow.anchor.sqlite reset)  |   |  (10 MB max, allowlisted ext)  |
+----------------------------------------+   +--------------------------------+
```

### Routing Architecture
- **Frontend Hash Routes (`src/main.jsx`):** `#home`, `#courses`, `#saved-courses`, `#classroom`, `#people`, `#profile` / `#profile/:id`, `#grades`, `#universities`, `#credits`, `#login`, `#register`.
- **Production SPA Fallback (`server/index.js`):** Serves compiled `dist/` assets and maps `GET /{*splat}` to `dist/index.html`.

---

## 4. Database Schema Plan (`server/database.js`)

SQLite operates with `journal_mode = WAL`, `busy_timeout = 5000`, and `foreign_keys = ON`.

| Table | Key Columns & Constraints | Purpose |
| :--- | :--- | :--- |
| **`users`** | `id`, `name`, `email` (UNIQUE NOCASE), `password_hash`, `role` (`student`/`instructor`/`admin`), `bio`, `phone`, `created_at` | Accounts and public profile metadata |
| **`courses`** | `id`, `code` (UNIQUE NOCASE), `title`, `description`, `category`, `level`, `credits` (1–12), `capacity` (1–500), `instructor_id` (FK `users` `RESTRICT`), `created_at` | Course catalog entries |
| **`enrollments`** | `id`, `student_id` (FK `CASCADE`), `course_id` (FK `CASCADE`), `status` (`active`/`completed`), `enrolled_at`, `UNIQUE(student_id, course_id)` | Student course registrations |
| **`assignments`** | `id`, `course_id` (FK `CASCADE`), `title`, `description`, `due_date`, `max_points` (1–1000), `topic` (default `'General'`), `created_at` | Coursework definitions |
| **`submissions`** | `id`, `assignment_id` (FK `CASCADE`), `student_id` (FK `CASCADE`), `content`, `file_key`, `file_name`, `file_size`, `grade`, `feedback`, `submitted_at`, `UNIQUE(assignment_id, student_id)` | Student homework submissions & grading |
| **`announcements`** | `id`, `course_id` (FK `CASCADE`), `author_id` (FK `CASCADE`), `title`, `body`, `created_at` | Course broadcast stream posts |
| **`announcement_comments`** | `id`, `announcement_id` (FK `CASCADE`), `user_id` (FK `CASCADE`), `body`, `created_at` | Discussion replies on stream posts |
| **`course_materials`** | `id`, `course_id` (FK `CASCADE`), `title`, `description`, `resource_url`, `topic`, `created_by` (FK `CASCADE`), `created_at` | Topic-grouped study resources & links |
| **`notifications`** | `id`, `user_id` (FK `CASCADE`), `course_id` (FK `SET NULL`), `title`, `message`, `created_at`, `read_at` | In-app alerts (`idx_notifications_user_created`) |
| **`saved_courses`** | `user_id` (FK `CASCADE`), `course_id` (FK `CASCADE`), `saved_at`, `PRIMARY KEY(user_id, course_id)` | Student course wishlist |
| **`profile_comments`** | `id`, `profile_id` (FK `CASCADE`), `author_id` (FK `CASCADE`), `body` (1–1000 chars), `created_at` | Community notes on user profiles |

### Anchor Database Snapshot Strategy
- `npm run seed` backs up the existing database and attachments, loads the curated Bangladesh university dataset (1 admin, 5 instructors, 50 students, 20 courses across 4 categories, assignments, submissions, announcements, notifications, and profile comments), and exports a clean snapshot to `data/courseflow.anchor.sqlite`.
- In development/demo mode (unless `KEEP_DB_ON_START=1` or strict production mode is enabled), the server restores the clean anchor snapshot on startup and graceful shutdown (`SIGINT`/`SIGTERM`/`SIGHUP`).

---

## 5. REST API Specification (`server/index.js`)

- **Health & Auth:** `GET /api/health`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Courses & Enrollment:** `GET /api/courses`, `GET /api/courses/:id`, `POST /api/courses`, `PUT /api/courses/:id`, `DELETE /api/courses/:id`, `POST /api/courses/:id/enroll`, `DELETE /api/courses/:id/enroll`
- **Dashboard & Workspace:** `GET /api/dashboard`, `GET /api/courses/:id/workspace`
- **Assignments & Materials:** `GET /api/courses/:id/assignments`, `POST /api/courses/:id/assignments`, `DELETE /api/assignments/:id`, `POST /api/courses/:id/materials`, `DELETE /api/materials/:id`
- **Submissions & Grades:** `POST /api/assignments/:id/submissions`, `DELETE /api/assignments/:id/submissions`, `GET /api/courses/:id/submissions`, `GET /api/submissions/:id/file`, `PATCH /api/submissions/:id/grade`, `GET /api/grades`
- **Announcements & Comments:** `GET /api/announcements`, `GET /api/courses/:id/announcements`, `POST /api/courses/:id/announcements`, `DELETE /api/announcements/:id`, `POST /api/announcements/:id/comments`, `DELETE /api/announcement-comments/:id`
- **Notifications & Saved Courses:** `GET /api/notifications`, `PATCH /api/notifications/read-all`, `PATCH /api/notifications/:id/read`, `GET /api/saved-courses`, `POST /api/saved-courses/:id`, `DELETE /api/saved-courses/:id`
- **People, Profiles & Admin:** `GET /api/profile`, `PUT /api/profile`, `PUT /api/profile/password`, `GET /api/people`, `GET /api/people/:id`, `GET/POST/DELETE /api/people/:id/comments`, `POST/PATCH/DELETE /api/admin/users(/:id)`, `GET/DELETE /api/courses/:id/roster(/:studentId)`

---

## 6. UI & Design System Plan (`src/styles.css`)

- **Palette:** Warm light background (`#f7f8f7`), parchment sidebar (`#f0ede4`), crisp white cards (`#ffffff`), dark ink (`#202323`), muted slate (`#777d7c`), and brand terracotta orange (`#c65300` / `#d4410b`).
- **Typography:** `DM Sans` for body/UI controls and `Manrope` for display headings and wordmark.
- **Navigation Shell:** Sticky collapsible left sidebar (`236px` expanded / `72px` collapsed) with mobile drawer support, top bar notifications bell, and role-aware navigation items.
- **Classroom Workspace:** Card-based classes grid leading into a dedicated single-course workspace featuring banner artwork, **Stream / Classwork / People / Grades** tabs, topic filters, inline assignment detail view (`Instructions` & `Student Work` sub-tabs), file preview modal, and a persistent collapsible right utility rail.

---

## 7. Phased Implementation Roadmap

1. **Phase 1 — Foundation & Authentication:** Project scaffold (Vite + React + Express + concurrently), SQLite database initialization, `users` schema, bcrypt + JWT `httpOnly` cookie auth, login/register UI, and expired session handling.
2. **Phase 2 — Course Catalog & Atomic Enrollment:** `courses` and `enrollments` schemas, catalog search/category filters, demo data seed script, course details modal, atomic transaction enrollment/drop, and Student Dashboard.
3. **Phase 3 — Assignments, Submissions & Grading:** `assignments` and `submissions` schemas with file metadata, Multer homework upload/withdrawal with validation failure cleanup, instructor course & assignment management UI, secure file download, instructor grading interface, and Student Grades / GPA tracker.
4. **Phase 4 — Communication & Community:** `announcements`, `notifications`, `saved_courses`, and `profile_comments` schemas & APIs, automated announcement-to-notification triggers, interactive notification bell with unread sync, saved courses page, people directory, and public profile pages with moderation.
5. **Phase 5 — Administration, Documentation & Hosting:** Admin Dashboard (platform analytics, user provisioning, role updates, deletion safeguards), comprehensive `README.md`, credits page, production static serving adjustments, and CI/CD deployment setup (Render + GitHub Actions).
6. **Phase 6 — Classroom Workspace & UI Overhaul:** Collapsible sidebar navigation architecture, dedicated Classroom Workspace (`GET /api/courses/:id/workspace`), `assignments.topic`, `announcement_comments`, `course_materials`, anchor database snapshot/restore lifecycle, and complete visual polish across all views.

---

## 8. Key Risks & Mitigations

| Risk | Mitigation |
| :--- | :--- |
| **Over-enrollment race condition** when seats are nearly full | Perform capacity check and `INSERT INTO enrollments` inside a single `db.transaction(...)`. |
| **Orphaned homework files** on disk after failed validations or deletions | Delete temp files immediately on error, delete associated files on submission/course/user removal, and sweep unreferenced uploads at server boot. |
| **Unauthorized file access or MIME sniffing** | Enforce student/instructor/admin authorization on `/api/submissions/:id/file` and send `X-Content-Type-Options: nosniff`. |
| **Broken course ownership** when deleting or demoting instructors | Enforce `FOREIGN KEY ... ON DELETE RESTRICT` in SQLite and validate active course count in admin endpoints. |
| **Accidental demo data wipe in production** | Require explicit `SEED_DEMO_DATA=true` in production and automatically create a timestamped SQLite + uploads backup prior to reseeding. |
