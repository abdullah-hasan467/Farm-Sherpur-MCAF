import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, DEF } from "./db";
import { MODS, DEFAULTS } from "../shared/modules";
import { derive, buildCtx, mergeLists } from "./calc";
import { isLocal, apiOn } from "./env";
import { fetchPublic } from "./apiMode";
const C = createContext();
export const AppCtx = C;
export const useApp = () => useContext(C);
export function useSettings() {
  const s = useLiveQuery(() => db.meta.get("settings"), []);
  return useMemo(
    () => ({
      ...DEF,
      ...(s?.v || {}),
      pub: { ...DEF.pub, ...(s?.v?.pub || {}) },
    }),
    [s],
  );
}
export const setPref = (k, v) => {
  localStorage.setItem(k, v);
  window.dispatchEvent(new Event("prefs"));
};
export const toggleTheme = () =>
  setPref(
    "theme",
    document.documentElement.classList.contains("dark") ? "light" : "dark",
  );
const VARS = { primary: "--p", accent: "--a", bg: "--bg", card: "--c", text: "--t", muted: "--m", border: "--bd" };
// colours picked in Theme & Colours (Super Admin) → CSS for the admin panel and, separately, the public website
export function themeCss(adm = {}, site = {}) {
  const decl = (t, light) =>
    [
      ...Object.entries(VARS)
        .filter(([k]) => t[k] && (light || k === "primary" || k === "accent"))
        .map(([k, v]) => `${v}:${t[k]}`),
      light && t.text && !t.muted ? `--m:color-mix(in srgb, ${t.text} 68%, var(--bg))` : "",
    ]
      .filter(Boolean)
      .join(";");
  const A = ".shell,.login,.boot",
    AL = "html:not(.dark) .shell,html:not(.dark) .login,html:not(.dark) .boot";
  return [
    `${A}{${decl(adm, false)}}`,
    `${AL}{${decl(adm, true)}}`,
    adm.heading ? `html:not(.dark) .shell :is(h1,h2,h3,h4):not(.dh *,.lcard *,.lbrand *){color:${adm.heading}}` : "",
    `.site{${decl(site, false)}}`,
    `html:not(.dark) .site,html:not(.dark):has(.site){${decl(site, true)}}`,
    site.heading ? `html:not(.dark) .site main section:not(.hero2) :is(h2,h3,h4){color:${site.heading}}` : "",
  ].join("\n");
}
export function Theme() {
  const S0 = useSettings(),
    [rt, setRt] = useState(null),
    [, n] = useState(0),
    S = { ...S0, ...(rt || {}) };
  useEffect(() => {
    if (apiOn) {
      if (!sessionStorage.getItem("apiTok")) fetchPublic().then((d) => setRt(d.theme)).catch(() => {});
    } else if (!isLocal)
      fetch("./public-data.json")
        .then((r) => r.json())
        .then((d) => setRt(d.theme))
        .catch(() => {});
  }, []);
  useEffect(() => {
    const f = () => n((x) => x + 1);
    window.addEventListener("prefs", f);
    return () => window.removeEventListener("prefs", f);
  }, []);
  useEffect(() => {
    let el = document.getElementById("theme-colors");
    if (!el) {
      el = document.createElement("style");
      el.id = "theme-colors";
      document.head.appendChild(el);
    }
    el.textContent = themeCss(S.themeAdmin || {}, S.themeSite || {});
  }, [JSON.stringify(S.themeAdmin), JSON.stringify(S.themeSite)]);
  useEffect(() => {
    const r = document.documentElement,
      t = localStorage.theme;
    r.style.setProperty("--p", S.primary);
    r.style.setProperty("--a", S.accent);
    const tc = S.textColor,
      sc = S.sideText;
    if (tc) {
      r.style.setProperty("--t", tc);
      r.style.setProperty("--m", `color-mix(in srgb, ${tc} 70%, var(--bg))`);
    } else {
      r.style.removeProperty("--t");
      r.style.removeProperty("--m");
    }
    if (sc) {
      r.style.setProperty("--st", sc);
      r.style.setProperty("--sg", sc);
    } else {
      r.style.removeProperty("--st");
      r.style.removeProperty("--sg");
    }
    r.style.setProperty("--f", `'${S.font}'`);
    r.style.setProperty("--fh", `'${S.headFont}'`);
    r.classList.toggle("dark", t ? t === "dark" : !!S.dark);
    r.style.fontSize = 16 * (S.fontScale / 100) + "px";
    document.title = S.title;
  });
  return null;
}
export function AppProvider({ children }) {
  const S = useSettings();
  const T = useLiveQuery(async () => {
    const o = {};
    for (const m of MODS) o[m.k] = await db[m.k].toArray();
    return o;
  }, []);
  const L = useLiveQuery(() => db.lists.toArray(), []);
  const v = useMemo(() => {
    if (!T || !L) return null;
    const lists = mergeLists(L);
    const ctx = buildCtx(T);
    return {
      T,
      S,
      lists,
      ctx,
      D: derive(T, ctx),
      remote: false,
      api: {
        put: (k, r) => db[k].put(r),
        del: (k, r) => db[k].delete(r.rid),
        setList: (k, v) => db.lists.put({ k, v }),
      },
    };
  }, [T, S, L]);
  return v ? (
    <C.Provider value={v}>{children}</C.Provider>
  ) : (
    <div className="boot">
      <div className="aspin" />
      <span>Loading farm data…</span>
    </div>
  );
}

//  Hasan
