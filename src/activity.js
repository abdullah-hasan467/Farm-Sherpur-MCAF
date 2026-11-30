// Login / logout activity log (kept in this browser's database; newest 1000 entries)
import { db } from "./db";
import { apiOn } from "./env";
const KEY = "authLog";
export const deviceLabel = () => {
  const u = typeof navigator !== "undefined" ? navigator.userAgent : "",
    b = /Edg\//.test(u) ? "Edge" : /OPR\//.test(u) ? "Opera" : /Chrome\//.test(u) ? "Chrome" : /Firefox\//.test(u) ? "Firefox" : /Safari\//.test(u) ? "Safari" : "Browser",
    o = /Windows/.test(u) ? "Windows" : /Android/.test(u) ? "Android" : /iPhone|iPad/.test(u) ? "iOS" : /Mac OS/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux" : "";
  return o ? `${b} on ${o}` : b;
};
export async function logAuth(kind, u, role) {
  if (apiOn) return; // the API server records sign-ins itself
  try {
    const cur = (await db.meta.get(KEY))?.v || [];
    const e = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind, u: String(u || ""), role: role || "", t: new Date().toISOString(), dev: deviceLabel() };
    await db.meta.put({ k: KEY, v: [e, ...cur].slice(0, 1000) });
  } catch {}
}
export const clearAuthLog = () => db.meta.put({ k: KEY, v: [] });
export const AUTH_KEY = KEY;
export const fmtDur = (ms) => {
  const m = Math.round(ms / 60000);
  return m < 1 ? "under 1 min" : m < 60 ? m + " min" : Math.floor(m / 60) + "h " + (m % 60) + "m";
};
// square, centre-cropped JPEG data URL for profile photos
export const shrinkSquare = (file, size = 160) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onerror = rej;
    r.onload = () => {
      const i = new Image();
      i.onerror = rej;
      i.onload = () => {
        const s = Math.min(i.width, i.height),
          c = document.createElement("canvas");
        c.width = c.height = size;
        c.getContext("2d").drawImage(i, (i.width - s) / 2, (i.height - s) / 2, s, s, 0, 0, size, size);
        res(c.toDataURL("image/jpeg", 0.85));
      };
      i.src = r.result;
    };
    r.readAsDataURL(file);
  });
