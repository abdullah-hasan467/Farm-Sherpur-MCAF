// Farm REST API — the single source of truth for every admin page and the public website.
//   • JSON files in ./data (farm-data.json, users.json, authlog.json, public-data.json) — Git/VS Code friendly, no database to install
//   • Accounts with 3 roles:  super (everything)  ·  admin (records + delete + publish)  ·  user (view + add/edit, no delete)
//   • Every request is checked here, whatever the browser claims.
// Mounted by `npm run dev` (server/dev.js) and by `npm start` (server/index.js).
import express from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { MODS } from "../shared/modules.js";
import { cleanMedia } from "../shared/media.js";

export const ROLES = ["super", "admin", "user"];
const M = Object.fromEntries(MODS.map((m) => [m.k, m]));
const IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : v == null ? "" : String(v).slice(0, n));
const num = (v) => (v === "" || v == null || isNaN(+v) ? "" : +v);
// whitelist + sanitise one record by its module definition (computed fields are never stored)
const clean = (m, a) => ({
  rid: str(a.rid, 60),
  ...Object.fromEntries(
    m.f
      .filter((f) => f.t !== "c")
      .map((f) => {
        const v = a[f.k];
        return [
          f.k,
          f.t === "n"
            ? num(v)
            : f.t === "b"
              ? !!v
              : f.t === "i"
                ? Array.isArray(v)
                  ? v.filter((x) => typeof x === "string" && x.length < 1.5e6 && IMG.test(x)).slice(0, 3)
                  : []
                : f.t === "j"
                  ? cleanMedia(v)
                  : str(v, f.mx || (f.t === "a" ? 6000 : 300)),
        ];
      }),
  ),
});
const hash = (pw, salt) =>
  crypto.pbkdf2Sync(pw, Buffer.from(salt, "base64"), 210000, 32, "sha256").toString("base64"); // same scheme as the original browser login
const same = (a, b) => {
  a = Buffer.from(String(a));
  b = Buffer.from(String(b));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
export const makeUser = (u, pw, role) => {
  const salt = crypto.randomBytes(16);
  return { u, role, salt: salt.toString("base64"), h: hash(pw, salt.toString("base64")), created: new Date().toISOString() };
};
const NAME = /^[A-Za-z0-9._-]{3,40}$/;
const COMMON = ["password", "12345678", "123456789", "qwertyui", "iloveyou", "admin123", "welcome1", "password1", "11111111", "abc12345"];
// returns "" when the password is acceptable
export const checkPw = (pw, u = "") =>
  pw.length < 8
    ? "Password must be at least 8 characters"
    : !/[A-Za-z]/.test(pw) || !/\d/.test(pw)
      ? "Password must contain letters and numbers"
      : u && pw.toLowerCase().includes(String(u).toLowerCase())
        ? "Password must not contain the username"
        : COMMON.includes(pw.toLowerCase())
          ? "That password is too common"
          : "";

// ───────────────────────── file store ─────────────────────────
export function createStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const P = (f) => path.join(dir, f),
    rd = (f, d) => {
      try {
        return JSON.parse(fs.readFileSync(P(f), "utf8"));
      } catch {
        return d;
      }
    },
    wr = (f, d) => {
      fs.writeFileSync(P(f) + ".tmp", JSON.stringify(d, null, 2) + "\n", { mode: 0o600 });
      fs.renameSync(P(f) + ".tmp", P(f));
    };
  const farm = rd("farm-data.json", null) || { version: 1, rev: "", tables: {}, lists: [], settings: {} };
  farm.tables ||= {};
  farm.lists ||= [];
  farm.settings ||= {};
  for (const m of MODS) farm.tables[m.k] ||= [];
  let users = rd("users.json", null);
  if (!users) {
    // first start: take the accounts the project already has (data/team.json) so existing passwords keep working
    users = (rd("team.json", []) || []).map((t) => ({ u: t.u, role: ROLES.includes(t.role) ? t.role : "admin", salt: t.salt, h: t.h, created: new Date().toISOString() }));
    if (users.length) wr("users.json", users);
  }
  let log = rd("authlog.json", []),
    secret = "";
  try {
    secret = fs.readFileSync(P("api-secret.txt"), "utf8").trim();
  } catch {}
  if (secret.length < 32) {
    secret = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(P("api-secret.txt"), secret + "\n", { mode: 0o600 });
  }
  let seq = Date.now(),
    timer = null,
    dirty = false;
  const listeners = new Set();
  const flush = () => {
    timer = null;
    if (!dirty) return;
    dirty = false;
    farm.rev = new Date().toISOString();
    wr("farm-data.json", farm);
  };
  return {
    dir,
    farm,
    secret,
    get users() {
      return users;
    },
    get log() {
      return log;
    },
    get rev() {
      return seq;
    },
    commit(by) {
      seq++;
      dirty = true;
      clearTimeout(timer);
      timer = setTimeout(flush, 250);
      listeners.forEach((f) => f({ rev: seq, by }));
      return seq;
    },
    flush,
    saveUsers() {
      wr("users.json", users);
      // keep the hosted-portal login list (data/team.json) in step; plain "user" accounts are not part of the portal
      wr("team.json", users.filter((x) => x.role !== "user").map(({ u, role, salt, h }) => ({ u, role, salt, h })));
    },
    addLog(e) {
      log = [e, ...log].slice(0, 2000);
      wr("authlog.json", log);
    },
    clearLog() {
      log = [];
      wr("authlog.json", log);
    },
    on: (f) => (listeners.add(f), () => listeners.delete(f)),
    pub: () => rd("public-data.json", null),
    setPub: (d) => wr("public-data.json", d),
  };
}

