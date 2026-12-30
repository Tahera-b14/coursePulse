# Project Progress Tracker (`tracker.md`)

**Project:** coursePulse (`student-course-management-js`)  
**Current Version:** `1.0.10`  
**Overall Status:** Completed (6 / 6 Phases Delivered)

---

## 1. Phase Status Summary

| Phase | Scope | Window | Status | Key Outcome |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 1** | Scaffold, SQLite DB & JWT Cookie Auth | 2026-10-23 | **Done** | Full-stack dev server, `users` schema, bcrypt + `httpOnly` JWT sessions, auth UI |
| **Phase 2** | Course Catalog, Seeding & Atomic Enrollment | 2026-10-23 – 2026-10-24 | **Done** | Searchable catalog, 50-student / 20-course seed script, transactional enrollment, student dashboard |
| **Phase 3** | Assignments, File Uploads, Grading & GPA | 2026-10-24 – 2026-10-27 | **Done** | Multer 10 MB homework uploads, secure download, instructor grading UI, student GPA view |
| **Phase 4** | Announcements, Notifications, Wishlist & Profiles | 2026-10-28 – 2026-10-29 | **Done** | Automated notification triggers, bell dropdown, saved courses, people directory & profile comments |
| **Phase 5** | Admin Governance, Docs & Deployment | 2026-10-29 – 2026-11-13 | **Done** | Admin analytics/provisioning/safeguards, full `README.md`, Render live hosting & GitHub Actions |
| **Phase 6** | Classroom Workspace & Full UI Overhaul | 2026-12-04 – 2026-12-26 | **Done** | Collapsible sidebar shell, Stream/Classwork/People/Grades workspace, materials, comments & anchor DB reset |

---

## 2. Chronological Development Log

### 2026-10-23 — Project Kickoff, Database & Authentication
- Bootstrapped repository scaffold (`package.json`, `vite.config.js`, `index.html`, `src/main.jsx`, `src/styles.css`, `server/index.js`, `server/database.js`).
- Configured SQLite (`better-sqlite3`) with WAL journaling and `users` schema.
- Implemented JWT `httpOnly` cookie session backend (`/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`) and matching frontend Login/Register views.
- Hardened expired JWT cookie handling on both client and server (`07d1242`).
- Added `courses` table schema in `server/database.js`.

### 2026-10-24 — Course Catalog, Enrollment Engine & Assignment Foundations
- Implemented Course Catalog REST endpoints (`/api/courses`, `/api/courses/:id`) and built `server/seed-data.js` + `server/seed.js` with curated Bangladesh university data (1 admin, 5 instructors, 50 students, 20 courses).
- Built Courses Catalog page with instant search, category filter pills, and interactive `CourseDetailModal`; added search query sanitization and missing-description fallback (`e583590`).
- Added `enrollments` schema, enroll/drop APIs, frontend enrollment cards, and `StudentDashboard`.
- Fixed potential over-enrollment concurrency issue by wrapping seat checks and enrollment inserts in a SQLite transaction (`237e9e5`).
- Added `assignments` and `submissions` schemas (including `file_key`, `file_name`, `file_size`), instructor dashboard & course/assignment management UI, and Multer homework upload + withdrawal endpoints.
- Added immediate temporary upload deletion when submission validation fails (`336ebd6`).

### 2026-10-27 — Submissions UI, Grading Workflow & Student GPA
- Completed student assignment submission & file attachment UI (`0751c4d`).
- Implemented instructor submissions review API and authorized file download endpoint (`/api/submissions/:id/file`) with `nosniff` protection (`7082fb1`).
- Built instructor grading interface with numeric score validation and written feedback (`93f0ab1`).
- Built `/api/grades` and Student `GradesPage` with per-course totals and weighted GPA progress breakdown (`f814378`).

### 2026-10-28 — Announcements & Event-Driven Notifications
- Added `announcements` schema, API endpoints, and course announcement feed UI (`797f77d`).
- Added `notifications` schema with `idx_notifications_user_created` index and automatic notification dispatch on new announcements and roster updates (`5133978`).

### 2026-10-29 — Community Features, Admin Panel, Docs & Production Prep
- Fixed unread notification badge synchronization and cleaned up polling intervals on unmount (`8b869b8`); completed `NotificationsMenu` interactive bell dropdown (`8daa08f`).
- Implemented `saved_courses` wishlist schema, API, and `SavedCoursesPage` (`647e0ae`).
- Implemented `PeoplePage` directory, `ProfilePage` (including bio/phone editing and password change), and `profile_comments` moderation (`8c80088`, `dd6b760`).
- Completed `AdminDashboard` with platform analytics, user provisioning, role management, deletion safeguards, and roster management (`20904ea`).
- Overhauled `README.md` with architecture diagrams, workflows, schema, and API docs (`46f55c2`, `ce65b9a`), and adjusted server config for production hosting (`11f8036`).

