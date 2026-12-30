# AI Agent & Developer Guidelines (`agent.md`)

This document defines the architecture, conventions, workflow, and guardrails for AI coding agents and contributors working on **coursePulse** (`student-course-management-js`). Read this file and `Plan.md` before making changes to the codebase.

---

## 1. Project Overview

- **Project Name:** coursePulse — University Course & Learning Management System (LMS)
- **Package Name:** `student-course-management-js` (ESM, `"type": "module"`)
- **Authors:** Tanvir Rahman Rahi (`242-112-011`), Mst Tahera Begum Tahi (`242-112-019`)
- **Core Purpose:** Provide a fast, distraction-free full-stack web portal for **Students**, **Instructors**, and **Administrators** to manage course catalogs, enrollments, classroom workspaces, assignments, homework file submissions, grading, announcements, notifications, and user accounts.

---

## 2. AI Workflow Protocol

All development work in this repository follows a 4-file workflow stored in the project root:

1. **`agent.md`** *(this file)* — Consult first for project architecture, stack constraints, commands, and coding rules.
2. **`Plan.md`** — Reference for system design, schema definitions, REST API contracts, and phased milestones. Update if architectural decisions change.
3. **`task.md`** — Pick tasks from the active phase, execute incrementally, and mark completed items `[x]` as soon as they are verified.
4. **`tracker.md`** — Record completed milestones, technical decisions, bugs resolved, and session status after each working block.

Never implement undocumented schema changes or new routes without reflecting them in `Plan.md`, `task.md`, and `tracker.md`.

---

## 3. Tech Stack & Architecture

| Layer | Technology | Entry / Location |
| :--- | :--- | :--- |
| **Frontend** | React 19 + Vite 7 SPA (hash-based routing) | `src/main.jsx`, `index.html` |
| **Styling** | Custom Vanilla CSS Design System (no UI frameworks) | `src/styles.css` |
| **Backend** | Node.js (v18+) + Express 5 REST API | `server/index.js` |
| **Database** | SQLite via `better-sqlite3` (WAL mode, FK enforced) | `server/database.js` → `data/courseflow.sqlite` |
| **Authentication** | JWT (`jsonwebtoken`, 7-day expiry) in `httpOnly` cookie (`courseflow_session`) + `bcryptjs` (cost 12) | `server/index.js` |
| **File Uploads** | `multer` stored under `data/uploads/` (UUID keys, 10 MB max) | `server/index.js` |
| **Seeding** | Transactional Bangladesh university demo dataset + backup | `server/seed.js`, `server/seed-data.js` |
| **CI/CD** | GitHub Actions FTP deploy + Render Node production server | `.github/workflows/deploy.yml` |

### Repository Layout

```text
coursePulse/
├── agent.md                      # AI agent & developer instructions
├── Plan.md                       # System architecture & phased implementation plan
├── task.md                       # Granular phased task checklist
├── tracker.md                    # Progress log, bug resolutions, and change history
├── README.md                     # Public documentation & setup guide
├── index.html                    # SPA HTML shell
├── package.json                  # Scripts and dependencies
├── vite.config.js                # Vite dev server (:5173) + /api proxy (:5000)
├── .env.example                  # Environment variable template
├── .github/workflows/deploy.yml  # Automated Vite build & FTP deploy workflow
├── public/                       # Static brand assets and credits stickers
├── data/                         # Runtime SQLite DB, anchor snapshot, and uploads/
├── server/
│   ├── database.js               # Schema init, migrations, anchor snapshot/restore
│   ├── index.js                  # Express 5 API, middleware, static prod serving
│   ├── seed.js                   # Safe CLI reseed script with automatic DB backup
│   └── seed-data.js              # Curated demo data generator (50 students, 5 teachers, 20 courses)
└── src/
    ├── main.jsx                  # React SPA, routing, API helper, pages, modals, Classroom Workspace
    └── styles.css                # Design tokens, responsive sidebar, cards, modals, classroom layout
```

---

## 4. Development Commands

```bash
# Run Express API (port 5000, node --watch) + Vite dev server (port 5173) together
npm run dev

# Run backend or frontend individually
npm run dev:api
npm run dev:web

# Seed / reset demo database (backs up existing SQLite DB & uploads first)
npm run seed

# Production build & start
npm run build
npm start
```

### Environment Variables (`.env`)

| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `PORT` | Express API listening port | `5000` |
| `JWT_SECRET` | HMAC signing secret for `courseflow_session` JWTs | Fallback in non-strict/demo mode |
| `NODE_ENV` | `development` or `production` (enables static `dist/` serving & `secure` cookies) | `development` |
| `DATABASE_PATH` | Path to SQLite database file | `data/courseflow.sqlite` |
| `BOOTSTRAP_ADMIN_EMAIL` | Optional initial admin email in strict production mode | *(unset)* |
| `BOOTSTRAP_ADMIN_PASSWORD` | Optional initial admin password (min 12 chars) in strict production mode | *(unset)* |
| `SEED_DEMO_DATA` | Set `true` to permit demo dataset seeding in production | *(unset)* |
| `KEEP_DB_ON_START` | Set `1` to skip restoring `courseflow.anchor.sqlite` on dev server start | *(unset)* |

---

## 5. Engineering & Security Rules

Agents MUST enforce the following rules across all edits:

### Database & Data Integrity
1. **Parameterized Queries Only:** Always use `better-sqlite3` prepared statements with `?` placeholders. Never concatenate user input into SQL strings.
2. **Foreign Keys & WAL Mode:** Keep `PRAGMA journal_mode = WAL`, `PRAGMA busy_timeout = 5000`, and `PRAGMA foreign_keys = ON` active in `server/database.js`.
3. **Atomic Concurrency Control:** Wrap seat-capacity checks and enrollment inserts inside `db.transaction(...)` so concurrent students cannot exceed `courses.capacity`.
4. **Lightweight Forward Migrations:** When adding columns to existing tables (such as `users.bio`, `users.phone`, `submissions.file_*`, or `assignments.topic`), inspect `PRAGMA table_info(<table>)` before issuing `ALTER TABLE` so existing SQLite files upgrade cleanly without data loss.
5. **Anchor Database Hygiene:** Keep `tablesClearOrder` in `server/database.js` updated in strict child-before-parent foreign-key order whenever new tables are added.

### Authentication & Authorization (RBAC)
6. **Cookie-Based Sessions:** Store JWTs only in `httpOnly`, `sameSite: "lax"` cookies (`secure: true` in production). Never expose tokens to `localStorage`.
7. **Graceful Token Expiry:** If JWT verification throws `JsonWebTokenError` or `TokenExpiredError`, clear `courseflow_session` and return HTTP `401` cleanly.
8. **Role & Ownership Guards:**
   - Guard all authenticated routes with `requireAuth`.
   - Restrict role-specific endpoints with `requireRole("student")`, `requireRole("instructor", "admin")`, or `requireRole("admin")`.
   - Verify resource ownership with `canManageCourse(req, course)` (admin or assigned `instructor_id`) and enrollment checks for student classroom access.
9. **Admin Safeguards:** Prevent administrators from deleting their own account, and enforce `ON DELETE RESTRICT` on `courses.instructor_id` so instructors owning active courses cannot be deleted or demoted without reassigning courses first.

### File Uploads & Downloads
10. **Strict Upload Validation:** Restrict homework attachments via `multer` to 1 file, max 10 MB, and allowlisted extensions (`.pdf`, `.doc`, `.docx`, `.odt`, `.rtf`, `.txt`, `.md`, `.csv`, `.png`, `.jpg`, `.jpeg`, `.webp`). Store files on disk with random UUID filenames (`file_key`), never original user filenames.
11. **Zero Orphaned Files:** If submission validation fails after Multer writes a temporary file, delete the temp file immediately. Also purge associated files on disk when withdrawing submissions, deleting assignments/courses, or deleting users, and run `cleanupOrphanedUploads()` on server boot.
12. **Safe Downloads:** Verify authorization (owner student, course instructor, or admin) before streaming any file from `/api/submissions/:id/file`, and set `X-Content-Type-Options: nosniff` alongside sanitized `Content-Disposition`.

### Frontend & Design System
13. **Zero Heavy UI Libraries:** Do not install Tailwind, Bootstrap, MUI, Chakra, or external router packages. Keep routing in `parseRoute` (`window.location.hash`) and styling in `src/styles.css`.
14. **Design Tokens & Accessibility:** Use existing CSS variables (`--ink`, `--muted`, `--line`, `--brand`, `--brand-dark`, `--paper`, `--display`), preserve visible `:focus-visible` outlines, support `Escape` key dismissal on modals/dropdowns, and maintain responsive mobile/tablet/desktop layouts.
15. **Consistent API Client:** Route all frontend HTTP calls through the shared `api()` helper in `src/main.jsx` with `credentials: "same-origin"` and clear toast error feedback via `notify()`.

---

## 6. Definition of Done

Before checking off a task in `task.md`:
- `npm run build` completes without errors.
- Backend starts cleanly (`npm run dev:api` / `npm start`) and `/api/health` responds `{ "status": "ok" }`.
- Affected flows are verified across all relevant roles (`student`, `instructor`, `admin`) including unauthorized/edge-case paths.
- No orphaned temporary files, broken foreign keys, or unhandled promise rejections occur.
- `task.md` and `tracker.md` reflect the completed work.
