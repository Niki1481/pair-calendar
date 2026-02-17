const path = require("path");
const fs = require("fs");
const fastify = require("fastify")({ logger: false });
const cors = require("@fastify/cors");
const multipart = require("@fastify/multipart");
const { Server } = require("socket.io");
const { nanoid } = require("nanoid");
const webpush = require("web-push");

const { db, DATA_DIR } = require("./db");
const { authMiddleware } = require("./auth");
const { wishesFor } = require("./wishes");

const PORT = Number(process.env.PORT || 3000);
const BASE_URL = process.env.BASE_URL || "http://127.0.0.1";
const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || "";
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || "";

const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

fastify.register(cors, { origin: true });
fastify.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } });

fastify.get("/api/health", async () => ({ ok: true }));

fastify.get("/api/push/public-key", async () => ({ publicKey: VAPID_PUBLIC_KEY }));

fastify.post("/api/join", async (req, reply) => {
  const { code, name } = req.body || {};
  const safeName = (name || "").toLowerCase();
  if (!code || (safeName !== "nikita" && safeName !== "agnia")) {
    reply.code(400).send({ error: "BAD_INPUT" });
    return;
  }
  const pair = db.prepare("SELECT * FROM pairs WHERE invite_code=?").get(code);
  if (!pair) {
    reply.code(404).send({ error: "NO_PAIR" });
    return;
  }

  const memberId = "m_" + nanoid(10);
  const token = "t_" + nanoid(32);
  db.prepare("INSERT INTO members (id, pair_id, name, token, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(memberId, pair.id, safeName, token, new Date().toISOString());

  reply.send({ token, pairId: pair.id, memberId, name: safeName });
});

fastify.get("/api/me", { preHandler: authMiddleware }, async (req) => {
  return { member: { id: req.member.id, name: req.member.name }, pairId: req.member.pair_id };
});

fastify.get("/api/notes/month/:ym", { preHandler: authMiddleware }, async (req, reply) => {
  const ym = req.params.ym;
  if (!/^\d{4}-\d{2}$/.test(ym)) return reply.code(400).send({ error: "BAD_YM" });
  const pairId = req.member.pair_id;
  const from = ym + "-01";
  const to = ym + "-31";
  const rows = db.prepare(
    "SELECT * FROM notes WHERE pair_id=? AND day BETWEEN ? AND ? ORDER BY day ASC, order_index ASC"
  ).all(pairId, from, to);
  reply.send({ notes: rows });
});

fastify.get("/api/notes/day/:day", { preHandler: authMiddleware }, async (req, reply) => {
  const day = req.params.day;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return reply.code(400).send({ error: "BAD_DAY" });
  const pairId = req.member.pair_id;
  const rows = db.prepare(
    "SELECT * FROM notes WHERE pair_id=? AND day=? ORDER BY order_index ASC"
  ).all(pairId, day);
  reply.send({ notes: rows });
});

fastify.post("/api/notes", { preHandler: authMiddleware }, async (req, reply) => {
  const { day, title, description, author } = req.body || {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return reply.code(400).send({ error: "BAD_DAY" });

  const safeAuthor = (author || "").toLowerCase();
  if (safeAuthor !== "nikita" && safeAuthor !== "agnia") return reply.code(400).send({ error: "BAD_AUTHOR" });

  const safeTitle = (title ?? "").toString();
  const safeDesc = (description ?? "").toString();

  const color = safeAuthor === "nikita" ? "#2F6FED" : "#E85AA7";
  const pairId = req.member.pair_id;

  const maxOrder = db.prepare("SELECT COALESCE(MAX(order_index), -1) AS m FROM notes WHERE pair_id=? AND day=?")
    .get(pairId, day).m;
  const orderIndex = Number(maxOrder) + 1;

  const id = "n_" + nanoid(10);
  const ts = new Date().toISOString();
  db.prepare(
    "INSERT INTO notes (id, pair_id, day, title, description, author, color, order_index, photo_path, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)"
  ).run(id, pairId, day, safeTitle, safeDesc, safeAuthor, color, orderIndex, ts, ts);

  emitPair(pairId, "note:changed", { day });
  reply.send({ ok: true, id });
});

fastify.put("/api/notes/:id", { preHandler: authMiddleware }, async (req, reply) => {
  const id = req.params.id;
  const { title, description } = req.body || {};
  const pairId = req.member.pair_id;

  const note = db.prepare("SELECT * FROM notes WHERE id=? AND pair_id=?").get(id, pairId);
  if (!note) return reply.code(404).send({ error: "NO_NOTE" });

  const safeTitle = (title ?? "").toString();
  const safeDesc = (description ?? "").toString();
  db.prepare("UPDATE notes SET title=?, description=?, updated_at=? WHERE id=? AND pair_id=?")
    .run(safeTitle, safeDesc, new Date().toISOString(), id, pairId);

  emitPair(pairId, "note:changed", { day: note.day });
  reply.send({ ok: true });
});

fastify.delete("/api/notes/:id", { preHandler: authMiddleware }, async (req, reply) => {
  const id = req.params.id;
  const pairId = req.member.pair_id;

  const note = db.prepare("SELECT * FROM notes WHERE id=? AND pair_id=?").get(id, pairId);
  if (!note) return reply.code(404).send({ error: "NO_NOTE" });

  db.prepare("DELETE FROM notes WHERE id=? AND pair_id=?").run(id, pairId);

  emitPair(pairId, "note:changed", { day: note.day });
  reply.send({ ok: true });
});

fastify.post("/api/notes/:id/move", { preHandler: authMiddleware }, async (req, reply) => {
  const id = req.params.id;
  const { dir } = req.body || {};
  const pairId = req.member.pair_id;

  const note = db.prepare("SELECT * FROM notes WHERE id=? AND pair_id=?").get(id, pairId);
  if (!note) return reply.code(404).send({ error: "NO_NOTE" });

  const notes = db.prepare(
    "SELECT id, order_index FROM notes WHERE pair_id=? AND day=? ORDER BY order_index ASC"
  ).all(pairId, note.day);

  const idx = notes.findIndex(n => n.id === id);
  if (idx === -1) return reply.send({ ok: true });

  if (dir === "up" && idx > 0) {
    swapOrder(pairId, notes[idx], notes[idx - 1]);
  } else if (dir === "down" && idx < notes.length - 1) {
    swapOrder(pairId, notes[idx], notes[idx + 1]);
  }

  emitPair(pairId, "note:changed", { day: note.day });
  reply.send({ ok: true });
});

function swapOrder(pairId, a, b) {
  const tx = db.transaction(() => {
    db.prepare("UPDATE notes SET order_index=?, updated_at=? WHERE id=? AND pair_id=?")
      .run(b.order_index, new Date().toISOString(), a.id, pairId);
    db.prepare("UPDATE notes SET order_index=?, updated_at=? WHERE id=? AND pair_id=?")
      .run(a.order_index, new Date().toISOString(), b.id, pairId);
  });
  tx();
}

fastify.post("/api/upload", { preHandler: authMiddleware }, async (req, reply) => {
  const pairId = req.member.pair_id;
  const mp = await req.file();
  if (!mp) return reply.code(400).send({ error: "NO_FILE" });

  const ext = (mp.filename || "").split(".").pop().slice(0, 8);
  const fileName = `p_${pairId}_${Date.now()}_${nanoid(6)}.${ext || "bin"}`;
  const full = path.join(UPLOAD_DIR, fileName);

  await new Promise((resolve, reject) => {
    const ws = fs.createWriteStream(full);
    mp.file.pipe(ws);
    ws.on("finish", resolve);
    ws.on("error", reject);
  });

  reply.send({ ok: true, path: `/api/uploads/${fileName}` });
});

fastify.get("/api/uploads/:name", async (req, reply) => {
  const name = req.params.name;
  const full = path.join(UPLOAD_DIR, name);
  if (!fs.existsSync(full)) return reply.code(404).send("Not found");
  reply.send(fs.createReadStream(full));
});

fastify.post("/api/notes/:id/photo", { preHandler: authMiddleware }, async (req, reply) => {
  const id = req.params.id;
  const { photoPath } = req.body || {};
  const pairId = req.member.pair_id;

  const note = db.prepare("SELECT * FROM notes WHERE id=? AND pair_id=?").get(id, pairId);
  if (!note) return reply.code(404).send({ error: "NO_NOTE" });

  db.prepare("UPDATE notes SET photo_path=?, updated_at=? WHERE id=? AND pair_id=?")
    .run(photoPath || null, new Date().toISOString(), id, pairId);

  emitPair(pairId, "note:changed", { day: note.day });
  reply.send({ ok: true });
});

fastify.post("/api/push/subscribe", { preHandler: authMiddleware }, async (req, reply) => {
  const pairId = req.member.pair_id;
  const memberId = req.member.id;
  const sub = req.body || {};
  if (!sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
    return reply.code(400).send({ error: "BAD_SUB" });
  }
  const id = "ps_" + nanoid(10);

  const existing = db.prepare("SELECT * FROM push_subscriptions WHERE endpoint=?").get(sub.endpoint);
  if (existing) return reply.send({ ok: true });

  db.prepare(
    "INSERT INTO push_subscriptions (id, pair_id, member_id, endpoint, p256dh, auth, created_at, last_sent_day) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)"
  ).run(id, pairId, memberId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, new Date().toISOString());

  reply.send({ ok: true });
});

fastify.post("/api/push/test", { preHandler: authMiddleware }, async (req, reply) => {
  const pairId = req.member.pair_id;
  await sendPushToPair(pairId, "Тестовое уведомление", "Уведомления включены ✅");
  reply.send({ ok: true });
});

let io;
function emitPair(pairId, event, payload) {
  if (!io) return;
  io.to("pair:" + pairId).emit(event, payload);
}

async function sendPushToPair(pairId, title, body) {
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return;

  webpush.setVapidDetails(
    BASE_URL,
    VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY
  );

  const subs = db.prepare("SELECT * FROM push_subscriptions WHERE pair_id=?").all(pairId);
  const payload = JSON.stringify({ title, body });

  for (const s of subs) {
    const subscription = {
      endpoint: s.endpoint,
      keys: { p256dh: s.p256dh, auth: s.auth }
    };
    try {
      await webpush.sendNotification(subscription, payload);
    } catch (e) {}
  }
}

function todayYYYYMMDD(tzOffsetMinutes = 0) {
  const d = new Date(Date.now() + tzOffsetMinutes * 60000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const MOSCOW_OFFSET = 180;

async function tickDailyPush() {
  const d = new Date(Date.now() + MOSCOW_OFFSET * 60000);
  const hh = d.getUTCHours();
  const mm = d.getUTCMinutes();
  const day = todayYYYYMMDD(MOSCOW_OFFSET);

  if (hh === 9 && mm === 0) {
    const pairs = db.prepare("SELECT id FROM pairs").all();
    for (const p of pairs) {
      const already = db.prepare(
        "SELECT 1 FROM push_subscriptions WHERE pair_id=? AND last_sent_day=? LIMIT 1"
      ).get(p.id, day);

      if (already) continue;

      const w = wishesFor(day);
      let body = `Никите: ${w.nikita}\nАгнии: ${w.agnia}`;

      if (day.slice(5) === "03-23") {
        body = body + "\n\n🎂 С ДНЁМ РОЖДЕНИЯ, АГНИЯ!";
      }

      await sendPushToPair(p.id, "Пожелания на сегодня", body);

      db.prepare("UPDATE push_subscriptions SET last_sent_day=? WHERE pair_id=?").run(day, p.id);
    }
  }
}

async function start() {
  await fastify.listen({ port: PORT, host: "0.0.0.0" });

  io = new Server(fastify.server, {
    cors: { origin: true, methods: ["GET", "POST"] }
  });

  io.on("connection", (socket) => {
    socket.on("join", ({ token }) => {
      const member = db.prepare("SELECT * FROM members WHERE token=?").get(token);
      if (!member) return;
      socket.join("pair:" + member.pair_id);
      socket.emit("joined", { pairId: member.pair_id, memberName: member.name });
    });
  });

  setInterval(() => {
    tickDailyPush().catch(() => {});
  }, 60 * 1000);
}

start().catch((e) => {
  console.error(e);
  process.exit(1);
});
