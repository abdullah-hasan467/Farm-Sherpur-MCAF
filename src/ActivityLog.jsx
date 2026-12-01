import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { LogIn, LogOut, ShieldAlert, UserCheck, Download, Trash2 } from "lucide-react";
import { db } from "./db";
import { useApp } from "./ctx";
import Avatar from "./Avatar";
import { AUTH_KEY, clearAuthLog, fmtDur } from "./activity";
import { activityPdf, savePdf } from "./reportPdf";
import { toast } from "./toast";
import { apiOn } from "./env";
import { http, ROLE_LABEL } from "./apiMode";
import { useEffect } from "react";

const LABEL = { login: "Login", logout: "Logout", failed: "Failed login", account: "Account change" };
const ymd = (t) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const dt = (t) => new Date(t).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const tm = (t) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export default function ActivityLog() {
  const { S } = useApp(),
    recL = useLiveQuery(() => db.meta.get(AUTH_KEY), []),
    usersL = useLiveQuery(() => db.users.toArray(), []) || [],
    [srv, setSrv] = useState(null),
    loadSrv = () => http("GET", "/authlog").then(setSrv).catch(() => {}),
    rec = apiOn ? { v: srv?.log || [] } : recL,
    users = apiOn ? Object.entries(srv?.photos || {}).map(([u, photo]) => ({ u, photo })) : usersL,
    [u, setU] = useState(""),
    [k, setK] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [page, setPage] = useState(0);
  useEffect(() => {
    if (!apiOn) return;
    loadSrv();
    const t = setInterval(loadSrv, 15000);
    return () => clearInterval(t);
  }, []);
  const photo = useMemo(() => Object.fromEntries(users.map((x) => [x.u, x.photo])), [users]);
  // newest first, with session length on every logout
  const all = useMemo(() => {
    const asc = [...(rec?.v || [])].reverse(),
      open = {},
      out = asc.map((e) => {
        let len = "";
        if (e.kind === "login") open[e.u] = e.t;
        else if (e.kind === "logout" && open[e.u]) {
          len = fmtDur(new Date(e.t) - new Date(open[e.u]));
          delete open[e.u];
        }
        return { ...e, label: LABEL[e.kind] || e.kind, len };
      });
    return out.reverse();
  }, [rec]);
  const rows = all.filter((e) => (!u || e.u === u) && (!k || e.kind === k) && (!from || ymd(e.t) >= from) && (!to || ymd(e.t) <= to)),
    N = 20,
    pg = rows.slice(page * N, page * N + N),
    td = ymd(new Date()),
    today = all.filter((e) => ymd(e.t) === td),
    names = [...new Set(all.map((e) => e.u))],
    last = {};
  [...all].reverse().forEach((e) => e.kind !== "failed" && (last[e.u] = e));
  const online = Object.values(last).filter((e) => e.kind === "login" && Date.now() - new Date(e.t) < 8 * 36e5);
  const Card = ({ ic: Ic, t, v, s }) => (
    <div className="card stat">
      <span>
        <Ic size={13} /> {t}
      </span>
      <b>{v}</b>
      {s && <small>{s}</small>}
    </div>
  );
  const pdf = () => {
    const r = rows.map((e) => ({ ...e, date: dt(e.t), time: tm(e.t) }));
    const { doc, name } = activityPdf(r, S, from || to ? `${from || "start"} to ${to || "today"}` : "All dates");
    savePdf(doc, name);
  };
  return (
    <div>
      <div className="row">
        <h2>Login / Logout Report</h2>
        <div className="row tools">
          <button className="btn" onClick={pdf} disabled={!rows.length}>
            <Download size={15} /> Download PDF
          </button>
          <button
            className="btn ghost"
            disabled={!all.length}
            onClick={async () => {
              if (confirm("Clear the whole login / logout report?")) {
                apiOn ? (await http("DELETE", "/authlog"), await loadSrv()) : await clearAuthLog();
                toast("Report cleared", "info");
              }
            }}
          >
            <Trash2 size={15} /> Clear
          </button>
        </div>
      </div>
      <p className="hint">Every sign-in, sign-out and failed sign-in on this computer is recorded here with the user’s picture, date, time and device. Add or change a user’s picture in Settings → Team.</p>
      <div className="stats">
        <Card ic={LogIn} t="Logins today" v={today.filter((e) => e.kind === "login").length} />
        <Card ic={LogOut} t="Logouts today" v={today.filter((e) => e.kind === "logout").length} />
        <Card ic={ShieldAlert} t="Failed attempts today" v={today.filter((e) => e.kind === "failed").length} />
        <Card ic={UserCheck} t="Signed in now" v={online.length} s={online.map((e) => e.u).join(", ")} />
      </div>
      <div className="row tools">
        <select value={u} onChange={(e) => { setU(e.target.value); setPage(0); }}>
          <option value="">All users</option>
          {names.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <select value={k} onChange={(e) => { setK(e.target.value); setPage(0); }}>
          <option value="">All actions</option>
          {Object.entries(LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <label>From <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} /></label>
        <label>To <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} /></label>
      </div>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              {["User", "Role", "Action", "Date", "Time", "Device", "Session length"].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pg.map((e) => (
              <tr key={e.id}>
                <td>
                  <span className="who">
                    <Avatar name={e.u} photo={photo[e.u]} />
                    <b>{e.u || "—"}</b>
                  </span>
                </td>
                <td>{ROLE_LABEL[e.role] || ""}</td>
                <td>
                  <span className={"b " + (e.kind === "login" ? "g" : e.kind === "failed" ? "r" : e.kind === "account" ? "y" : "n")}>{e.label}</span>
                </td>
                <td>{dt(e.t)}</td>
                <td>{tm(e.t)}</td>
                <td>{e.note || e.dev}</td>
                <td>{e.len}</td>
              </tr>
            ))}
            {!pg.length && (
              <tr>
                <td colSpan={7} className="empty">
                  {all.length ? "Nothing matches the filters." : "No sign-ins recorded yet — they appear here from now on."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="row end pager">
        <span>{rows.length} entries</span>
        <button className="btn ghost" disabled={!page} onClick={() => setPage(page - 1)}>Prev</button>
        <span>Page {page + 1}/{Math.max(1, Math.ceil(rows.length / N))}</span>
        <button className="btn ghost" disabled={(page + 1) * N >= rows.length} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}
