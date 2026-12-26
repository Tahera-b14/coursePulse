import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { seedDemoData } from "./seed-data.js";

const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data");
const databasePath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(directory, "courseflow.sqlite");
export const anchorDatabasePath = path.join(path.dirname(databasePath), "courseflow.anchor.sqlite");
fs.mkdirSync(path.dirname(databasePath), { recursive: true });
export const uploadsDirectory = path.join(path.dirname(databasePath), "uploads");
fs.mkdirSync(uploadsDirectory, { recursive: true });

export const db = new Database(databasePath);
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 5000");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('student', 'instructor', 'admin')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE COLLATE NOCASE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'Beginner',
    credits INTEGER NOT NULL DEFAULT 3 CHECK (credits BETWEEN 1 AND 12),
    capacity INTEGER NOT NULL DEFAULT 40 CHECK (capacity BETWEEN 1 AND 500),
    instructor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS enrollments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
    enrolled_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (student_id, course_id)
  );

  CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    due_date TEXT NOT NULL,
    max_points INTEGER NOT NULL DEFAULT 100 CHECK (max_points BETWEEN 1 AND 1000),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    assignment_id INTEGER NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    grade REAL,
    feedback TEXT,
    submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (assignment_id, student_id)
  );

  CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at TEXT
  );

  CREATE TABLE IF NOT EXISTS saved_courses (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, course_id)
  );

  CREATE TABLE IF NOT EXISTS profile_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC, id DESC)");

// Lightweight migrations for databases created before profile fields existed.
const userColumns = db.prepare("PRAGMA table_info(users)").all().map((column) => column.name);
if (!userColumns.includes("bio")) db.exec("ALTER TABLE users ADD COLUMN bio TEXT NOT NULL DEFAULT ''");
if (!userColumns.includes("phone")) db.exec("ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT ''");

const submissionColumns = db.prepare("PRAGMA table_info(submissions)").all().map((column) => column.name);
if (!submissionColumns.includes("file_key")) db.exec("ALTER TABLE submissions ADD COLUMN file_key TEXT");
if (!submissionColumns.includes("file_name")) db.exec("ALTER TABLE submissions ADD COLUMN file_name TEXT");
if (!submissionColumns.includes("file_size")) db.exec("ALTER TABLE submissions ADD COLUMN file_size INTEGER");

const assignmentColumns = db.prepare("PRAGMA table_info(assignments)").all().map((column) => column.name);
if (!assignmentColumns.includes("topic")) db.exec("ALTER TABLE assignments ADD COLUMN topic TEXT NOT NULL DEFAULT 'General'");

db.exec(`
  CREATE TABLE IF NOT EXISTS announcement_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    announcement_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (announcement_id) REFERENCES announcements(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS course_materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    resource_url TEXT NOT NULL DEFAULT '',
    topic TEXT NOT NULL DEFAULT 'General',
    created_by INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
  );
`);

const tablesClearOrder = [
  "announcement_comments",
  "course_materials",
  "notifications",
  "saved_courses",
  "profile_comments",
  "submissions",
  "assignments",
  "announcements",
  "enrollments",
  "courses",
  "users",
];

function clearUploadsDirectory(targetDir = uploadsDirectory) {
  if (!targetDir || !fs.existsSync(targetDir)) return;
  for (const entry of fs.readdirSync(targetDir, { withFileTypes: true })) {
    if (entry.name === ".gitkeep") continue;
    const entryPath = path.join(targetDir, entry.name);
    fs.rmSync(entryPath, { recursive: true, force: true });
  }
}

function getSchemaTables(schemaName) {
  return new Set(
    db.prepare(`SELECT name FROM "${schemaName}".sqlite_master WHERE type = 'table'`).all().map((row) => row.name)
  );
}

export function createAnchorDatabase() {
  const tmpAnchorPath = `${anchorDatabasePath}.tmp`;
  fs.rmSync(tmpAnchorPath, { force: true });
  db.pragma("wal_checkpoint(TRUNCATE)");
  const escapedTmp = tmpAnchorPath.replace(/'/g, "''");
  db.exec(`VACUUM main INTO '${escapedTmp}'`);
  fs.rmSync(anchorDatabasePath, { force: true });
  fs.renameSync(tmpAnchorPath, anchorDatabasePath);
}

export function restoreAnchorDatabase() {
  if (!fs.existsSync(anchorDatabasePath)) {
    seedDemoData(db, bcrypt, uploadsDirectory);
    clearUploadsDirectory(uploadsDirectory);
    createAnchorDatabase();
    return;
  }

  const escapedAnchor = anchorDatabasePath.replace(/'/g, "''");
  db.exec(`ATTACH DATABASE '${escapedAnchor}' AS anchor`);
  try {
    const restoreTx = db.transaction(() => {
      const mainTables = getSchemaTables("main");
      const anchorTables = getSchemaTables("anchor");

      for (const table of tablesClearOrder) {
        if (mainTables.has(table)) db.prepare(`DELETE FROM main."${table}"`).run();
      }
      if (mainTables.has("sqlite_sequence")) {
        db.prepare("DELETE FROM main.sqlite_sequence").run();
      }

      for (const table of [...tablesClearOrder].reverse()) {
        if (!mainTables.has(table) || !anchorTables.has(table)) continue;
        const mainCols = db.prepare(`PRAGMA main.table_info("${table}")`).all().map((c) => c.name);
        const anchorCols = new Set(db.prepare(`PRAGMA anchor.table_info("${table}")`).all().map((c) => c.name));
        const commonCols = mainCols.filter((col) => anchorCols.has(col)).map((col) => `"${col}"`);
        if (commonCols.length === 0) continue;
        const colList = commonCols.join(", ");
        db.prepare(`INSERT INTO main."${table}" (${colList}) SELECT ${colList} FROM anchor."${table}"`).run();
      }

      if (mainTables.has("sqlite_sequence") && anchorTables.has("sqlite_sequence")) {
        db.prepare("DELETE FROM main.sqlite_sequence").run();
        db.prepare("INSERT INTO main.sqlite_sequence (name, seq) SELECT name, seq FROM anchor.sqlite_sequence").run();
      }
    });
    restoreTx();
  } finally {
    db.exec("DETACH DATABASE anchor");
  }
  clearUploadsDirectory(uploadsDirectory);
}

const count = db.prepare("SELECT COUNT(*) AS total FROM users").get().total;
const isProductionStrict = process.env.NODE_ENV === "production" && process.env.SEED_DEMO_DATA !== "true";

if (!process.env.COURSEFLOW_SEED_SCRIPT) {
  if (isProductionStrict) {
    if (count === 0) {
      const email = process.env.BOOTSTRAP_ADMIN_EMAIL;
      const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
      if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          typeof password !== "string" || password.length < 12) {
        seedDemoData(db, bcrypt, uploadsDirectory);
      } else {
        db.prepare(`
          INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')
        `).run("coursePulse Admin", email.trim().toLowerCase(), bcrypt.hashSync(password, 12));
      }
    }
  } else if (process.env.KEEP_DB_ON_START !== "1") {
    restoreAnchorDatabase();
  }
}
