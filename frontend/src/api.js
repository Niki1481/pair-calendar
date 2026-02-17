import { io } from "socket.io-client";

const API_BASE = (typeof __API_BASE__ !== "undefined" && __API_BASE__) ? __API_BASE__ : "";

function authHeaders() {
  const token = localStorage.getItem("pc_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function joinPair(code, name) {
  const res = await fetch(`${API_BASE}/api/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, name })
  });
  if (!res.ok) throw new Error("JOIN_FAILED");
  return await res.json();
}

export async function me() {
  const res = await fetch(`${API_BASE}/api/me`, { headers: { ...authHeaders() } });
  if (!res.ok) throw new Error("NO_AUTH");
  return await res.json();
}

export async function listMonth(ym) {
  const res = await fetch(`${API_BASE}/api/notes/month/${ym}`, { headers: { ...authHeaders() } });
  if (!res.ok) throw new Error("LIST_FAILED");
  return await res.json();
}

export async function listDay(day) {
  const res = await fetch(`${API_BASE}/api/notes/day/${day}`, { headers: { ...authHeaders() } });
  if (!res.ok) throw new Error("LIST_FAILED");
  return await res.json();
}

export async function createNote(note) {
  const res = await fetch(`${API_BASE}/api/notes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(note)
  });
  if (!res.ok) throw new Error("CREATE_FAILED");
  return await res.json();
}

export async function updateNote(id, patch) {
  const res = await fetch(`${API_BASE}/api/notes/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(patch)
  });
  if (!res.ok) throw new Error("UPDATE_FAILED");
  return await res.json();
}

export async function deleteNote(id) {
  const res = await fetch(`${API_BASE}/api/notes/${id}`, {
    method: "DELETE",
    headers: { ...authHeaders() }
  });
  if (!res.ok) throw new Error("DELETE_FAILED");
  return await res.json();
}

export async function moveNote(id, dir) {
  const res = await fetch(`${API_BASE}/api/notes/${id}/move`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ dir })
  });
  if (!res.ok) throw new Error("MOVE_FAILED");
  return await res.json();
}

export async function uploadPhoto(file) {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch(`${API_BASE}/api/upload`, {
    method: "POST",
    headers: { ...authHeaders() },
    body: fd
  });
  if (!res.ok) throw new Error("UPLOAD_FAILED");
  return await res.json();
}

export async function attachPhoto(noteId, photoPath) {
  const res = await fetch(`${API_BASE}/api/notes/${noteId}/photo`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ photoPath })
  });
  if (!res.ok) throw new Error("PHOTO_ATTACH_FAILED");
  return await res.json();
}

export async function getVapidPublicKey() {
  const res = await fetch(`${API_BASE}/api/push/public-key`);
  const j = await res.json();
  return j.publicKey;
}

export async function pushSubscribe(subscription) {
  const res = await fetch(`${API_BASE}/api/push/subscribe`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(subscription)
  });
  if (!res.ok) throw new Error("PUSH_SUB_FAILED");
  return await res.json();
}

export async function pushTest() {
  const res = await fetch(`${API_BASE}/api/push/test`, {
    method: "POST",
    headers: { ...authHeaders() }
  });
  if (!res.ok) throw new Error("PUSH_TEST_FAILED");
  return await res.json();
}

export function connectRealtime(onChanged) {
  const token = localStorage.getItem("pc_token");
  if (!token) return null;

  const socket = io(API_BASE, { transports: ["websocket", "polling"] });
  socket.on("connect", () => socket.emit("join", { token }));
  socket.on("note:changed", (payload) => onChanged?.(payload));
  return socket;
}
