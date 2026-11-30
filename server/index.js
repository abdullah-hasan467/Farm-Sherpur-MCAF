// Production server:  npm run build  →  npm start
// Serves the built website (dist/) and the farm REST API on one port. Put it behind HTTPS (a reverse proxy such as Nginx / Caddy) when it is on the internet.
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { createApi } from "./api.js";
const DIR = path.resolve(process.env.DATA_DIR || "data"),
  DIST = path.resolve("dist"),
  port = +process.env.PORT || 3000,
  app = express();
app.disable("x-powered-by");
app.use("/api", createApi({ dir: DIR, env: process.env }));
if (!fs.existsSync(DIST)) console.warn("\n  dist/ not found — run  npm run build  first.\n");
app.use(express.static(DIST));
app.use("/advices", express.static(path.resolve("public/advices")));
app.get("*", (q, r) => r.sendFile(path.join(DIST, "index.html")));
app.listen(port, () =>
  console.log(`\n  🐄 Farm system (API + website)\n  Site  : http://localhost:${port}\n  Admin : http://localhost:${port}/#/admin\n  API   : http://localhost:${port}/api/docs\n  Data  : ${DIR}\n`),
);
