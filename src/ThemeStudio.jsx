import { useEffect, useRef, useState } from "react";
import { Palette, RotateCcw, ShieldCheck } from "lucide-react";
import { useApp } from "./ctx";
import { saveSettings } from "./db";

const FIELDS = [
  ["primary", "Main colour (the “whole green”)", "#1f6b43"],
  ["accent", "Accent / highlight", "#c9a227"],
  ["bg", "Page background", "#f6f5f0"],
  ["card", "Cards & sections", "#ffffff"],
  ["text", "Body text", "#1d2a22"],
  ["heading", "Headlines", "#1d2a22"],
  ["muted", "Soft text", "#6b7a70"],
  ["border", "Lines & borders", "#e3e1d8"],
];
const PRESETS = [
  ["Farm Green", {}],
  ["Ocean Blue", { primary: "#1565c0", accent: "#f9a825", bg: "#f2f6fb", heading: "#0d3b78" }],
  ["Royal Purple", { primary: "#6a1b9a", accent: "#ffb300", bg: "#f7f3fa", heading: "#4a148c" }],
  ["Sunset Orange", { primary: "#e65100", accent: "#2e7d32", bg: "#fff7f1", heading: "#8a3000" }],
  ["Deep Teal", { primary: "#00796b", accent: "#ffab00", bg: "#f0f8f7", heading: "#004d40" }],
  ["Rose", { primary: "#ad1457", accent: "#00897b", bg: "#fdf3f7", heading: "#7a0e3d" }],
  ["Charcoal", { primary: "#37474f", accent: "#ffb300", bg: "#eceff1", heading: "#263238" }],
];
// WCAG contrast ratio
const lum = (h) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(h || "");
  if (!m) return null;
  const c = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const x = lum(a),
    y = lum(b);
  return x == null || y == null ? null : (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

function Preview({ t }) {
  const v = (k, d) => t[k] || d;
  const st = { "--p": v("primary", "#1f6b43"), "--a": v("accent", "#c9a227"), background: v("bg", "#f6f5f0"), color: v("text", "#1d2a22") };
  return (
    <div className="ts-prev" style={st}>
      <div className="ts-bar" style={{ background: v("card", "#fff"), borderColor: v("border", "#e3e1d8") }}>
        <b style={{ color: v("heading", "#1d2a22") }}>Mahbuba Cattle & Agro Farm</b>
        <span style={{ background: v("primary", "#1f6b43") }} />
      </div>
      <div className="ts-card" style={{ background: v("card", "#fff"), borderColor: v("border", "#e3e1d8") }}>
        <h4 style={{ color: v("heading", "#1d2a22") }}>Dashboard headline</h4>
        <p style={{ color: v("text", "#1d2a22") }}>This is body text on a card.</p>
        <small style={{ color: v("muted", "#6b7a70") }}>Soft text — notes and labels</small>
        <div className="ts-row">
          <i style={{ background: v("primary", "#1f6b43") }}>Main button</i>
          <i style={{ background: v("accent", "#c9a227"), color: "#1d2a22" }}>Accent</i>
        </div>
      </div>
    </div>
  );
}

// Super Admin only (the server refuses the change from anybody else)
export default function ThemeStudio() {
  const { S } = useApp(),
    [same, setSame] = useState(S.themeSame !== false),
    [tab, setTab] = useState("themeAdmin"),
    [A, setA] = useState(S.themeAdmin || {}),
    [W, setW] = useState(S.themeSite || {}),
    timer = useRef(null);
  const cur = same ? W : tab === "themeAdmin" ? A : W,
    commit = (a, w, sm) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => saveSettings({ themeAdmin: sm ? w : a, themeSite: w, themeSame: sm }), 180);
    };
  useEffect(() => () => clearTimeout(timer.current), []);
  const setCur = (obj) => {
    if (same) {
      setW(obj);
      setA(obj);
      commit(obj, obj, true);
    } else if (tab === "themeAdmin") {
      setA(obj);
      commit(obj, W, false);
    } else {
      setW(obj);
      commit(A, obj, false);
    }
  };
  const put = (k, val) => {
    const o = { ...cur };
    val ? (o[k] = val) : delete o[k];
    setCur(o);
  };
  const warn = [
    ["Body text on page background", ratio(cur.text || "#1d2a22", cur.bg || "#f6f5f0")],
    ["Headlines on cards", ratio(cur.heading || cur.text || "#1d2a22", cur.card || "#ffffff")],
    ["Body text on cards", ratio(cur.text || "#1d2a22", cur.card || "#ffffff")],
  ].filter(([, r]) => r != null && r < 3.5);
  return (
    <div>
      <div className="row">
        <h2>
          <Palette size={22} style={{ verticalAlign: "-3px" }} /> Theme & Colours
        </h2>
        <button
          className="btn ghost"
          onClick={() => {
            setA({});
            setW({});
            commit({}, {}, same);
          }}
        >
          <RotateCcw size={15} /> Reset to default
        </button>
      </div>
      <p className="hint">
        <ShieldCheck size={14} /> Only a Super Admin can change colours. Pick any colour — the whole admin panel and/or the public website changes immediately. Dark mode keeps its own dark colours (your main and accent colours still apply).
      </p>
      <div className="card">
        <label className="ts-same">
          <input
            type="checkbox"
            checked={same}
            onChange={(e) => {
              const sm = e.target.checked;
              setSame(sm);
              if (sm) {
                setA(W);
                commit(W, W, true);
              } else commit(A, W, false);
            }}
          />
          Use the same colours for the admin panel and the public website
        </label>
        {!same && (
          <div className="row tools">
            {[
              ["themeAdmin", "Admin panel"],
              ["themeSite", "Public website"],
            ].map(([k, l]) => (
              <button key={k} className={"btn " + (tab === k ? "" : "ghost")} onClick={() => setTab(k)}>
                {l}
              </button>
            ))}
          </div>
        )}
        <h4>Colour sets</h4>
        <div className="ts-presets">
          {PRESETS.map(([n, p]) => (
            <button key={n} className="ts-preset" onClick={() => setCur(p)} title={n}>
              <i style={{ background: p.primary || "#1f6b43" }} />
              <i style={{ background: p.accent || "#c9a227" }} />
              {n}
            </button>
          ))}
        </div>
        <div className="ts-grid">
          <div className="grid">
            {FIELDS.map(([k, label, def]) => (
              <label key={k} className="ts-f">
                {label}
                <span className="ts-pick">
                  <input type="color" value={cur[k] || def} onChange={(e) => put(k, e.target.value)} />
                  <input value={cur[k] || ""} placeholder={def + " (default)"} onChange={(e) => /^#?[0-9a-f]{0,6}$/i.test(e.target.value) && put(k, e.target.value && !e.target.value.startsWith("#") ? "#" + e.target.value : e.target.value)} />
                  {cur[k] && (
                    <button type="button" className="btn ghost" onClick={() => put(k, "")} title="Back to default">
                      ✕
                    </button>
                  )}
                </span>
              </label>
            ))}
          </div>
          <div>
            <h4>Preview</h4>
            <Preview t={cur} />
            {warn.map(([l, r]) => (
              <small key={l} className="err">
                ⚠ {l}: contrast {r.toFixed(1)}:1 — hard to read, pick a stronger difference.
              </small>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
