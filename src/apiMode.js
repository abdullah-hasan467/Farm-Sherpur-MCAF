// Browser side of the farm REST API (server/api.js).
//   READ : after sign-in the whole farm is fetched from GET /api/snapshot (and again whenever somebody else saves — live events).
//   WRITE: every save / delete made anywhere in the admin is sent to the API in order (write queue); the server checks the role.
//   The browser database (Dexie) is only a fast cache of what the API returned, so every page keeps working exactly as before.
import { useEffect, useState } from "react";
import { db, publicData } from "./db";
import { MODS } from "../shared/modules";
import { apiOn, enableApi } from "./env";
import { toast } from "./toast";

const TOK = "apiTok";
export const apiState = { applying: false, rev: 0, user: null };
const say = (s) => window.dispatchEvent(new CustomEvent("farm-sync", { detail: s }));
const tok = () => sessionStorage.getItem(TOK) || "";

export async function http(method, path, body) {
  const r = await fetch("/api" + path, {
    method,
    cache: "no-store",
    headers: { "content-type": "application/json", ...(tok() ? { authorization: "Bearer " + tok() } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let j = null;
  try {
    j = await r.json();
  } catch {}
  if (!r.ok) {
    const e = new Error(j?.error || "HTTP " + r.status);
    e.status = r.status;
    throw e;
  }
  return j;
}
export async function pingApi() {
  try {
    const r = await fetch("/api/ping", { cache: "no-store" }),
      j = await r.json();
    if (j?.ok) enableApi();
  } catch {}
  return apiOn;
}
const setUser = (u) => {
  apiState.user = u;
  window.dispatchEvent(new Event("api-user"));
};
export const useApiUser = () => {
  const [u, set] = useState(apiState.user);
  useEffect(() => {
    const f = () => set(apiState.user ? { ...apiState.user } : null);
    window.addEventListener("api-user", f);
    return () => window.removeEventListener("api-user", f);
  }, []);
  return u;
};
export const myRole = () => {
  try {
    return JSON.parse(sessionStorage.getItem("sess"))?.role || "";
  } catch {
    return "";
  }
};

// ───────── read: API → browser cache
async function pull() {
  await flush();
  const s = await http("GET", "/snapshot");
  apiState.applying = true;
  try {
    for (const m of MODS) {
      await db[m.k].clear();
      const rows = s.tables?.[m.k] || [];
      if (rows.length) await db[m.k].bulkPut(rows);
    }
    await db.lists.clear();
    await db.lists.bulkPut(s.lists || []);
    await db.meta.put({ k: "settings", v: s.settings || {} });
  } finally {
    apiState.applying = false;
  }
  apiState.rev = s.rev;
  setUser(s.user);
  return s;
}
let pt = null;
const pullSoon = () => {
  clearTimeout(pt);
  pt = setTimeout(() => pull().catch(() => {}), 450);
};

// ───────── write: browser → API (ordered queue)
const Q = [];
let busy = false,
  needPull = false,
  dirtyPub = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const enqueue = (method, path, body) => {
  if (apiState.applying || !tok()) return;
  Q.push({ method, path, body });
  dirtyPub = true;
  say("saving");
  pump();
};
async function pump() {
  if (busy) return;
  busy = true;
  while (Q.length) {
    const op = Q[0];
    try {
      const j = await http(op.method, op.path, op.body);
      if (j?.rev) apiState.rev = Math.max(apiState.rev, j.rev);
      Q.shift();
    } catch (e) {
      if (!e.status) {
        say("error");
        await sleep(2500); // server unreachable: keep the change and try again
        continue;
      }
      Q.shift();
      if (e.status === 401) {
        toast("Your session ended — please sign in again", "err");
        sessionStorage.removeItem(TOK);
        sessionStorage.removeItem("sess");
        setTimeout(() => location.reload(), 1200);
      } else {
        toast("Not saved: " + e.message, "err");
        needPull = true; // put the screen back to what the server has
      }
    }
  }
  busy = false;
  if (dirtyPub && ["super", "admin"].includes(myRole())) {
    dirtyPub = false;
    http("PUT", "/public", await publicData()).catch(() => {});
  }
  say("saved");
  if (needPull) {
    needPull = false;
    pull().catch(() => {});
  }
}
async function flush() {
  for (let i = 0; i < 100 && (busy || Q.length); i++) await sleep(60);
}

// Dexie reports an update as "modifications" (keys can be dotted paths such as "v.themeAdmin.primary"); apply them to the old record
const applyMods = (old, mods) => {
  const n = JSON.parse(JSON.stringify(old));
  for (const [path, val] of Object.entries(mods)) {
    const parts = path.split(".");
    let c = n;
    for (let i = 0; i < parts.length - 1; i++) c = c[parts[i]] ??= {};
    const k = parts[parts.length - 1];
    val === undefined ? (Array.isArray(c) ? (c[k] = null) : delete c[k]) : (c[k] = JSON.parse(JSON.stringify(val)));
  }
  const tidy = (x) => (Array.isArray(x) ? x.filter((v) => v !== null).map(tidy) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, tidy(v)])) : x);
  return tidy(n);
};
// every write to the browser database is mirrored to the API (so Crud, sync rules, imports… all go through it)
let hooked = false;
function installHooks() {
  if (hooked) return;
  hooked = true;
  for (const m of MODS) {
    const t = db[m.k];
    t.hook("creating", (pk, o) => {
      enqueue("PUT", `/tables/${m.k}/${encodeURIComponent(o.rid ?? pk)}`, o);
    });
    t.hook("updating", (mods, pk, o) => {
      enqueue("PUT", `/tables/${m.k}/${encodeURIComponent(pk)}`, applyMods(o, mods));
    });
    t.hook("deleting", (pk) => {
      enqueue("DELETE", `/tables/${m.k}/${encodeURIComponent(pk)}`);
    });
  }
  const list = (row) => row && Array.isArray(row.v) && enqueue("PUT", `/lists/${encodeURIComponent(row.k)}`, { v: row.v });
  db.lists.hook("creating", (pk, o) => list(o));
  db.lists.hook("updating", (mods, pk, o) => list(applyMods(o, mods)));
  const sett = (row) => row?.k === "settings" && row.v && myRole() === "super" && enqueue("PUT", "/settings", row.v);
  db.meta.hook("creating", (pk, o) => sett(o));
  db.meta.hook("updating", (mods, pk, o) => pk === "settings" && sett(applyMods(o, mods)));
}

// ───────── live updates from other people
let es = null,
  poll = null;
function startLive() {
  stopLive();
  const open = async () => {
    try {
      const { ticket } = await http("POST", "/events/ticket"); // one-time ticket, so the sign-in token never appears in a URL
      es = new EventSource("/api/events?ticket=" + ticket);
      es.onmessage = (e) => {
        try {
          const d = JSON.parse(e.data);
          if (d.by && d.by === apiState.user?.u) return; // my own save is already on screen
          if (d.rev > apiState.rev || d.by) pullSoon();
        } catch {}
      };
      es.onerror = () => {
        es?.close();
        es = null;
        if (tok()) setTimeout(open, 4000);
      };
    } catch {
      if (tok()) setTimeout(open, 6000);
    }
  };
  open();
  poll = setInterval(() => !busy && !Q.length && pull().catch(() => {}), 90000);
}
function stopLive() {
  es?.close();
  es = null;
  clearInterval(poll);
}

// ───────── session
const wipe = async () => {
  apiState.applying = true;
  try {
    for (const m of MODS) await db[m.k].clear();
    await db.lists.clear();
    await db.meta.delete("settings");
  } finally {
    apiState.applying = false;
  }
};
const start = async () => {
  installHooks();
  await pull();
  startLive();
  if (["super", "admin"].includes(apiState.user?.role)) http("PUT", "/public", await publicData()).catch(() => {});
  say("saved");
};
export async function apiLogin(u, pw) {
  const j = await http("POST", "/auth/login", { u, pw });
  sessionStorage.setItem(TOK, j.token);
  sessionStorage.setItem("sess", JSON.stringify({ u: j.user.u, role: j.user.role, exp: Date.now() + 8 * 36e5 }));
  await start();
  return j.user;
}
export async function apiResume() {
  if (!apiOn || !tok()) return false;
  try {
    const me = await http("GET", "/auth/me");
    sessionStorage.setItem("sess", JSON.stringify({ u: me.user.u, role: me.user.role, exp: Date.now() + 8 * 36e5 }));
    await start();
    return true;
  } catch {
    sessionStorage.removeItem(TOK);
    sessionStorage.removeItem("sess");
    return false;
  }
}
export async function apiLogout() {
  await flush();
  try {
    await http("POST", "/auth/logout");
  } catch {}
  stopLive();
  sessionStorage.removeItem(TOK);
  sessionStorage.removeItem("sess");
  setUser(null);
  await wipe();
}
// public website data (no sign-in needed)
export const fetchPublic = () =>
  fetch("/api/public", { cache: "no-store" }).then((r) => (r.status === 200 ? r.json() : Promise.reject(new Error("none"))));
export const refreshMe = async () => setUser((await http("GET", "/auth/me")).user);
// role of the person signed in (works in API, local and hosted-portal modes)
export const roleNow = () => sessionStorage.getItem("studioR") || myRole();
export const ROLE_LABEL = { super: "Super Admin", admin: "Admin", user: "User" };
