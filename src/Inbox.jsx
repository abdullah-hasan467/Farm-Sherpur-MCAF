import { useEffect, useState } from "react";
import { db, saveSettings } from "./db";
import { MODS } from "../shared/modules";
// Local only: change requests made on the live site, read through the Express dev-server bridge.
export const fetchInbox = () =>
  fetch("/__farm/inbox")
    .then((r) => r.json())
    .catch(() => ({ error: "unreachable" }));
export function useInbox() {
  const [l, setL] = useState([]);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let k = 1;
    const f = () => fetchInbox().then((r) => k && setL(r.proposals || []));
    f();
    const t = setInterval(f, 120000);
    return () => {
      k = 0;
      clearInterval(t);
    };
  }, []);
  return l;
}
const M = Object.fromEntries(MODS.map((m) => [m.k, m])),
  show = (v) =>
    Array.isArray(v)
      ? v.length + " item(s)"
      : v && typeof v === "object"
        ? Object.keys(v).length + " image(s)"
        : v === "" || v == null
          ? "—"
          : String(v);
const keys = (c) =>
    c.mod === "settings"
      ? ["announcements", "images"]
      : M[c.mod].f.filter((f) => f.t !== "c").map((f) => f.k),
  lab = (c, k) =>
    c.mod === "settings" ? k : M[c.mod].f.find((f) => f.k === k)?.l || k;
const title = (c) =>
  c.mod === "settings"
    ? "Announcements / website images"
    : `${M[c.mod].label}: ${Object.values(c.after || c.before || {}).find((x) => typeof x === "string" && x) || c.id}`;
