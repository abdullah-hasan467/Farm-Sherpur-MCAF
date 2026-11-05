// Local development server: Express + Vite (HMR) + the file bridge that saves website changes into ./data (so VS Code / Git see them).
import express from "express";
import { createServer, loadEnv } from "vite";
import fs from "node:fs";
import path from "node:path";
import { ownerKeyFrom, teamSecret } from "./app.js";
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
br.get("/inbox", fwd("proposals", "GET"));
br.post("/resolve", fwd("resolve", "POST"));
br.put("/snapshot", fwd("snapshot", "POST"));
app.use("/__farm", br);
const vite = await createServer({
  server: { middlewareMode: true, host: "localhost" },
  appType: "spa",
});
app.use(vite.middlewares);
const port = +process.env.PORT || 5173;
app.listen(port, "localhost", () =>
  console.log(
    `\n  🐄 Farm system running\n  Public site : http://localhost:${port}\n  Admin       : http://localhost:${port}/#/admin\n  Live-site sync: ${live ? "ON (" + site + ")" : "off (put your Netlify address in data/site.json)"}\n`,
  ),
);

// Hasan
