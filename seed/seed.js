/**
 * Seed script:
 * - ensures DB schema exists
 * - creates ONE pair if none exists
 * - prints invite code + invite link
 *
 * IMPORTANT:
 * - does NOT create any notes
 * - everything remains empty until user action
 */
const path = require("path");
const fs = require("fs");
const Database = require("better-sqlite3");

const DATA_DIR = process.env.DATA_DIR || "/data";
const SQLITE_PATH = process.env.SQLITE_PATH || path.join(DATA_DIR, "db", "app.db");
const BASE_URL = process.env.BASE_URL || "http://127.0.0.1";
const INVITE_SEED = process.env.INVITE_SEED || "seed";

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function nowIso() {
  return new Date().toISOString();
}

function makeInviteCode() {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const seed = INVITE_SEED.slice(0, 4).toUpperCase();
  return `${seed}${rand}`;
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
  color TEXT NOT NULL,  -- "#..."
  order_index INTEGER NOT NULL DEFAULT 0,
  photo_path TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY(pair_id) REFERENCES pairs(id)
);

CREATE INDEX IF NOT EXISTS idx_notes_pair_day ON notes(pair_id, day);
CREATE INDEX IF NOT EXISTS idx_members_pair ON members(pair_id);
`);

const getPair = db.prepare("SELECT * FROM pairs LIMIT 1");
let pair = getPair.get();

if (!pair) {
  const pairId = `pair_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const inviteCode = makeInviteCode();
  db.prepare("INSERT INTO pairs (id, invite_code, created_at) VALUES (?, ?, ?)").run(pairId, inviteCode, nowIso());
  pair = getPair.get();
}

const inviteLink = `${BASE_URL}/#/join?code=${encodeURIComponent(pair.invite_code)}`;

console.log("===============================================");
console.log("PAIR READY");
console.log("Invite code:", pair.invite_code);
console.log("Invite link:", inviteLink);
console.log("Дальше: откройте приложение → введите invite code → выберите Никита/Агния.");
console.log("===============================================");
