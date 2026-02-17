const path = require("path");
const fs = require("fs");
const Database = require("better-sqlite3");

const DATA_DIR = process.env.DATA_DIR || "/data";
const SQLITE_PATH = process.env.SQLITE_PATH || path.join(DATA_DIR, "db", "app.db");

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

ensureDir(path.dirname(SQLITE_PATH));
const db = new Database(SQLITE_PATH);

db.exec(`
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS pairs (
  id TEXT PRIMARY KEY,
  invite_code TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  pair_id TEXT NOT NULL,
  name TEXT NOT NULL, -- "nikita" | "agnia"
  token TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(pair_id) REFERENCES pairs(id)
);

CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  pair_id TEXT NOT NULL,
  day TEXT NOT NULL, -- YYYY-MM-DD
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  author TEXT NOT NULL, -- "nikita" | "agnia"
  color TEXT NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0,
  photo_path TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(pair_id) REFERENCES pairs(id)
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  pair_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_sent_day TEXT,
  FOREIGN KEY(pair_id) REFERENCES pairs(id),
  FOREIGN KEY(member_id) REFERENCES members(id)
);

CREATE INDEX IF NOT EXISTS idx_notes_pair_day ON notes(pair_id, day);
CREATE INDEX IF NOT EXISTS idx_members_pair ON members(pair_id);
CREATE INDEX IF NOT EXISTS idx_push_pair ON push_subscriptions(pair_id);
`);

module.exports = { db, DATA_DIR };
