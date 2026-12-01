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
app.set("trust proxy", 1);
// browser-side protection for the website itself
app.use((q, res, next) => {
  res.set({
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self'; frame-src https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com; media-src 'self' blob: https:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  });
  if (q.secure) res.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
});
app.use("/api", createApi({ dir: DIR, env: process.env }));
if (!fs.existsSync(DIST)) console.warn("\n  dist/ not found — run  npm run build  first.\n");
app.use(express.static(DIST));
app.use("/advices", express.static(path.resolve("public/advices")));
app.get("*", (q, r) => r.sendFile(path.join(DIST, "index.html")));
app.listen(port, () =>
  console.log(`\n  🐄 Farm system (API + website)\n  Site  : http://localhost:${port}\n  Admin : http://localhost:${port}/#/admin\n  API   : http://localhost:${port}/api/docs\n  Data  : ${DIR}\n`),
);
