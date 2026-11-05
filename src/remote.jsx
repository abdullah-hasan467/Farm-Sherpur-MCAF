import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AppCtx, useApp } from "./ctx";
import { DEF } from "./db";
import { MODS, DEFAULTS } from "../shared/modules";
import { derive, buildCtx, mergeLists } from "./calc";
import { exportXlsx } from "./io";
import { openData } from "./vault";
// Hosted (Netlify) mode: loads the published farm database from the server (login required) and keeps edits as DRAFTS.
export function RemoteProvider({ K, onAuthFail, children }) {
  const [snap, setSnap] = useState(null),
    [err, setErr] = useState(""),
    [drafts, setDrafts] = useState({});
  useEffect(() => {
    openData(K)
      .then(setSnap)
      .catch(() => onAuthFail());
  }, []);
  const v = useMemo(() => {
    if (!snap) return null;
    const T = {};
    for (const m of MODS) {
      let rows = [...(snap.tables?.[m.k] || [])];
      for (const c of Object.values(drafts))
        if (c.mod === m.k) {
          rows = rows.filter((r) => r.rid !== c.id);
          if (c.op === "upsert") rows.push({ ...c.after, rid: c.id });
        }
      T[m.k] = rows;
    }
    const S0 = { ...DEF, ...(snap.settings || {}) },
      sd = drafts["settings:site"],
      S = {
        ...S0,
        pub: { ...DEF.pub, ...(S0.pub || {}) },
        ...(sd ? sd.after : {}),
      },
      lists = mergeLists(snap.lists);
    const base = (k, id) =>
        (snap.tables?.[k] || []).find((r) => r.rid === id) || null,
      ctx = buildCtx(T),
      add = (key, c) => setDrafts((d) => ({ ...d, [key]: c }));
    const api = {
      put: async (k, r) =>
        add(k + ":" + r.rid, {
          mod: k,
          op: "upsert",
          id: r.rid,
          before: base(k, r.rid),
          after: r,
        }),
      del: async (k, r) =>
        add(k + ":" + r.rid, {
          mod: k,
          op: "delete",
          id: r.rid,
          before: base(k, r.rid),
        }),
      setSite: (patch) =>
        add("settings:site", {
          mod: "settings",
          op: "upsert",
          id: "site",
          before: {
            announcements: S0.announcements || [],
            images: S0.images || {},
          },
          after: {
            announcements: S.announcements || [],
            images: S.images || {},
            ...patch,
          },
        }),
    };
    return {
      T,
      S,
      lists,
      ctx,
      D: derive(T, ctx),
      remote: true,
      api,
      drafts,
      discard: (key) =>
        setDrafts((d) => {
          const n = { ...d };
          delete n[key];
          return n;
        }),
      clear: () => setDrafts({}),
    };
  }, [snap, drafts]);
  if (err)
    return (
      <div className="login">
        <div className="card">
          <h3>⚠ {err}</h3>
          <Link to="/">← Public website</Link>
        </div>
      </div>
    );
  return v ? (
    <AppCtx.Provider value={v}>{children}</AppCtx.Provider>
  ) : (
    <div className="spin">
      <i />
    </div>
  );
}
const M = Object.fromEntries(MODS.map((m) => [m.k, m])),
  name = (c) =>
    c.mod === "settings"
      ? "Announcements / website images"
      : `${M[c.mod].label}: ${Object.values(c.after || c.before || {}).find((x) => typeof x === "string" && x) || c.id}`;
const download = (name, text) => {
  try {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([text], { type: "application/json" }),
    );
    a.download = name;
    a.click();
  } catch {}
};
export function Review() {
  const { drafts, discard, clear, D } = useApp(),
    [note, setNote] = useState(""),
    [msg, setMsg] = useState(""),
    L = Object.entries(drafts);
  const send = async () => {
    const body = {
      type: "farm-changes",
      by: sessionStorage.studioU,
      at: new Date().toISOString(),
      note,
      changes: Object.values(drafts),
    };
    let ok = false,
      count = L.length;
    try {
      if (sessionStorage.studio) {
        const r = await fetch("/api/propose", {
            method: "POST",
            headers: {
              "content-type": "application/json",
              authorization: "Bearer " + sessionStorage.studio,
            },
            body: JSON.stringify(body),
          }),
          j = await r.json().catch(() => ({}));
        ok = r.ok;
        count = j.count || count;
      }
    } catch {}
    if (ok)
      setMsg(
        `✅ ${count} change(s) sent to the Super Admin for approval. Nothing is live until it is merged.`,
      );
    else {
      download(
        `farm-changes-${body.by}-${body.at.slice(0, 10)}.json`,
        JSON.stringify(body),
      );
      setMsg(
        "📄 A changes file was downloaded. Send that file to the Super Admin (WhatsApp/email) — he imports it in Pending changes → Import changes file.",
      );
    }
    clear();
    setNote("");
  };
  return (
    <div>
      <h2>Review & send for approval</h2>
      {msg && <div className="toast">{msg}</div>}
      <div className="card">
        {L.length ? (
          <table>
            <tbody>
              {L.map(([k, c]) => (
                <tr key={k}>
                  <td>
                    {c.op === "delete"
                      ? "🗑 Delete"
                      : c.before
                        ? "✏️ Edit"
                        : "➕ Add"}
                  </td>
                  <td>{name(c)}</td>
                  <td className="act">
                    <button className="btn ghost sm" onClick={() => discard(k)}>
                      Discard
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="empty">
            No drafts yet. Edit any record, then come back here.
          </p>
        )}
      </div>
      <div className="card form">
        <textarea
          rows={2}
          placeholder="Note for the Super Admin (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <div className="row">
          <button className="btn" disabled={!L.length} onClick={send}>
            Send {L.length} change{L.length === 1 ? "" : "s"} for approval
          </button>
        </div>
      </div>
    </div>
  );
}
export function RemoteData() {
  const { T, S, D } = useApp(),
    lists = Object.entries(useApp().lists).map(([k, v]) => ({ k, v }));
  return (
    <div>
      <h2>Data & Backup</h2>
      <div className="card form">
        <h4>Download the whole database</h4>
        <p>
          You can view and export everything. Changes to the live data are made
          by the Super Admin after approval.
        </p>
        <div className="row tools">
          <button
            className="btn"
            onClick={() =>
              download(
                `farm-backup-${new Date().toISOString().slice(0, 10)}.json`,
                JSON.stringify({
                  version: 1,
                  date: new Date().toISOString(),
                  tables: T,
                  lists,
                  settings: S,
                }),
              )
            }
          >
            ⬇ JSON backup (full database)
          </button>
          <button
            className="btn ghost"
            onClick={() => exportXlsx(D, null, "farm-database-report.xlsx")}
          >
            ⬇ Excel workbook (all sheets)
          </button>
        </div>
        <table>
          <tbody>
            {Object.entries(T)
              .filter(([, v]) => v.length)
              .map(([k, v]) => (
                <tr key={k}>
                  <td>{M[k]?.label || k}</td>
                  <td className="num">{v.length} records</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Hasan
