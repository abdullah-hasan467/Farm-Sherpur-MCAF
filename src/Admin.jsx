import { useState, useEffect } from "react";
import { Routes, Route, Link, Navigate, useParams, useLocation } from "react-router-dom";
import { ensureSeed, login, resetPw, session, logout } from "./auth";
import { AppProvider, useApp } from "./ctx";
import { isLocal, apiOn } from "./env";
import { apiLogin, apiLogout, useApiUser, roleNow, ROLE_LABEL } from "./apiMode";
import { mod } from "../shared/modules";
import Crud from "./Crud";
import { Dashboard, Reminders, Finance, useReminders } from "./Pages";
import { Settings, Data } from "./Settings";
import Inbox, { fetchInbox } from "./Inbox";
import { RemoteProvider, Review, RemoteData } from "./remote";
import { unlock } from "./vault";
import { SitePage } from "./SiteEditor";
import AdvicesAdmin from "./AdvicesAdmin";
import HistoryPage from "./History";
import Planner from "./Planner";
import FarmCalendar from "./Calendar";
import { Topbar, Sidebar, MobileBar } from "./Layout";
import Palette from "./Palette";
import PageSettings from "./PageSettings";
import { Toaster } from "./toast";
import ActivityLog from "./ActivityLog";
import Alpona from "./Alpona";
import ThemeStudio from "./ThemeStudio";
import { logAuth } from "./activity";
import { toast } from "./toast";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "./db";
import "./admin.css";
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
    isLocal && !apiOn && ensureSeed();
  }, []);
  const go = async (e) => {
    e.preventDefault();
    setErr("");
    setOk("");
    setBusy(true);
    try {
      if (apiOn) {
        try {
          await apiLogin(u, p);
          done();
        } catch (e) {
          setErr(e.message || "Invalid username or password");
        }
      } else if (!isLocal) {
        try {
          const r = await unlock(u, p);
          sessionStorage.studioK = r.K;
          sessionStorage.studioU = u;
          sessionStorage.studioR = r.role;
          logAuth("login", u, r.role);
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
          logAuth("failed", u);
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
        } else if (await login(u, p)) {
          logAuth("login", u, session()?.role);
          done();
        } else {
          logAuth("failed", u);
          setErr("Invalid username or password");
        }
      }
    } finally {
      setBusy(false);
    }
  };
  const tilt = (e) => {
    const c = e.currentTarget.querySelector(".lcard");
    if (!c) return;
    const r = e.currentTarget.getBoundingClientRect();
    c.style.setProperty("--rx", ((e.clientY - r.top) / r.height - 0.5) * -7 + "deg");
    c.style.setProperty("--ry", ((e.clientX - r.left) / r.width - 0.5) * 9 + "deg");
  };
  const untilt = (e) => {
    const c = e.currentTarget.querySelector(".lcard");
    c?.style.setProperty("--rx", "0deg");
    c?.style.setProperty("--ry", "0deg");
  };
  return (
    <div className="login" onMouseMove={tilt} onMouseLeave={untilt}>
      <Alpona />
      <div className="lstage">
      <div className="lbrand">
        <img className="logo" src={logoImg} alt="Mahbuba Cattle & Agro Farm" />
        <h1>Mahbuba Cattle & Agro Farm</h1>
        <p>
          {isLocal
            ? "Farm Management System"
            : "Team portal — view the database and propose changes"}
        </p>
      </div>
      <form className="card form lcard" onSubmit={go}>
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
        {isLocal && !apiOn ? (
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
    </div>
  );
}
const NoAccess = () => (
  <div className="card">
    <h3>Super Admin only</h3>
    <p className="hint">Your account cannot open this page. Ask a Super Admin if you need a change.</p>
  </div>
);
const ModPage = () => {
  const { k } = useParams();
  const m = mod(k);
  if (k === "advices") return <Navigate to="/admin/advices" />;
  return m ? <Crud key={k} mod={m} /> : <Navigate to="/admin" />;
};
function Shell({ out }) {
  const { S, remote, drafts } = useApp(),
    sup = isLocal && !apiOn && session()?.role === "super",
    rem = useReminders(),
    loc = useLocation(),
    [open, setOpenRaw] = useState(() => {
      try {
        return JSON.parse(localStorage.navOpen);
      } catch {
        return { Overview: 1, Livestock: 1, Production: 1, Finance: 1, System: 1 };
      }
    }),
    [drawer, setDrawer] = useState(false),
    [wide, setWide] = useState(() => localStorage.navHide === "1"),
    [show, setShow] = useState(false),
    [shown, setShown] = useState(false),
    [tick, setTick] = useState(0),
    [box, setBox] = useState([]),
    [inboxErr, setInboxErr] = useState(""),
    [imp, setImp] = useState([]);
  const setOpen = (v) => {
    setOpenRaw(v);
    try {
      localStorage.navOpen = JSON.stringify(v);
    } catch {}
  };
  useEffect(() => setDrawer(false), [loc.pathname]);
  // sign out automatically after 30 minutes without any activity
  useEffect(() => {
    let t;
    const reset = () => {
        clearTimeout(t);
        t = setTimeout(() => {
          toast("Signed out after 30 minutes of inactivity", "info");
          out();
        }, 30 * 60 * 1000);
      },
      ev = ["mousemove", "keydown", "click", "touchstart", "scroll"];
    ev.forEach((e) => addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(t);
      ev.forEach((e) => removeEventListener(e, reset));
    };
  }, []);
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
  const nd = Object.keys(drafts || {}).length,
    user = remote ? sessionStorage.studioU : session()?.u,
    role = remote ? sessionStorage.studioR : session()?.role,
    meLocal = useLiveQuery(() => (user ? db.users.get(user) : undefined), [user]),
    meApi = useApiUser(),
    me = apiOn ? meApi : meLocal,
    isSuper = role === "super",
    only = (el) => (isSuper ? el : <NoAccess />);
  return (
    <div className="shell app">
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
      <Topbar
        S={S}
        logo={S.logo || logoImg}
        photo={me?.photo}
        wide={wide}
        onWide={() => {
          localStorage.navHide = wide ? "0" : "1";
          setWide(!wide);
        }}
        remote={remote}
        user={user}
        role={role}
        reminders={rem}
        onMenu={() => setDrawer(true)}
        onLogout={out}
        sup={sup}
        pending={box.length}
        inboxErr={inboxErr}
        onPending={() => setShow(true)}
      />
      <div className={"app-body" + (wide ? " nomenu" : "")}>
        <Sidebar
          remote={remote}
          open={open}
          setOpen={setOpen}
          badges={{ n: rem.length, d: nd }}
          drawer={drawer}
          close={() => setDrawer(false)}
        />
        {drawer && <div className="scrim" onClick={() => setDrawer(false)} />}
        <div className="content">
          <div className="page" key={loc.pathname}>
            <Routes>
              <Route index element={<Dashboard />} />
              <Route path="notifications" element={<Reminders />} />
              <Route path="finance" element={<Finance />} />
              <Route path="activity" element={only(<ActivityLog />)} />
              <Route path="theme" element={only(<ThemeStudio />)} />
              <Route path="calendar" element={<FarmCalendar />} />
              <Route path="planner" element={<Planner />} />
              <Route path="history" element={<HistoryPage />} />
              <Route path="history/:tag" element={<HistoryPage />} />
              <Route path="m/:k" element={<ModPage />} />
              <Route path="advices" element={<AdvicesAdmin />} />
              {remote ? (
                <>
                  <Route path="site" element={<SitePage />} />
                  <Route path="review" element={<Review />} />
                  <Route path="data" element={only(<RemoteData />)} />
                </>
              ) : (
                <>
                  <Route path="settings" element={only(<Settings />)} />
                  <Route path="data" element={only(<Data />)} />
                </>
              )}
              <Route path="*" element={<Navigate to="/admin" />} />
            </Routes>
          </div>
        </div>
      </div>
      <MobileBar onMenu={() => setDrawer(true)} />
      <Palette />
      <PageSettings />
      <Toaster />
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
    const w = cur();
    if (w) logAuth("logout", w.u, w.role || sessionStorage.studioR);
    if (apiOn) apiLogout().then(() => setS(null));
    else if (isLocal) logout();
    else
      ["studio", "studioU", "studioR", "studioK"].forEach((k) =>
        sessionStorage.removeItem(k),
      );
    if (!apiOn) setS(null);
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
