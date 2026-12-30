# Project Task Checklist (`task.md`)

**Project:** coursePulse (`student-course-management-js`)  
**Status:** All 6 Implementation Phases Complete  
**Legend:** `[x]` Completed · `[ ]` Planned / Optional Post-Release Backlog

---

## Phase 1: Foundation, Database & Authentication
- [x] Initialize Node.js ESM project, React 19 + Vite 7 frontend, Express 5 backend, and `concurrently` dev workflow (`package.json`, `vite.config.js`, `.env.example`, `.gitignore`)
- [x] Configure SQLite connection (`better-sqlite3`) with WAL mode, `busy_timeout = 5000`, and `foreign_keys = ON` (`server/database.js`)
- [x] Create `users` table schema with case-insensitive unique email, role check constraint (`student`, `instructor`, `admin`), and profile fields (`bio`, `phone`)
- [x] Implement backend authentication endpoints (`POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`) using `bcryptjs` (cost 12) and 7-day JWTs in `httpOnly`, `sameSite=lax` cookies (`courseflow_session`)
- [x] Add `requireAuth` and `requireRole(...)` middleware with graceful cookie clearing on expired or invalid JWTs
- [x] Build frontend hash router (`parseRoute`), shared `api()` client, `ConfirmProvider` dialog context, and Login / Register pages (`src/main.jsx`)
- [x] Implement base Vanilla CSS design tokens (`DM Sans`, `Manrope`, brand palette, focus-visible accessibility styles) in `src/styles.css`

---

## Phase 2: Course Catalog, Seeding & Atomic Enrollment
- [x] Create `courses` and `enrollments` tables with foreign keys (`ON DELETE RESTRICT` on `instructor_id`, `ON DELETE CASCADE` on enrollments) and uniqueness constraints
- [x] Build public course catalog endpoints (`GET /api/courses`, `GET /api/courses/:id`) with instructor name and active `enrolled_count` aggregation
- [x] Build curated demo dataset generator (`server/seed-data.js`) and safe CLI reseed script (`server/seed.js`) with automatic timestamped database & attachment backups
- [x] Build Courses Catalog UI with real-time search (`matchesCourseQuery`), query sanitization, missing-description handling, and category filters (`All`, `Development`, `Data & AI`, `Design`, `Business`)
- [x] Implement interactive `CourseDetailModal` showing syllabus summary, credits, seat availability, and enroll/drop actions
- [x] Build student enrollment endpoints (`POST /api/courses/:id/enroll`, `DELETE /api/courses/:id/enroll`)
- [x] Wrap enrollment seat-capacity validation and insert inside a SQLite transaction to eliminate over-enrollment race conditions
- [x] Build `GET /api/dashboard` and role-dispatched `StudentDashboard` displaying enrolled courses, quick stats, and upcoming assignments

---

## Phase 3: Assignments, File Submissions & Grading
- [x] Create `assignments` table (with `due_date`, `max_points`, `topic`) and `submissions` table (with `content`, `file_key`, `file_name`, `file_size`, `grade`, `feedback`)
- [x] Build Instructor Dashboard and course authoring CRUD endpoints (`POST/PUT/DELETE /api/courses(/:id)`) plus `ManageCourseModal`
- [x] Build course assignment endpoints (`GET/POST /api/courses/:id/assignments`, `DELETE /api/assignments/:id`) and instructor assignment creation UI
- [x] Configure `multer` upload middleware (`data/uploads/`, 10 MB max, single file, allowlisted extensions, UUID storage keys)
- [x] Implement student submission & withdrawal endpoints (`POST/DELETE /api/assignments/:id/submissions`) with immediate temporary file deletion if submission validation fails
- [x] Add `cleanupOrphanedUploads()` startup sweep and file cleanup on submission withdrawal, assignment/course deletion, and user deletion
- [x] Build student assignment submission and file attachment UI
- [x] Build instructor submission review endpoints (`GET /api/courses/:id/submissions`, `PATCH /api/submissions/:id/grade`) and authorized homework download (`GET /api/submissions/:id/file` with `X-Content-Type-Options: nosniff`)
- [x] Build instructor grading interface (`SubmissionReview` + Workspace Gradebook) with numeric score validation and written feedback
- [x] Build Student Grades endpoint (`GET /api/grades`) and `GradesPage` with per-course point totals, weighted percentage / GPA progress breakdown, and instructor feedback

