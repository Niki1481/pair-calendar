// offlineFetchPatch.jsx
// Extension layer: patches window.fetch (non-invasive)
// - caches successful GET JSON responses for notes endpoints
// - serves cached responses when offline / network fails
// - queues write operations (JSON-only) when offline and flushes when online

import { useEffect } from "react";
import { idbGet, idbSet } from "./idb.js";

const CACHE_PREFIX = "cache:";
const QUEUE_KEY = "queue:v1";

function isNotesGet(url) {
  return /\/api\/notes\/(month|day)\//.test(url);
}

function isWrite(url, method) {
  if (method === "POST" || method === "PUT" || method === "DELETE") {
    // Don't queue uploads (multipart) - too heavy/complex offline
    if (/\/api\/upload/.test(url)) return false;
    return /\/api\//.test(url);
  }
  return false;
}

async function readQueue() {
  return (await idbGet(QUEUE_KEY)) || [];
}

async function writeQueue(q) {
  await idbSet(QUEUE_KEY, q);
}

async function enqueue(op) {
  const q = await readQueue();
  q.push(op);
  await writeQueue(q);
}

async function flushQueue(originalFetch) {
  if (!navigator.onLine) return;

  const q = await readQueue();
  if (!q.length) return;

  const remaining = [];
  for (const op of q) {
    try {
      const res = await originalFetch(op.url, {
        method: op.method,
        headers: op.headers,
        body: op.body
      });
      if (!res.ok) throw new Error("BAD_STATUS");
    } catch {
      remaining.push(op);
      break;
    }
  }
  await writeQueue(remaining);
}

function safeJsonCloneHeaders(headers) {
  const out = {};
  try {
    if (headers && typeof headers.forEach === "function") {
      headers.forEach((v, k) => (out[k] = v));
    } else if (headers && typeof headers === "object") {
      for (const k of Object.keys(headers)) out[k] = headers[k];
    }
  } catch {}
  return out;
}

function makeJsonResponse(obj, status = 200) {
  const body = JSON.stringify(obj);
  return new Response(body, {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

export default function OfflineFetchPatch() {
  useEffect(() => {
    if (window.__pc_offline_patch_installed) return;
    window.__pc_offline_patch_installed = true;

    const originalFetch = window.fetch.bind(window);

    flushQueue(originalFetch).catch(() => {});
    window.addEventListener("online", () => flushQueue(originalFetch).catch(() => {}));

    window.fetch = async (input, init = {}) => {
      const url = typeof input === "string" ? input : (input?.url || "");
      const method = (init.method || "GET").toUpperCase();

      // 1) GET caching for notes endpoints
      if (method === "GET" && isNotesGet(url)) {
        try {
          const res = await originalFetch(input, init);
          if (res.ok) {
            const clone = res.clone();
            const data = await clone.json().catch(() => null);
            if (data) {
              await idbSet(CACHE_PREFIX + url, { at: Date.now(), data });
              return makeJsonResponse(data, 200);
            }
          }
          return res;
        } catch {
          const cached = await idbGet(CACHE_PREFIX + url);
          if (cached && cached.data) return makeJsonResponse(cached.data, 200);
          return makeJsonResponse({ error: "OFFLINE_NO_CACHE" }, 503);
        }
      }

      // 2) Writes: queue when offline or network fails
      if (isWrite(url, method)) {
        const body = init.body;
        const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

        if (isFormData) {
          if (!navigator.onLine) {
            return makeJsonResponse({ error: "OFFLINE_UPLOAD_NOT_SUPPORTED" }, 503);
          }
          return originalFetch(input, init);
        }

        if (navigator.onLine) {
          try {
            const res = await originalFetch(input, init);
            if (res.ok) flushQueue(originalFetch).catch(() => {});
            return res;
          } catch {
            // fallthrough
          }
        }

        const headers = safeJsonCloneHeaders(init.headers);
        await enqueue({
          url,
          method,
          headers,
          body: body ? body.toString() : null,
          queuedAt: Date.now()
        });

        return makeJsonResponse({ ok: true, queued: true }, 202);
      }

      return originalFetch(input, init);
    };

    return () => {};
  }, []);

  return null;
}