### 2026-10-31 – 2026-11-13 — Polish & Deployment Automation
- Updated README logo rendering (`83c371e`) and refined `CreditsPage` team easter eggs (`d346131`).
- Added `.github/workflows/deploy.yml` for automated Vite builds and FTP sync (`2d0179a`).
- Verified live Render deployment (`coursepulse-v586.onrender.com`) and added live site badge to `README.md` (`f40aae4`).

### 2026-12-04 — UI Architecture Refactor & Classroom Workspace Backend
- Cleaned up legacy UI traits and prepared layout for collapsible sidebar rework (`788124a`).
- Extended SQLite schema with `assignments.topic`, `announcement_comments`, and `course_materials`.
- Added `/api/courses/:id/workspace`, `/api/announcements/:id/comments`, `/api/announcement-comments/:id`, `/api/courses/:id/materials`, and `/api/materials/:id`.
- Captured clean classroom workspace snapshot prior to final visual redesign (`c8b8138`).

### 2026-12-26 — Full Classroom Workspace & UI Overhaul
- Completed full UI overhaul across `src/main.jsx` and `src/styles.css`: collapsible sticky sidebar (`236px` / `72px`), `ClassroomClassesGrid`, themed `ClassroomBannerArtwork`, 4-tab `ClassroomWorkspace` (`Stream`, `Classwork`, `People`, `Grades`) with collapsible right sidebar, `AssignmentDetailView` (`Instructions` & `Student Work`), and inline file preview modal (`6a3f1f5`).
- Added `courseflow.anchor.sqlite` snapshot and automatic restore mechanism (`createAnchorDatabase`, `restoreAnchorDatabase`, shutdown handlers) in `server/database.js`, `server/seed.js`, and `server/index.js` for clean demo resets.

---

## 3. Issues, Bugs & Resolutions

| Date | Issue / Risk | Root Cause | Resolution | Reference |
| :--- | :--- | :--- | :--- | :--- |
| 2026-10-23 | Stale or expired JWT cookie caused repeated auth failures | Invalid tokens stayed set in browser cookies | Clear `courseflow_session` on `JsonWebTokenError` / `TokenExpiredError` and reset client auth state cleanly | `07d1242` |
| 2026-10-24 | Catalog search failed or acted inconsistently on empty/special input | Unsanitized query whitespace and courses with missing descriptions | Normalized/sanitized query tokens and guarded null descriptions in `matchesCourseQuery` | `e583590` |
| 2026-10-24 | Concurrent enrollments could exceed course seat capacity | Separate `SELECT COUNT(*)` and `INSERT` statements allowed a race window | Combined capacity check and enrollment insert into an atomic `db.transaction(...)` | `237e9e5` |
| 2026-10-24 | Failed homework submissions left orphan files in `data/uploads/` | Multer wrote incoming files before route validation rejected invalid payloads | Added explicit `fs.unlinkSync` cleanup on validation failure + `cleanupOrphanedUploads()` at boot | `336ebd6` |
| 2026-10-29 | Notification badge drifted or leaked timers across session changes | Polling interval was not consistently cleared and unread count desynced after bulk read | Synchronized unread badge state with read/read-all mutations and cleared interval on unmount | `8b869b8` |
| 2026-12-04 | Sidebar and classroom navigation felt cramped across viewports | Top-bar-only navigation struggled with multi-tab course workspace density | Migrated to collapsible sticky sidebar shell + dedicated 4-tab `ClassroomWorkspace` | `788124a`, `6a3f1f5` |

---

## 4. Key Architectural Decisions Log

- **Zero UI Framework Policy:** Committed to pure Vanilla CSS design tokens (`src/styles.css`) instead of Tailwind/MUI to keep bundle size small, typography cohesive (`DM Sans` + `Manrope`), and layout customization effortless.
- **SQLite WAL + Lightweight PRAGMA Migrations:** Selected `better-sqlite3` for zero-config reliability and fast synchronous transactions; used `PRAGMA table_info(...)` guards so new columns (`bio`, `phone`, `file_*`, `topic`) migrate existing databases safely in place.
- **Anchor Snapshot Reset for Demos:** Added `courseflow.anchor.sqlite` (`VACUUM INTO` / `ATTACH DATABASE` restore) so local/demo environments always start cleanly unless `KEEP_DB_ON_START=1` or strict production mode is active.
- **Unified Classroom Workspace Endpoint:** Consolidated course detail, instructor info, announcement stream + comments, topic-grouped assignments, study materials, and classmate roster into `GET /api/courses/:id/workspace` to eliminate request waterfalls when opening a class.

---

## 5. Final Verification Checklist

- [x] `npm run build` compiles cleanly with Vite 7 into `dist/`
- [x] Express 5 serves `/api/*` and falls back to `dist/index.html` in production mode
- [x] Student, Instructor, and Admin role boundaries enforced across all 50 `/api` endpoints
- [x] Atomic seat-capacity enforcement verified under concurrent enrollment attempts
- [x] File upload limits (10 MB), extension allowlist, `nosniff` downloads, and orphan cleanup verified
- [x] Anchor snapshot creation (`npm run seed`) and graceful server restore verified