// ───────────────────────── router ─────────────────────────
export function createApi({ dir, env = {} }) {
  const st = createStore(dir),
    r = express.Router(),
    secret = env.SESSION_SECRET || st.secret;
  const sign = (o) => {
    const p = Buffer.from(JSON.stringify(o)).toString("base64url");
    return p + "." + crypto.createHmac("sha256", secret).update(p).digest("base64url");
  };
  const verify = (t) => {
    const [p, s] = String(t || "").split(".");
    if (!p || !s || !same(s, crypto.createHmac("sha256", secret).update(p).digest("base64url"))) return null;
    try {
      const o = JSON.parse(Buffer.from(p, "base64url").toString());
      return o.exp > Date.now() ? o : null;
    } catch {
      return null;
    }
  };
  const fail = (res, c, m) => res.status(c).json({ error: m });
  // ── hardening: headers, same-origin writes, request limits
  const sessions = new Map(), // token id → { u, exp }  (a sign-out, password reset or deleted account ends the session at once)
    tickets = new Map(), // one-time, 30-second tickets for the live-update stream
    hits = new Map(),
    revoke = (u, keep) => sessions.forEach((v, k) => v.u === u && k !== keep && sessions.delete(k));
  setInterval(() => {
    const n = Date.now();
    sessions.forEach((v, k) => v.exp < n && sessions.delete(k));
    tickets.forEach((v, k) => v.exp < n && tickets.delete(k));
    hits.clear();
  }, 60000).unref?.();
  r.use((q, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      ...(q.path.startsWith("/public") && q.method === "GET" ? {} : { "Cache-Control": "no-store" }),
    });
    if (q.secure || q.headers["x-forwarded-proto"] === "https") res.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    // a write must come from this site itself (blocks forged cross-site requests)
    if (!["GET", "HEAD", "OPTIONS"].includes(q.method) && q.headers.origin) {
      let ok = false;
      try {
        ok = new URL(q.headers.origin).host === q.headers.host || String(env.ALLOWED_ORIGINS || "").split(",").includes(q.headers.origin);
      } catch {}
      if (!ok) return res.status(403).json({ error: "Cross-site request refused" });
    }
    if (q.path !== "/events") {
      const k = q.ip || q.socket.remoteAddress,
        n = (hits.get(k) || 0) + 1;
      hits.set(k, n);
      if (n > 600) return res.status(429).json({ error: "Too many requests — slow down" });
    }
    next();
  });
  const ipOf = (q) => String(q.headers["x-forwarded-for"] || q.socket.remoteAddress || "").split(",")[0].trim();
  const devOf = (q) => {
    const u = q.headers["user-agent"] || "",
      b = /Edg\//.test(u) ? "Edge" : /OPR\//.test(u) ? "Opera" : /Chrome\//.test(u) ? "Chrome" : /Firefox\//.test(u) ? "Firefox" : /Safari\//.test(u) ? "Safari" : "Browser",
      o = /Windows/.test(u) ? "Windows" : /Android/.test(u) ? "Android" : /iPhone|iPad/.test(u) ? "iOS" : /Mac OS/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux" : "";
    return o ? `${b} on ${o}` : b;
  };
  const logEv = (q, kind, u, role, note = "") =>
    st.addLog({ id: Date.now().toString(36) + crypto.randomBytes(2).toString("hex"), kind, u: String(u || "").slice(0, 60), role: role || "", t: new Date().toISOString(), dev: devOf(q), ip: ipOf(q), ...(note ? { note: String(note).slice(0, 160) } : {}) });
  // 8 wrong passwords in 10 minutes from one address+name → wait
  const tries = new Map();
  const locked = (k) => (tries.get(k) || []).filter((t) => Date.now() - t < 6e5).length >= 8;
  const miss = (k) => tries.set(k, [...(tries.get(k) || []).filter((t) => Date.now() - t < 9e5), Date.now()]);
  // …and 12 wrong passwords for one username from anywhere in 15 minutes
  const nameLocked = (u) => (tries.get("n|" + u.toLowerCase()) || []).filter((t) => Date.now() - t < 9e5).length >= 12;

  r.use(express.json({ limit: "40mb" }));
  // ── who is calling?  (header "Authorization: Bearer <token>", or ?token= for the live-event stream)
  const auth = (need) => (q, res, next) => {
    const t = (q.headers.authorization || "").replace(/^Bearer /, ""),
      o = verify(t),
      ss = o && sessions.get(o.j),
      u = o && ss && ss.u === o.u && st.users.find((x) => x.u === o.u);
    if (!u) return fail(res, 401, "Please sign in");
    q.me = u;
    q.jti = o.j;
    if (need === "write" && !["super", "admin", "user"].includes(u.role)) return fail(res, 403, "Not allowed");
    if (need === "del" && !["super", "admin"].includes(u.role)) return fail(res, 403, "Your role cannot delete records");
    if (need === "pub" && !["super", "admin"].includes(u.role)) return fail(res, 403, "Not allowed");
    if (need === "super" && u.role !== "super") return fail(res, 403, "Only a Super Admin can do this");
    next();
  };
  const pubUser = (u) => ({ u: u.u, role: u.role, photo: u.photo || "" });

  r.get("/ping", (q, res) => res.json({ ok: true, name: "farm-api", version: 1, users: st.users.length }));

  // ── sign in / out
  r.post("/auth/login", (q, res) => {
    const u = str(q.body?.u, 60),
      pw = str(q.body?.pw, 200),
      k = ipOf(q) + "|" + u.toLowerCase();
    if (locked(k) || nameLocked(u)) return fail(res, 429, "Too many wrong attempts — wait a few minutes");
    const x = st.users.find((a) => a.u === u);
    if (!x || !same(hash(pw, x.salt), x.h)) {
      miss(k);
      miss("n|" + u.toLowerCase());
      logEv(q, "failed", u, x?.role);
      return fail(res, 401, "Invalid username or password");
    }
    logEv(q, "login", x.u, x.role);
    const j = crypto.randomBytes(16).toString("hex"),
      exp = Date.now() + 8 * 36e5;
    sessions.set(j, { u: x.u, exp });
    res.json({ token: sign({ u: x.u, j, exp }), user: pubUser(x) });
  });
  r.post("/auth/logout", auth(), (q, res) => {
    logEv(q, "logout", q.me.u, q.me.role);
    sessions.delete(q.jti);
    res.json({ ok: 1 });
  });
  r.get("/auth/me", auth(), (q, res) => res.json({ user: pubUser(q.me), rev: st.rev }));
  r.post("/auth/password", auth(), (q, res) => {
    const old = str(q.body?.old, 200),
      nw = str(q.body?.new, 200);
    if (!same(hash(old, q.me.salt), q.me.h)) return fail(res, 400, "Current password is wrong");
    const bad = checkPw(nw, q.me.u);
    if (bad) return fail(res, 400, bad);
    Object.assign(q.me, makeUser(q.me.u, nw, q.me.role), { photo: q.me.photo, created: q.me.created });
    st.saveUsers();
    revoke(q.me.u, q.jti);
    logEv(q, "account", q.me.u, q.me.role, "changed own password");
    res.json({ ok: 1 });
  });

  // ── everything in one call (what the admin loads at start)
  r.get("/snapshot", auth(), (q, res) => res.json({ rev: st.rev, tables: st.farm.tables, lists: st.farm.lists, settings: st.farm.settings, user: pubUser(q.me) }));
  r.get("/stats", auth(), (q, res) => res.json({ rev: st.rev, counts: Object.fromEntries(MODS.map((m) => [m.k, st.farm.tables[m.k].length])) }));

  // ── records: GET /tables/goats · POST /tables/goats · PUT /tables/goats/:rid · DELETE /tables/goats/:rid
  r.param("k", (q, res, next, k) => {
    q.m = M[k];
    q.m ? next() : fail(res, 404, "Unknown module");
  });
  r.get("/tables/:k", auth(), (q, res) => res.json(st.farm.tables[q.m.k]));
  r.get("/tables/:k/:rid", auth(), (q, res) => {
    const x = st.farm.tables[q.m.k].find((a) => a.rid === q.params.rid);
    x ? res.json(x) : fail(res, 404, "Not found");
  });
  const upsert = (q, res) => {
    const rid = str(q.params.rid || q.body?.rid, 60) || "R-" + crypto.randomBytes(4).toString("hex"),
      row = clean(q.m, { ...q.body, rid }),
      T = st.farm.tables[q.m.k],
      i = T.findIndex((a) => a.rid === rid);
    if (i < 0 && q.method === "PUT" && !q.params.rid) return fail(res, 400, "rid required");
    i < 0 ? T.push(row) : (T[i] = row);
    res.json({ ok: 1, rev: st.commit(q.me.u), row });
  };
  r.post("/tables/:k", auth("write"), upsert);
  r.put("/tables/:k/:rid", auth("write"), upsert);
  r.delete("/tables/:k/:rid", auth("del"), (q, res) => {
    const T = st.farm.tables[q.m.k],
      i = T.findIndex((a) => a.rid === q.params.rid);
    if (i < 0) return res.json({ ok: 1, rev: st.rev });
    T.splice(i, 1);
    res.json({ ok: 1, rev: st.commit(q.me.u) });
  });

  // ── dropdown lists, settings (Super Admin only)
  r.put("/lists/:key", auth("super"), (q, res) => {
    const key = str(q.params.key, 40),
      v = (Array.isArray(q.body?.v) ? q.body.v : []).map((x) => str(x, 80)).filter(Boolean).slice(0, 300),
      L = st.farm.lists,
      i = L.findIndex((x) => x.k === key);
    i < 0 ? L.push({ k: key, v }) : (L[i] = { k: key, v });
    res.json({ ok: 1, rev: st.commit(q.me.u) });
  });
  r.put("/settings", auth("super"), (q, res) => {
    if (!q.body || typeof q.body !== "object" || JSON.stringify(q.body).length > 4e6) return fail(res, 400, "Bad settings");
    st.farm.settings = q.body;
    res.json({ ok: 1, rev: st.commit(q.me.u) });
  });

  // ── accounts (Super Admin only)
  const keepOneSuper = (u, newRole) => st.users.some((x) => x.role === "super" && x.u !== u) || newRole === "super";
  r.get("/users", auth("super"), (q, res) => res.json(st.users.map((x) => ({ ...pubUser(x), created: x.created }))));
  r.post("/users", auth("super"), (q, res) => {
    const u = str(q.body?.u, 60),
      pw = str(q.body?.pw, 200),
      role = q.body?.role;
    if (!NAME.test(u)) return fail(res, 400, "Username: 3–40 letters, numbers, . _ -");
    if (checkPw(pw, u)) return fail(res, 400, checkPw(pw, u));
    if (!ROLES.includes(role)) return fail(res, 400, "Choose Super Admin, Admin or User");
    if (st.users.some((x) => x.u.toLowerCase() === u.toLowerCase())) return fail(res, 409, "That username already exists");
    const x = makeUser(u, pw, role);
    st.users.push(x);
    st.saveUsers();
    logEv(q, "account", q.me.u, q.me.role, `created ${u} as ${role}`);
    res.json(pubUser(x));
  });
  r.put("/users/:u", auth("super"), (q, res) => {
    const x = st.users.find((a) => a.u === q.params.u);
    if (!x) return fail(res, 404, "No such user");
    const b = q.body || {};
    if (b.role !== undefined) {
      if (!ROLES.includes(b.role)) return fail(res, 400, "Bad role");
      if (x.role === "super" && b.role !== "super" && !keepOneSuper(x.u, b.role)) return fail(res, 400, "There must always be at least one Super Admin");
      if (x.role !== b.role) logEv(q, "account", q.me.u, q.me.role, `${x.u}: ${x.role} → ${b.role}`);
      x.role = b.role;
      revoke(x.u, x.u === q.me.u ? q.jti : undefined);
    }
    if (b.pw !== undefined) {
      const bad = checkPw(String(b.pw), x.u);
      if (bad) return fail(res, 400, bad);
      Object.assign(x, makeUser(x.u, String(b.pw), x.role), { photo: x.photo, created: x.created });
      revoke(x.u, x.u === q.me.u ? q.jti : undefined);
      logEv(q, "account", q.me.u, q.me.role, `reset password of ${x.u}`);
    }
    if (b.photo !== undefined) x.photo = typeof b.photo === "string" && (b.photo === "" || (b.photo.length < 60000 && IMG.test(b.photo))) ? b.photo : x.photo;
    st.saveUsers();
    res.json(pubUser(x));
  });
  r.delete("/users/:u", auth("super"), (q, res) => {
    const x = st.users.find((a) => a.u === q.params.u);
    if (!x) return res.json({ ok: 1 });
    if (x.u === q.me.u) return fail(res, 400, "You cannot delete your own account");
    if (x.role === "super" && !keepOneSuper(x.u, "")) return fail(res, 400, "There must always be at least one Super Admin");
    st.users.splice(st.users.indexOf(x), 1);
    st.saveUsers();
    revoke(x.u);
    logEv(q, "account", q.me.u, q.me.role, `deleted ${x.u}`);
    res.json({ ok: 1 });
  });
  // my own photo (any role)
  r.put("/auth/photo", auth(), (q, res) => {
    const p = q.body?.photo;
    if (typeof p === "string" && (p === "" || (p.length < 60000 && IMG.test(p)))) {
      q.me.photo = p;
      st.saveUsers();
    }
    res.json(pubUser(q.me));
  });

  // ── login / logout report
  r.get("/authlog", auth("super"), (q, res) => res.json({ log: st.log, photos: Object.fromEntries(st.users.map((x) => [x.u, x.photo || ""])), roles: Object.fromEntries(st.users.map((x) => [x.u, x.role])) }));
  r.delete("/authlog", auth("super"), (q, res) => {
    st.clearLog();
    res.json({ ok: 1 });
  });

  // ── backup / restore (Super Admin)
  r.get("/backup", auth("super"), (q, res) => res.json({ version: 1, rev: new Date().toISOString(), tables: st.farm.tables, lists: st.farm.lists, settings: st.farm.settings }));
  r.post("/restore", auth("super"), (q, res) => {
    const d = q.body;
    if (!d?.tables) return fail(res, 400, "Not a farm backup file");
    for (const m of MODS) st.farm.tables[m.k] = (Array.isArray(d.tables[m.k]) ? d.tables[m.k] : []).map((a) => clean(m, { ...a, rid: a.rid || "R-" + crypto.randomBytes(4).toString("hex") }));
    st.farm.lists = Array.isArray(d.lists) ? d.lists : [];
    st.farm.settings = d.settings && typeof d.settings === "object" ? d.settings : {};
    logEv(q, "account", q.me.u, q.me.role, "restored a backup");
    res.json({ ok: 1, rev: st.commit(q.me.u) });
  });

  // ── public website data (no sign-in to read; admin/super publish it)
  r.get("/public", (q, res) => {
    const d = st.pub();
    d ? res.json(d) : res.status(204).end();
  });
  r.put("/public", auth("pub"), (q, res) => {
    if (!q.body || typeof q.body !== "object") return fail(res, 400, "Bad data");
    st.setPub(q.body);
    res.json({ ok: 1 });
  });

  // ── website visitors: order / inquiry forms (no sign-in; sanitised and rate-limited)
  const subs = new Map();
  r.post("/public/submit", (q, res) => {
    const k = ipOf(q),
      hits = (subs.get(k) || []).filter((t) => Date.now() - t < 6e5);
    if (hits.length >= 10) return fail(res, 429, "Too many requests — please try again later");
    subs.set(k, [...hits, Date.now()]);
    const form = q.body?.form === "orders" ? "orders" : "inquiries",
      d = q.body?.data && typeof q.body.data === "object" ? q.body.data : {},
      id = (form === "orders" ? "ORD-" : "Q-") + crypto.randomBytes(3).toString("hex").toUpperCase(),
      day = new Date().toISOString().slice(0, 10);
    const row =
      form === "orders"
        ? clean(M.orders, { ...d, rid: id, id, date: day, status: "New" })
        : clean(M.inquiries, { rid: id, id, date: day, name: d.name || d.email, phone: d.phone, msg: `[${str(q.body?.form, 30)}] ${d.subject ? d.subject + " — " : ""}${d.message || d.email || ""}` });
    st.farm.tables[form].push(row);
    st.commit("website");
    res.json({ ok: 1, id });
  });

  // ── live changes: the browser listens here and reloads when someone else saves
  r.post("/events/ticket", auth(), (q, res) => {
    const t = crypto.randomBytes(18).toString("hex");
    tickets.set(t, { u: q.me.u, exp: Date.now() + 30000 });
    res.json({ ticket: t });
  });
  r.get("/events", (q, res, next) => {
    const t = tickets.get(String(q.query.ticket || ""));
    tickets.delete(String(q.query.ticket || ""));
    if (!t || t.exp < Date.now()) return fail(res, 401, "Please sign in");
    next();
  }, (q, res) => {
    res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
    res.write(`data: ${JSON.stringify({ rev: st.rev })}\n\n`);
    const off = st.on((e) => res.write(`data: ${JSON.stringify(e)}\n\n`)),
      ping = setInterval(() => res.write(": ping\n\n"), 25000);
    q.on("close", () => {
      off();
      clearInterval(ping);
    });
  });

  // ── API list
  const DOCS = [
    ["GET", "/api/ping", "none", "Is the API running?"],
    ["POST", "/api/auth/login", "none", "Sign in → token"],
    ["POST", "/api/auth/logout", "any", "Sign out (recorded in the report)"],
    ["GET", "/api/auth/me", "any", "Who am I?"],
    ["POST", "/api/auth/password", "any", "Change my password"],
    ["PUT", "/api/auth/photo", "any", "Change my picture"],
    ["GET", "/api/snapshot", "any", "All records, lists and settings in one call"],
    ["GET", "/api/stats", "any", "Record counts"],
    ["GET", "/api/tables/:module", "any", "List records (goats, cattle, health, breeding, weights, tasks, sales …)"],
    ["POST", "/api/tables/:module", "super · admin · user", "Add a record"],
    ["PUT", "/api/tables/:module/:rid", "super · admin · user", "Add or replace a record"],
    ["DELETE", "/api/tables/:module/:rid", "super · admin", "Delete a record"],
    ["PUT", "/api/lists/:key", "super", "Change a dropdown list"],
    ["PUT", "/api/settings", "super", "Change farm settings"],
    ["GET/POST", "/api/users", "super", "List / create accounts (super, admin, user)"],
    ["PUT/DELETE", "/api/users/:u", "super", "Change role / reset password / photo · delete"],
    ["GET/DELETE", "/api/authlog", "super", "Login / logout report"],
    ["GET", "/api/backup", "super", "Download everything"],
    ["POST", "/api/restore", "super", "Restore a backup"],
    ["GET", "/api/public", "none", "Data for the public website"],
    ["POST", "/api/public/submit", "none", "Order / inquiry form from the public website"],
    ["PUT", "/api/public", "super · admin", "Publish the public website data"],
    ["POST", "/api/events/ticket", "any", "One-time 30-second ticket for the live stream"],
    ["GET", "/api/events?ticket=", "ticket", "Live change stream (server-sent events)"],
  ];
  r.get("/docs", (q, res) => res.json({ roles: { super: "everything", admin: "records, delete, publish", user: "view, add and edit records (no delete)" }, endpoints: DOCS.map(([method, path, who, what]) => ({ method, path, who, what })) }));
  r.use((q, res) => fail(res, 404, "Unknown API route"));
  r.store = st;
  return r;
}
