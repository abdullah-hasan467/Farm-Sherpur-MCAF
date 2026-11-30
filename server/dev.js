// Local development server: Express + Vite (HMR) + the file bridge that saves website changes into ./data (so VS Code / Git see them).
import express from "express";
import { createServer, loadEnv } from "vite";
import fs from "node:fs";
import path from "node:path";
import { ownerKeyFrom, teamSecret } from "./app.js";
import { createApi } from "./api.js";
import {
  LIMITS,
  EXT,
  extOf,
  safeName,
  goodPath,
  sniff,
} from "../shared/media.js";
const DIR = path.resolve("data"),
  env = loadEnv("development", process.cwd(), ""),
  rd = (f) => {
    try {
      return JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
    } catch {
      return null;
    }
  };
const site = (env.SITE_URL || rd("site.json")?.siteUrl || "").replace(
    /\/$/,
    "",
  ),
  secret = env.SESSION_SECRET || teamSecret(rd("team.json") || []),
  key = env.OWNER_KEY || ownerKeyFrom(secret);
const LOOP = ["127.0.0.1", "::1", "::ffff:127.0.0.1"],
  HOSTS = ["localhost", "127.0.0.1", "[::1]"],
  FILES = {
    db: "farm-data.json",
    public: "public-data.json",
    team: "team.json",
  };
const app = express(),
  br = express.Router();
br.use((q, r, n) =>
  LOOP.includes(q.socket.remoteAddress || "") &&
  HOSTS.includes((q.headers.host || "").replace(/:\d+$/, ""))
    ? n()
    : r.sendStatus(403),
);
br.use(express.json({ limit: "30mb" }));
br.get("/:n(db|public|team)", (q, r) => {
  const p = path.join(DIR, FILES[q.params.n]);
  fs.existsSync(p)
    ? r.type("json").send(fs.readFileSync(p))
    : r.sendStatus(204);
});
br.put("/:n(db|public|team)", (q, r) => {
  const p = path.join(DIR, FILES[q.params.n]);
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(p + ".tmp", JSON.stringify(q.body, null, 2) + "\n");
  fs.renameSync(p + ".tmp", p);
  r.send("ok");
});
const live = !!(site && key && !site.includes("YOUR-SITE")),
  call = (p, method, body) =>
    fetch(site + "/api/" + p, {
      method,
      headers: { "x-owner-key": key, "content-type": "application/json" },
      body: body && JSON.stringify(body),
    });
const fwd = (p, method) => async (q, r) => {
  if (!live) return r.json({ error: "not-configured" });
  try {
    const x = await call(p, method, method === "GET" ? undefined : q.body);
    r.status(x.status)
      .type("json")
      .send(await x.text());
  } catch {
    r.status(502).json({ error: "unreachable" });
  }
};
// Advices media: real files saved to ./public/advices/<advice id>/ (served by the site, copied into the build). Local-only (same loopback guard as above).
const PUB = path.resolve("public"),
  MEDIA = path.join(PUB, "advices"),
  DIRID = /^[A-Za-z0-9_-]{1,60}$/,
  bad = (r, m, c = 400) => r.status(c).json({ error: m });
br.post("/media", express.raw({ type: () => true, limit: "64mb" }), (q, r) => {
  const kind = String(q.query.kind || ""),
    dir = String(q.query.dir || ""),
    buf = q.body;
  if (!EXT[kind] || !DIRID.test(dir)) return bad(r, "Bad request");
  if (!Buffer.isBuffer(buf) || !buf.length) return bad(r, "The file is empty");
  if (buf.length > LIMITS[kind])
    return bad(
      r,
      `File too large (maximum ${LIMITS[kind] / 1048576} MB for this type)`,
      413,
    );
  const name = safeName(String(q.query.name || "file")),
    ext = extOf(name);
  if (!EXT[kind].includes(ext))
    return bad(
      r,
      `.${ext} files are not allowed here. Allowed: ${EXT[kind].join(", ")}`,
    );
  if (!sniff(ext, buf))
    return bad(r, "The file content does not match its type");
  const fn = Date.now().toString(36) + "-" + name;
  fs.mkdirSync(path.join(MEDIA, dir), { recursive: true });
  fs.writeFileSync(path.join(MEDIA, dir, fn), buf);
  r.json({ path: `advices/${dir}/${fn}`, size: buf.length });
});
br.post("/media-delete", (q, r) => {
  let n = 0;
  for (const p of (Array.isArray(q.body?.paths) ? q.body.paths : []).slice(
    0,
    200,
  )) {
    if (!goodPath(p)) continue;
    const f = path.join(PUB, p);
    if (!f.startsWith(MEDIA + path.sep) || !fs.existsSync(f)) continue;
    fs.unlinkSync(f);
    n++;
    try {
      const d = path.dirname(f);
      if (!fs.readdirSync(d).length) fs.rmdirSync(d);
    } catch {}
  }
  r.json({ ok: 1, deleted: n });
});
br.post("/media-purge", (q, r) => {
  const dir = String(q.body?.dir || "");
  if (DIRID.test(dir))
    fs.rmSync(path.join(MEDIA, dir), { recursive: true, force: true });
  r.json({ ok: 1 });
});
br.get("/inbox", fwd("proposals", "GET"));
br.post("/resolve", fwd("resolve", "POST"));
br.put("/snapshot", fwd("snapshot", "POST"));
app.use("/__farm", br);
// the farm REST API (login, roles, records, settings, live updates) — see API.md
app.use("/api", createApi({ dir: DIR, env }));
const vite = await createServer({
  server: { middlewareMode: true, host: "localhost" },
  appType: "spa",
});
app.use(vite.middlewares);
const port = +process.env.PORT || 5173;
app.listen(port, "localhost", () =>
  console.log(
    `\n  🐄 Farm system running\n  Public site : http://localhost:${port}\n  Admin       : http://localhost:${port}/#/admin\n  API         : http://localhost:${port}/api/docs\n  Live-site sync: ${live ? "ON (" + site + ")" : "off (put your Netlify address in data/site.json)"}\n`,
  ),
);
