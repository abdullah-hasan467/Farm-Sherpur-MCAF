import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { makeVault } from "./scripts/vault.mjs";
// At build time, copy data/public-data.json into the site (the live site reads it as ./public-data.json).
const emit = () => ({
  name: "emit-public",
  generateBundle() {
    const rd = (f) => {
        try {
          return JSON.parse(fs.readFileSync(path.resolve("data", f), "utf8"));
        } catch {
          return null;
        }
      },
      p = path.resolve("data/public-data.json");
    if (fs.existsSync(p))
      this.emitFile({
        type: "asset",
        fileName: "public-data.json",
        source: fs.readFileSync(p),
      });
    const farm = rd("farm-data.json"),
      team = rd("team.json");
    if (farm && team)
      this.emitFile({
        type: "asset",
        fileName: "vault.json",
        source: JSON.stringify(makeVault(farm, team)),
      });
  },
});
export default defineConfig({ base: "./", plugins: [react(), emit()] });

// Hasan