async function current(c) {
  if (c.mod === "settings") {
    const s = (await db.meta.get("settings"))?.v || {};
    return { announcements: s.announcements || [], images: s.images || {} };
  }
  return (await db[c.mod].get(c.id)) || null;
}
async function apply(c) {
  if (c.mod === "settings") return saveSettings(c.after);
  if (c.op === "delete") return db[c.mod].delete(c.id);
  const cur = (await db[c.mod].get(c.id)) || {},
    a = { ...c.after };
  for (const f of M[c.mod].f)
    if (
      f.t === "i" &&
      !(a[f.k] || []).length &&
      (cur[f.k] || []).length &&
      !(c.before?.[f.k] || []).length
    )
      delete a[f.k]; // stripped snapshot photos never erase local photos
  return db[c.mod].put({ ...cur, ...a, rid: c.id });
}
export default function Inbox({ list, onClose, reload, onImport }) {
  const [cur, setCur] = useState({}),
    [off, setOff] = useState({}),
    [busy, setBusy] = useState("");
  useEffect(() => {
    (async () => {
      const o = {};
      for (const p of list)
        for (const c of p.changes) o[p.id + c.mod + c.id] = await current(c);
      setCur(o);
    })();
  }, [list]);
  const done = async (p, status) => {
    setBusy(p.id);
    if (status === "merged")
      for (const c of p.changes) if (!off[p.id + c.mod + c.id]) await apply(c);
    if (!p.id.startsWith("F-"))
      await fetch("/__farm/resolve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: p.id, status }),
      });
    setBusy("");
    reload(p.id);
  };
  return (
    <div className="modal">
      <div className="card" style={{ maxWidth: 920 }}>
        <div className="row">
          <h3>📥 Pending changes ({list.length})</h3>
          <button className="ic" onClick={onClose}>
            ✕
          </button>
        </div>
        <label
          className="btn ghost sm"
          style={{ display: "inline-flex", cursor: "pointer" }}
        >
          Import changes file
          <input
            type="file"
            accept=".json"
            hidden
            onChange={async (e) => {
              try {
                const j = JSON.parse(await e.target.files[0].text());
                const ch = (j.changes || []).filter(
                  (c) =>
                    c &&
                    (c.mod === "settings" || M[c.mod]) &&
                    ["upsert", "delete"].includes(c.op) &&
                    c.id,
                );
                if (ch.length)
                  onImport({
                    id: "F-" + Date.now(),
                    by: String(j.by || "file").slice(0, 40),
                    at: j.at || new Date().toISOString(),
                    note: String(j.note || "").slice(0, 300),
                    changes: ch,
                  });
                else alert("No valid changes in this file");
              } catch {
                alert("Not a valid changes file");
              }
              e.target.value = "";
            }}
          />
        </label>
        {!list.length && <p className="empty">No pending change requests.</p>}
        {list.map((p) => (
          <div key={p.id} className="card">
            <div className="row">
              <b>
                {p.by} proposed {p.changes.length} change(s)
              </b>
              <small>{new Date(p.at).toLocaleString()}</small>
            </div>
            {p.note && <p className="hint">“{p.note}”</p>}
            {p.changes.map((c) => {
              const k = p.id + c.mod + c.id,
                now = cur[k],
                ks =
                  c.op === "delete"
                    ? []
                    : keys(c).filter(
                        (f) =>
                          c.after &&
                          f in c.after &&
                          JSON.stringify(c.after[f]) !==
                            JSON.stringify(
                              now?.[f] ??
                                (typeof c.after[f] === "string"
                                  ? ""
                                  : undefined),
                            ),
                      ),
                clash = ks.filter(
                  (f) =>
                    c.before &&
                    JSON.stringify(c.before[f] ?? "") !==
                      JSON.stringify(now?.[f] ?? ""),
                );
              return (
                <div key={k} className="note y" style={{ display: "block" }}>
                  <label
                    style={{
                      flexDirection: "row",
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={!off[k]}
                      onChange={(e) =>
                        setOff({ ...off, [k]: !e.target.checked })
                      }
                    />
                    <b>
                      {c.op === "delete"
                        ? "🗑 Delete"
                        : c.mod !== "settings" && now
                          ? "✏️ Edit"
                          : c.mod === "settings"
                            ? "✏️ Update"
                            : "➕ Add"}{" "}
                      — {title(c)}
                    </b>
                  </label>
                  {c.op === "upsert" && (
                    <table>
                      <tbody>
                        {ks.map((f) => (
                          <tr key={f}>
                            <td>{lab(c, f)}</td>
                            <td className="hint">{show(now?.[f])}</td>
                            <td>→</td>
                            <td>
                              <b>{show(c.after[f])}</b>
                              {f === "photos" &&
                                c.after.photos.map((x, i) => (
                                  <img
                                    key={i}
                                    src={x}
                                    height="36"
                                    style={{ marginLeft: 6, borderRadius: 4 }}
                                  />
                                ))}
                              {f === "images" &&
                                Object.values(c.after.images).map((x, i) => (
                                  <img
                                    key={i}
                                    src={x}
                                    height="36"
                                    style={{ marginLeft: 6, borderRadius: 4 }}
                                  />
                                ))}
                            </td>
                          </tr>
                        ))}
                        {!ks.length && (
                          <tr>
                            <td className="hint">
                              No difference from your current version.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  )}
                  {clash.length > 0 && (
                    <small className="err">
                      ⚠ You changed {clash.map((f) => lab(c, f)).join(", ")}{" "}
                      locally after this was proposed — review before merging.
                    </small>
                  )}
                </div>
              );
            })}
            <div className="row end">
              <button
                className="btn ghost"
                disabled={busy === p.id}
                onClick={() =>
                  confirm("Reject this request?") && done(p, "rejected")
                }
              >
                Reject all
              </button>
              <button
                className="btn"
                disabled={busy === p.id}
                onClick={() => done(p, "merged")}
              >
                {busy === p.id ? "Merging…" : "Merge selected"}
              </button>
            </div>
          </div>
        ))}
        <small className="hint">
          After merging, your files in VS Code change. Commit and push to
          publish the update on the live site.
        </small>
      </div>
    </div>
  );
}

// Hasan
