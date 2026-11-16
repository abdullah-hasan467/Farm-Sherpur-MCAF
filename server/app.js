// Express API — the same app runs inside Netlify Functions (hosted) and is unit-testable locally.
import express from "express";
import crypto from "node:crypto";
import { MODS } from "../shared/modules.js";
import { SLOTS } from "../shared/slots.js";
import { cleanMedia } from "../shared/media.js";
export const teamSecret = (team) =>
  crypto
    .createHash("sha256")
    .update("farm-session:" + team.map((t) => t.h).join("|"))
    .digest("hex"); // used when SESSION_SECRET is not set
export const ownerKeyFrom = (s) =>
  crypto.createHmac("sha256", s).update("owner-key").digest("base64url");
export const blobsStore = (getStore) => ({
  get: (b, k) => getStore(b).get(k, { type: "json" }),
  set: (b, k, v) => getStore(b).setJSON(k, v),
  list: async (b) => (await getStore(b).list()).blobs.map((x) => x.key),
});
export const memoryStore = () => {
  const m = {};
  return {
    get: async (b, k) => (m[b + "/" + k] ? JSON.parse(m[b + "/" + k]) : null),
    set: async (b, k, v) => {
      m[b + "/" + k] = JSON.stringify(v);
    },
    list: async (b) =>
      Object.keys(m)
        .filter((x) => x.startsWith(b + "/"))
        .map((x) => x.slice(b.length + 1)),
  };
};
const IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/,
  M = Object.fromEntries(MODS.map((m) => [m.k, m])),
  SL = SLOTS.map((s) => s[0]);
const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : ""),
  num = (v) => (v === "" || v == null || isNaN(+v) ? "" : +v),
  img = (v) => typeof v === "string" && v.length < 900000 && IMG.test(v);
const same = (a, b) => {
  a = Buffer.from(String(a));
  b = Buffer.from(String(b));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const hash = (pw, salt) =>
  crypto
    .pbkdf2Sync(pw, Buffer.from(salt, "base64"), 210000, 32, "sha256")
    .toString("base64");
// Whitelist + sanitise every proposed change: only known modules/fields/types can ever be stored.
const rec = (m, a) =>
  Object.fromEntries(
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
                  ? v.filter(img).slice(0, 3)
                  : []
                : f.t === "j"
                  ? cleanMedia(v)
                  : str(v, f.mx || (f.t === "a" ? 6000 : 300)),
        ];
      }),
  );