---

## Phase 4: Announcements, Notifications, Wishlist & Community
- [x] Create `announcements` table and endpoints (`GET /api/announcements`, `GET/POST /api/courses/:id/announcements`, `DELETE /api/announcements/:id`)
- [x] Create `notifications` table with composite index (`idx_notifications_user_created`) and automated notification triggers on course announcements and instructor roster unenrollments
- [x] Implement notification endpoints (`GET /api/notifications`, `PATCH /api/notifications/read-all`, `PATCH /api/notifications/:id/read`)
- [x] Build `NotificationsMenu` bell dropdown with unread badge synchronization and polling interval cleanup
- [x] Create `saved_courses` wishlist table, API (`GET /api/saved-courses`, `POST/DELETE /api/saved-courses/:id`), and `SavedCoursesPage`
- [x] Build `PeoplePage` directory (`GET /api/people`) and `ProfilePage` (`GET /api/profile`, `GET /api/people/:id`, `PUT /api/profile`, `PUT /api/profile/password`) with role-specific learning/teaching summaries
- [x] Create `profile_comments` table, API (`GET/POST/DELETE /api/people/:id/comments`), and comment moderation controls

---

## Phase 5: Administration, Documentation & Deployment
- [x] Build Admin Dashboard (`AdminDashboard`) with platform-wide telemetry (students, instructors, courses, enrollments)
- [x] Implement admin user management endpoints (`POST /api/admin/users`, `PATCH /api/admin/users/:id`, `DELETE /api/admin/users/:id`) with self-deletion prevention, active-course instructor safeguards, and attachment purging
- [x] Implement instructor/admin class roster management (`GET /api/courses/:id/roster`, `DELETE /api/courses/:id/roster/:studentId`)
- [x] Build `UniversitiesPage` and `CreditsPage` (with hidden team easter-egg modals)
- [x] Write full `README.md` with architecture diagram, workflows, schema, REST API reference, setup instructions, and live deployment badge
- [x] Configure production static SPA serving (`dist/` + `/{*splat}` fallback) and strict production bootstrap admin support in `server/index.js` & `server/database.js`
- [x] Add GitHub Actions deployment workflow (`.github/workflows/deploy.yml`) and verify production hosting on Render

---

## Phase 6: Classroom Workspace & Complete UI Overhaul
- [x] Add lightweight schema migrations (`assignments.topic`) and new tables (`announcement_comments`, `course_materials`) in `server/database.js`
- [x] Build unified workspace endpoint (`GET /api/courses/:id/workspace`) returning course metadata, instructor profile, stream with threaded comments, assignments with submission states, course materials, and classmates roster
- [x] Add announcement comments API (`POST /api/announcements/:id/comments`, `DELETE /api/announcement-comments/:id`) with member/instructor/admin authorization
- [x] Add course materials API (`POST /api/courses/:id/materials`, `DELETE /api/materials/:id`) with topic grouping
- [x] Implement anchor database snapshot & restore lifecycle (`createAnchorDatabase`, `restoreAnchorDatabase`, `KEEP_DB_ON_START`, and graceful `SIGINT`/`SIGTERM`/`SIGHUP` reset)
- [x] Rework navigation shell into a collapsible sticky left sidebar (`236px` / `72px`) with mobile drawer support and custom `DropdownSelect` component
- [x] Build `ClassroomClassesGrid`, `ClassroomBannerArtwork`, `ClassroomWorkspace` (`Stream`, `Classwork`, `People`, `Grades` tabs + collapsible right utility sidebar), and `AssignmentDetailView` (`Instructions` & `Student Work` sub-tabs + file preview modal)
- [x] Complete final visual polish and consistency pass across all views in `src/main.jsx` and `src/styles.css`

---

## Backlog / Post-Release Ideas
- [ ] Add automated API integration tests (`node:test`) covering RBAC, enrollment concurrency, and upload cleanup
- [ ] Add server-side pagination for large course catalogs and submission tables
- [ ] Add CSV export for instructor course gradebooks
- [ ] Add optional email notification digest for upcoming assignment deadlines
