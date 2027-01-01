// রিয়েল-টাইম সহ-সম্পাদনা সার্ভিস (Hocuspocus/Yjs)। কোনো ডাটাবেস সরাসরি ধরে না — সব কিছু ব্যাকএন্ডের মাধ্যমে।
// env: BACKEND_URL, COLLAB_SERVICE_TOKEN, PORT, ALLOWED_ORIGINS (কমা দিয়ে; খালি = যেকোনো), COLLAB_MAX_WRITERS
import { Server } from "@hocuspocus/server";
import * as Y from "yjs";

const BACKEND = (process.env.BACKEND_URL || "http://backend:8000").replace(/\/$/, "");
const SERVICE_TOKEN = process.env.COLLAB_SERVICE_TOKEN || "";
const PORT = Number(process.env.PORT || 1234);
const ORIGINS = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
const MAX_WRITERS = Number(process.env.COLLAB_MAX_WRITERS || 10);

if (!SERVICE_TOKEN) {
  console.error("COLLAB_SERVICE_TOKEN সেট নেই — collab সার্ভিস চালু হবে না");
  process.exit(1);
}

const NAME_RE = /^article-(\d+)$/;
const articleId = (name) => {
  const m = NAME_RE.exec(name || "");
  return m ? Number(m[1]) : null;
};

const svcHeaders = { "X-Service-Token": SERVICE_TOKEN, "Content-Type": "application/json" };
const writers = new Map(); // documentName -> Set(socketId)
const seedLock = new Map(); // documentName -> socketId

async function api(path, opts = {}) {
  const res = await fetch(`${BACKEND}${path}`, opts);
  return res;
}

async function sendPresence(name) {
  const id = articleId(name);
  if (!id) return;
  const n = writers.get(name)?.size || 0;
  try {
    await api(`/api/v1/internal/collab/${id}/presence`, { method: "PUT", headers: svcHeaders, body: JSON.stringify({ writers: n }) });
  } catch (e) {
    console.error("presence ব্যর্থ", name, e.message);
  }
}

const server = new Server({
  name: "collab",
  debounce: 3000,
  maxDebounce: 10000,
  quiet: true,

  async onAuthenticate({ token, documentName, connectionConfig, requestHeaders, socketId }) {
    const id = articleId(documentName);
    if (!id) throw new Error("অবৈধ ডকুমেন্ট");
    if (ORIGINS.length) {
      const origin = requestHeaders?.get ? requestHeaders.get("origin") : requestHeaders?.origin;
      if (origin && !ORIGINS.includes(origin)) throw new Error("origin অনুমোদিত নয়");
    }
    if (!token) throw new Error("টোকেন নেই");
    const res = await api(`/api/v1/editorial/articles/${id}/collab-access`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error("অনুমতি নেই");
    const info = await res.json();
    if (!info.enabled) throw new Error("collab বন্ধ");
    let canWrite = !!info.can_write;
    if (canWrite) {
      const set = writers.get(documentName) || new Set();
      if (set.size >= MAX_WRITERS && !set.has(socketId)) {
        canWrite = false; // সর্বোচ্চ লেখক পূর্ণ — শুধু পড়া
      } else {
        set.add(socketId);
        writers.set(documentName, set);
        sendPresence(documentName);
      }
    }
    connectionConfig.readOnly = !canWrite;
    return { user: info.user, writer: canWrite };
  },

  async onLoadDocument({ document, documentName }) {
    const id = articleId(documentName);
    const res = await api(`/api/v1/internal/collab/${id}/state`, { headers: svcHeaders });
    if (res.ok) {
      const { state } = await res.json();
      if (state) Y.applyUpdate(document, Buffer.from(state, "base64"));
    }
    return document;
  },

  async onStoreDocument({ document, documentName }) {
    const id = articleId(documentName);
    const state = Buffer.from(Y.encodeStateAsUpdate(document)).toString("base64");
    const res = await api(`/api/v1/internal/collab/${id}/state`, { method: "PUT", headers: svcHeaders, body: JSON.stringify({ state }) });
    if (!res.ok) console.error("state সংরক্ষণ ব্যর্থ", documentName, res.status);
  },

  // seed-request: প্রথম অনুরোধকারী খালি ডকুমেন্টে লেখা বসানোর অনুমতি পায়
  async onStateless({ connection, documentName, payload, document }) {
    let msg;
    try { msg = JSON.parse(payload); } catch { return; }
    const sid = connection.socketId;
    if (msg.type === "seed-request") {
      const holder = seedLock.get(documentName);
      if (connection.readOnly) { connection.sendStateless(JSON.stringify({ type: "seed-denied" })); return; }
      if (!holder || holder === sid) {
        seedLock.set(documentName, sid);
        connection.sendStateless(JSON.stringify({ type: "seed-granted" }));
      } else {
        connection.sendStateless(JSON.stringify({ type: "seed-denied" }));
      }
    }
  },

  async onDisconnect({ documentName, socketId, context }) {
    if (seedLock.get(documentName) === socketId) seedLock.delete(documentName);
    const set = writers.get(documentName);
    if (set && set.delete(socketId)) {
      if (!set.size) writers.delete(documentName);
      sendPresence(documentName);
    }
  },
});

// হার্টবিট: সক্রিয় ডকুমেন্টের presence নবায়ন (ব্যাকএন্ডে ৯০ সেকেন্ড মেয়াদ)
setInterval(() => { for (const name of writers.keys()) sendPresence(name); }, 30000);

server.listen(PORT);
console.log(`collab সার্ভিস চালু: পোর্ট ${PORT}, ব্যাকএন্ড ${BACKEND}`);