function site(a) {
  const o = {};
  if (Array.isArray(a.announcements))
    o.announcements = a.announcements
      .slice(0, 20)
      .map((x) => ({
        id: str(x?.id, 40) || "A-" + crypto.randomBytes(3).toString("hex"),
        text: str(x?.text, 300),
        type: ["info", "success", "warn"].includes(x?.type) ? x.type : "info",
        active: !!x?.active,
        until: /^\d{4}-\d{2}-\d{2}$/.test(x?.until || "") ? x.until : "",
      }))
      .filter((x) => x.text);
  if (a.images && typeof a.images === "object") {
    o.images = {};
    for (const k of SL) if (img(a.images[k])) o.images[k] = a.images[k];
  }
  return o;
}
export function clean(c) {
  if (!c || typeof c !== "object" || !["upsert", "delete"].includes(c.op))
    return null;
  const id = str(c.id, 80);
  if (!id) return null;
  const before = c.before && typeof c.before === "object" ? c.before : null;
  if (c.mod === "settings")
    return c.op === "upsert" && id === "site"
      ? {
          mod: "settings",
          op: "upsert",
          id,
          before,
          after: site(c.after || {}),
        }
      : null;
  const m = M[c.mod];
  if (!m) return null;
  return c.op === "delete"
    ? { mod: c.mod, op: "delete", id, before }
    : { mod: c.mod, op: "upsert", id, before, after: rec(m, c.after || {}) };
}
export function createApp({ store: raw, secret: sec, ownerKey, team, seed }) {
  const secret = sec || teamSecret(team),
    store = {
      get: async (b, k) => {
        try {
          return await raw.get(b, k);
        } catch {
          return null;
        }
      },
      set: async (b, k, v) => {
        try {
          await raw.set(b, k, v);
          return true;
        } catch {
          return false;
        }
      },
      list: async (b) => {
        try {
          return await raw.list(b);
        } catch {
          return [];
        }
      },
    };
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "6mb" })); // Advices: photos added from the hosted portal are small inline images (max 6 per post, see shared/media.js)
  const hmac = (x) =>
      crypto.createHmac("sha256", secret).update(x).digest("base64url"),
    OK = ownerKey || ownerKeyFrom(secret);
  const sign = (p) => {
    const x = Buffer.from(JSON.stringify(p)).toString("base64url");
    return x + "." + hmac(x);
  };
  const verify = (t) => {
    try {
      const [x, s] = String(t).split(".");
      if (!same(s, hmac(x))) return null;
      const p = JSON.parse(Buffer.from(x, "base64url"));
      return p.exp > Date.now() ? p : null;
    } catch {
      return null;
    }
  };
  const auth = (q, r, n) => {
    const s = verify((q.get("authorization") || "").replace("Bearer ", ""));
    if (!s) return r.status(401).json({ error: "Please sign in again" });
    q.user = s;
    n();
  };
  const owner = (q, r, n) =>
    same(q.get("x-owner-key") || "", OK)
      ? n()
      : r.status(403).json({ error: "forbidden" });
  app.post("/login", async (q, r) => {
    const { u, p } = q.body || {},
      k = crypto
        .createHash("sha1")
        .update(String(u).toLowerCase())
        .digest("hex"),
      th = (await store.get("throttle", k)) || { n: 0, until: 0 };
    if (th.until > Date.now())
      return r
        .status(429)
        .json({ error: "Too many attempts. Try again in a few minutes." });
    const t = team.find((x) => x.u === u);
    if (!(t && typeof p === "string" && same(hash(p, t.salt), t.h))) {
      const n = th.n + 1;
      await store.set("throttle", k, {
        n: n >= 5 ? 0 : n,
        until: n >= 5 ? Date.now() + 15 * 6e4 : 0,
      });
      await new Promise((s) => setTimeout(s, 400));
      return r.status(401).json({ error: "Invalid username or password" });
    }
    await store.set("throttle", k, { n: 0, until: 0 });
    r.json({
      token: sign({ u: t.u, role: t.role, exp: Date.now() + 8 * 36e5 }),
      u: t.u,
      role: t.role,
    });
  });
  app.get("/health", async (q, r) =>
    r.json({
      ok: true,
      snapshot: !!seed,
      storage: await store.set("health", "ping", { t: Date.now() }),
    }),
  );
  app.get("/data", auth, async (q, r) => {
    const b = await store.get("snap", "all"),
      s = b && (!seed || b.at >= seed.at) ? b : seed;
    s
      ? r.json(s)
      : r
          .status(404)
          .json({
            error:
              "The farm database has not been published yet. Ask the Super Admin to run the site locally once.",
          });
  });
  app.post("/propose", auth, async (q, r) => {
    const ch = (Array.isArray(q.body?.changes) ? q.body.changes : [])
      .slice(0, 60)
      .map(clean)
      .filter(Boolean);
    if (!ch.length) return r.status(400).json({ error: "No valid changes" });
    const id =
      "P-" + Date.now().toString(36) + crypto.randomBytes(3).toString("hex");
    const ok = await store.set("proposals", id, {
      id,
      by: q.user.u,
      at: new Date().toISOString(),
      note: str(q.body.note, 300),
      status: "pending",
      changes: ch,
    });
    ok
      ? r.json({ ok: 1, id, count: ch.length })
      : r
          .status(503)
          .json({ error: "Storage is not available on the server right now" });
  });
  app.get("/proposals", owner, async (q, r) => {
    const out = [];
    for (const k of await store.list("proposals")) {
      const p = await store.get("proposals", k);
      if (p?.status === "pending") out.push(p);
    }
    r.json({ proposals: out.sort((a, b) => (a.at < b.at ? -1 : 1)) });
  });
  app.post("/resolve", owner, async (q, r) => {
    const p = await store.get("proposals", String(q.body?.id));
    if (!p) return r.status(404).json({ error: "not found" });
    await store.set("proposals", p.id, {
      id: p.id,
      by: p.by,
      at: p.at,
      status: q.body.status === "merged" ? "merged" : "rejected",
      count: p.changes?.length,
      resolvedAt: new Date().toISOString(),
    });
    r.json({ ok: 1 });
  });
  app.post("/snapshot", owner, async (q, r) => {
    const { tables, lists, settings } = q.body || {};
    if (!tables || typeof tables !== "object")
      return r.status(400).json({ error: "bad snapshot" });
    await store.set("snap", "all", {
      at: new Date().toISOString(),
      tables,
      lists: lists || [],
      settings: settings || {},
    });
    r.json({ ok: 1 });
  });
  app.use((e, q, r, n) => r.status(400).json({ error: "Bad request" }));
  return app;
}
