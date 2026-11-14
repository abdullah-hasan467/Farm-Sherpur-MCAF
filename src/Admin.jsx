import { useState, useEffect } from "react";
import {
  Routes,
  Route,
  NavLink,
  Link,
  Navigate,
  useParams,
} from "react-router-dom";
import {
  LayoutDashboard,
  Bell,
  Wallet,
  Settings as Gear,
  Database,
  ChevronDown,
  LogOut,
  Globe,
  Image,
  Send,
  Download,
  Lightbulb,
  History as HistIcon,
} from "lucide-react";
import { ensureSeed, login, resetPw, session, logout } from "./auth";
import { AppProvider, useApp, toggleTheme } from "./ctx";
import { isLocal } from "./env";
import { GROUPS, mod } from "../shared/modules";
import Crud from "./Crud";
import { Dashboard, Reminders, Finance, useReminders } from "./Pages";
import { Settings, Data } from "./Settings";
import Inbox, { fetchInbox } from "./Inbox";
import { RemoteProvider, Review, RemoteData } from "./remote";
import { unlock } from "./vault";
import { SitePage } from "./SiteEditor";
import AdvicesAdmin from "./AdvicesAdmin";
import HistoryPage from "./History";
import { exportXlsx } from "./io";
import logoImg from "../img/Black and White Beef Farm Logo.png";
function Login({ done }) {
  const [mode, setMode] = useState("login"),
    [u, setU] = useState(""),
    [p, setP] = useState(""),
    [c, setC] = useState(""),
    [err, setErr] = useState(""),
    [ok, setOk] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    isLocal && ensureSeed();
  }, []);
  const go = async (e) => {
    e.preventDefault();
    setErr("");
    setOk("");
    setBusy(true);
    try {
      if (!isLocal) {
        try {
          const r = await unlock(u, p);
          sessionStorage.studioK = r.K;
          sessionStorage.studioU = u;
          sessionStorage.studioR = r.role;
          fetch("/api/login", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ u, p }),
          })
            .then((x) => (x.ok ? x.json() : null))
            .then((j) => j && (sessionStorage.studio = j.token))
            .catch(() => {});
          done();
        } catch {
          setErr("Invalid username or password");
        }
      } else {
        await ensureSeed();
        if (mode === "reset") {
          if (p.length < 8)
            setErr("New password must be at least 8 characters");
          else if (await resetPw(u, c, p)) {
            setMode("login");
            setP("");
            setOk("Password reset — please sign in");
          } else setErr("Wrong username or recovery code");
        } else
          (await login(u, p)) ? done() : setErr("Invalid username or password");
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="login">
      <div className="lbrand">
        <img className="logo" src={logoImg} alt="Mahbuba Cattle & Agro Farm" />
        <h1>Mahbuba Cattle & Agro Farm</h1>
        <p>
          {isLocal
            ? "Farm Management System"
            : "Team portal — view the database and propose changes"}
        </p>
      </div>
      <form className="card form" onSubmit={go}>
        <h3>{mode === "reset" ? "Reset password" : "Administrator sign in"}</h3>
        {ok && <small className="okmsg">{ok}</small>}
        <label>
          Username
          <input
            value={u}
            onChange={(e) => setU(e.target.value)}
            autoFocus
            autoComplete="username"
          />
        </label>
        {mode === "reset" && (
          <label>
            Recovery code
            <input value={c} onChange={(e) => setC(e.target.value)} />
          </label>
        )}
        <label>
          {mode === "reset" ? "New password" : "Password"}
          <input
            type="password"
            value={p}
            onChange={(e) => setP(e.target.value)}
            autoComplete="current-password"
          />
        </label>
        {err && <small className="err">{err}</small>}
        {!isLocal && (
          <small className="okmsg">
            Secure team login — your credentials unlock the encrypted database
            in this browser.
          </small>
        )}
        <button className="btn big" disabled={busy}>
          {busy
            ? "Please wait…"
            : mode === "reset"
              ? "Reset password"
              : "Sign in"}
        </button>
        {isLocal ? (
          <a
            href="#/admin"
            onClick={(e) => {
              e.preventDefault();
              setMode(mode === "reset" ? "login" : "reset");
            }}
          >
            {mode === "reset" ? "Back to sign in" : "Forgot password?"}
          </a>
        ) : (
          <small>Forgot your password? Ask the Super Admin.</small>
        )}
        <Link to="/">← Public website</Link>
      </form>
    </div>
  );
}
function SyncBadge() {
  const [s, setS] = useState("saved");
  useEffect(() => {
    const f = (e) => setS(e.detail);
    window.addEventListener("farm-sync", f);
    return () => window.removeEventListener("farm-sync", f);
  }, []);
  return (
    <div className={"sync " + s}>
      {s === "saved"
        ? "✔ Saved to project files"
        : s === "saving"
          ? "Saving…"
          : "⚠ Not saving to files (run npm run dev)"}
    </div>
  );
}
const ModPage = () => {
  const { k } = useParams();
  const m = mod(k);
  if (k === "advices") return <Navigate to="/admin/advices" />;
  return m ? <Crud key={k} mod={m} /> : <Navigate to="/admin" />;
};
function Shell({ out }) {
  const { S, remote, drafts, D } = useApp(),
    sup = isLocal && session()?.role === "super",
    n = useReminders().length,
    [open, setOpen] = useState({
      Livestock: 1,
      Production: 1,
      Finance: 1,
      Customers: 1,
      Website: 1,
    }),
    [show, setShow] = useState(false),
    [shown, setShown] = useState(false),
    [tick, setTick] = useState(0),
    [box, setBox] = useState([]),
    [inboxErr, setInboxErr] = useState(""),
    [imp, setImp] = useState([]);
  useEffect(() => {
    if (!sup) return;
    fetchInbox().then((r) => {
      setInboxErr(r.error || "");
      setBox(r.proposals || []);
      if ((r.proposals || []).length && !shown) {
        setShown(true);
        setShow(true);
      }
    });
  }, [tick]);
  const nd = Object.keys(drafts || {}).length;
  return (
    <div className="shell">
      {show && (
        <Inbox
          list={[...box, ...imp]}
          onClose={() => setShow(false)}
          onImport={(p) => setImp((l) => [...l, p])}
          reload={(id) =>
            String(id || "").startsWith("F-")
              ? setImp((l) => l.filter((x) => x.id !== id))
              : setTick((t) => t + 1)
          }
        />
      )}
      <aside>
        <div className="brand">
          <img src={S.logo || logoImg} alt="" /> <span>{S.name}</span>
        </div>
        {remote ? (
          <div className="sync saved">
            👤 {sessionStorage.studioU} ·{" "}
            {sessionStorage.studioR === "super" ? "Super Admin" : "Admin"}
            <br />
            Edits are sent for approval
          </div>
        ) : (
          <SyncBadge />
        )}
        {sup && (
          <button
            className="grp"
            onClick={() => setShow(true)}
            title={
              inboxErr === "not-configured"
                ? "Set SITE_URL and SESSION_SECRET in .env"
                : ""
            }
          >
            📥 Pending changes{" "}
            {box.length > 0 ? `(${box.length})` : inboxErr ? "(off)" : ""}
          </button>
        )}
        <NavLink to="/admin" end>
          <LayoutDashboard size={16} /> Dashboard
        </NavLink>
        <NavLink to="/admin/notifications">
          <Bell size={16} /> Notifications {n > 0 && <em>{n}</em>}
        </NavLink>
        <NavLink to="/admin/finance">
          <Wallet size={16} /> Financial Reports
        </NavLink>
        <NavLink to="/admin/history">
          <HistIcon size={16} /> History & Reports
        </NavLink>
        {GROUPS.map(([g, ks]) => (
          <div key={g}>
            <button
              className="grp"
              onClick={() => setOpen({ ...open, [g]: !open[g] })}
            >
              {g}
              <ChevronDown size={14} />
            </button>
            {open[g] &&
              ks.map((k) => (
                <NavLink key={k} to={"/admin/m/" + k} className="sub">
                  {mod(k).label}
                </NavLink>
              ))}
          </div>
        ))}
        <NavLink to="/admin/advices">
          <Lightbulb size={16} /> Advices
        </NavLink>
        {remote ? (
          <>
            <NavLink to="/admin/site">
              <Image size={16} /> Images & announcements
            </NavLink>
            <NavLink to="/admin/review">
              <Send size={16} /> Review & send {nd > 0 && <em>{nd}</em>}
            </NavLink>
            <NavLink to="/admin/data">
              <Database size={16} /> Data & Backup
            </NavLink>
          </>
        ) : (
          <>
            <NavLink to="/admin/settings">
              <Gear size={16} /> Settings & Images
            </NavLink>
            <NavLink to="/admin/data">
              <Database size={16} /> Data & Backup
            </NavLink>
          </>
        )}
        <Link to="/">
          <Globe size={16} /> View public site
        </Link>
        <button className="grp" onClick={toggleTheme}>
          ☀/🌙 Day / Night
        </button>
        <button className="grp" onClick={out}>
          <LogOut size={14} /> Logout
        </button>
      </aside>
      <main>
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="notifications" element={<Reminders />} />
          <Route path="finance" element={<Finance />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="history/:tag" element={<HistoryPage />} />
          <Route path="m/:k" element={<ModPage />} />
          <Route path="advices" element={<AdvicesAdmin />} />
          {remote ? (
            <>
              <Route path="site" element={<SitePage />} />
              <Route path="review" element={<Review />} />
              <Route path="data" element={<RemoteData />} />
            </>
          ) : (
            <>
              <Route path="settings" element={<Settings />} />
              <Route path="data" element={<Data />} />
            </>
          )}
          <Route path="*" element={<Navigate to="/admin" />} />
        </Routes>
      </main>
    </div>
  );
}
export default function Admin() {
  const cur = () =>
      isLocal
        ? session()
        : sessionStorage.studioK
          ? { u: sessionStorage.studioU }
          : null,
    [s, setS] = useState(cur);
  const out = () => {
    if (isLocal) logout();
    else
      ["studio", "studioU", "studioR", "studioK"].forEach((k) =>
        sessionStorage.removeItem(k),
      );
    setS(null);
  };
  if (!s) return <Login done={() => setS(cur())} />;
  return isLocal ? (
    <AppProvider>
      <Shell out={out} />
    </AppProvider>
  ) : (
    <RemoteProvider K={sessionStorage.studioK} onAuthFail={out}>
      <Shell out={out} />
    </RemoteProvider>
  );
}
// Hasan
