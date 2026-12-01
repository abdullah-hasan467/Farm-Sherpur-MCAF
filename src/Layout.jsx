import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  Menu,
  Search,
  Plus,
  Bell,
  Sun,
  Moon,
  ChevronDown,
  LogOut,
  Globe,
  Settings as Gear,
  Database,
  Inbox as InboxIcon,
  UserCheck,
  KeyRound,
  LayoutDashboard,
  PawPrint,
  CalendarDays,
  Maximize,
  Minimize,
  PanelLeftClose,
  PanelLeftOpen,
  Settings as GearIcon,
} from "lucide-react";
import Avatar from "./Avatar";
import { useApp, toggleTheme } from "./ctx";
import { navFor, QUICK } from "./nav";
import { roleNow, ROLE_LABEL } from "./apiMode";
import { openPalette } from "./Palette";
import { openSettings } from "./uiBus";
import ChangePassword from "./ChangePassword";
import { apiOn } from "./env";

// small hook: dropdown that closes on outside click / Escape
function useMenu() {
  const [open, setOpen] = useState(false),
    ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const f = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false),
      k = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", f);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", f);
      document.removeEventListener("keydown", k);
    };
  }, [open]);
  return { open, setOpen, ref };
}
export function useSync() {
  const [s, setS] = useState("saved");
  useEffect(() => {
    const f = (e) => setS(e.detail);
    window.addEventListener("farm-sync", f);
    return () => window.removeEventListener("farm-sync", f);
  }, []);
  return s;
}
const isDark = () => document.documentElement.classList.contains("dark");

export function Topbar({ S, logo, photo, wide, onWide, remote, user, role, reminders, onMenu, onLogout, pending, onPending, inboxErr, sup }) {
  const quick = useMenu(),
    bell = useMenu(),
    me = useMenu(),
    sync = useSync(),
    [pwOpen, setPwOpen] = useState(false),
    [dark, setDark] = useState(isDark()),
    [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const f = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  const goFull = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
  useEffect(() => {
    const f = () => setDark(isDark());
    window.addEventListener("prefs", f);
    return () => window.removeEventListener("prefs", f);
  }, []);
  return (
    <>
    {pwOpen && <ChangePassword onClose={() => setPwOpen(false)} />}
    <header className="atb">
      <div className="tb-l">
        <button className="tb-btn only-m" aria-label="Menu" onClick={onMenu}>
          <Menu size={20} />
        </button>
        <button className="tb-btn only-d" aria-label="Show / hide menu" title={wide ? "Show menu" : "Hide menu (wider screen)"} onClick={onWide}>
          {wide ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
        </button>
        <Link to="/admin" className="tb-brand">
          <img src={logo} alt="" />
          <b>{S.name}</b>
        </Link>
      </div>
      <button className="tb-search" onClick={openPalette} aria-label="Search">
        <Search size={16} />
        <span>Search animals, pages, records…</span>
        <kbd>Ctrl K</kbd>
      </button>
      <div className="tb-r">
        <button className="tb-btn only-m" aria-label="Search" onClick={openPalette}>
          <Search size={19} />
        </button>
        {sup && (
          <button
            className="tb-pill"
            onClick={onPending}
            title={inboxErr === "not-configured" ? "Set SITE_URL and SESSION_SECRET in .env" : "Changes sent by your team"}
          >
            <InboxIcon size={15} /> Pending {pending > 0 ? `(${pending})` : inboxErr ? "(off)" : ""}
          </button>
        )}
        <button className="tb-btn tb-hide-m" aria-label="Full screen" title={full ? "Exit full screen" : "Full screen"} onClick={goFull}>
          {full ? <Minimize size={18} /> : <Maximize size={18} />}
        </button>
        <div className="tb-dd tb-hide-m" ref={quick.ref}>
          <button className="tb-btn" aria-label="Quick add" title="Quick add" onClick={() => quick.setOpen(!quick.open)}>
            <Plus size={20} />
          </button>
          {quick.open && (
            <div className="adrop dd-q" onClick={() => quick.setOpen(false)}>
              <div className="dd-h">Quick add</div>
              {QUICK.map((x) => (
                <Link key={x.k} to={x.to} className="dd-i">
                  <span className="ic-bub">{x.icon && <x.icon size={15} />}</span>
                  {x.label}
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="tb-dd" ref={bell.ref}>
          <button className="tb-btn" aria-label="Notifications" onClick={() => bell.setOpen(!bell.open)}>
            <Bell size={19} />
            {reminders.length > 0 && <em className="tb-badge">{reminders.length > 99 ? "99+" : reminders.length}</em>}
          </button>
          {bell.open && (
            <div className="adrop dd-n" onClick={() => bell.setOpen(false)}>
              <div className="dd-h">Notifications</div>
              {reminders.slice(0, 7).map((x, i) => (
                <Link to="/admin/notifications" key={i} className="dd-i nt">
                  <span className={"dot " + x[0]} />
                  <span>
                    <b>{x[1]}</b>
                    <small>{x[2]}</small>
                  </span>
                </Link>
              ))}
              {!reminders.length && <p className="empty">🟢 Nothing needs attention.</p>}
              <Link to="/admin/notifications" className="dd-all">
                See all notifications
              </Link>
            </div>
          )}
        </div>
        <button className="tb-btn" style={roleNow() === "super" ? undefined : { display: "none" }} aria-label="Settings" title="Settings for this page" onClick={() => openSettings("lists")}>
          <GearIcon size={18} />
        </button>
        <button
          className="tb-btn"
          aria-label="Day / night"
          title="Day / Night"
          onClick={() => {
            toggleTheme();
            setDark(!dark);
          }}
        >
          {dark ? <Sun size={19} /> : <Moon size={19} />}
        </button>
        <div className="tb-dd" ref={me.ref}>
          <button className="tb-me" aria-label="Account" onClick={() => me.setOpen(!me.open)}>
            <Avatar name={user || S.name} photo={photo} />
            <i className={"sdot " + sync} title={sync === "saved" ? "Saved" : sync === "saving" ? "Saving…" : "Not saving"} />
          </button>
          {me.open && (
            <div className="adrop dd-me" onClick={() => me.setOpen(false)}>
              <div className="dd-who">
                <Avatar name={user || S.name} photo={photo} big />
                <div>
                  <b>{user || "Administrator"}</b>
                  <small>{ROLE_LABEL[role] || "Administrator"}</small>
                </div>
              </div>
              <div className={"dd-sync " + sync}>
                {remote
                  ? "Edits are sent for approval"
                  : sync === "saved"
                    ? "✔ Saved to project files"
                    : sync === "saving"
                      ? "Saving…"
                      : "⚠ Not saving to files (run npm run dev)"}
              </div>
              {!remote && role === "super" && (
                <Link to="/admin/settings" className="dd-i">
                  <span className="ic-bub"><Gear size={15} /></span> Settings & Images
                </Link>
              )}
              {role === "super" && (
                <>
                  <Link to="/admin/activity" className="dd-i">
                    <span className="ic-bub"><UserCheck size={15} /></span> Login / Logout Report
                  </Link>
                  <Link to="/admin/data" className="dd-i">
                    <span className="ic-bub"><Database size={15} /></span> Data & Backup
                  </Link>
                </>
              )}
              <Link to="/" className="dd-i">
                <span className="ic-bub"><Globe size={15} /></span> View public site
              </Link>
              {apiOn && (
                <button className="dd-i" onClick={() => setPwOpen(true)}>
                  <span className="ic-bub"><KeyRound size={15} /></span> Change password
                </button>
              )}
              <button className="dd-i" onClick={onLogout}>
                <span className="ic-bub"><LogOut size={15} /></span> Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
    </>
  );
}

export function Sidebar({ remote, open, setOpen, badges, drawer, close }) {
  const loc = useLocation(),
    nav = navFor(remote, roleNow());
  // a section opens by itself when you are on one of its pages; manual open/close is remembered
  useEffect(() => {
    const g = nav.find((s) => s.items.some((x) => (x.end ? loc.pathname === x.to : loc.pathname.startsWith(x.to) && x.to !== "/admin")));
    if (g && !open[g.title]) setOpen({ ...open, [g.title]: true });
  }, [loc.pathname]);
  return (
    <nav className={"side" + (drawer ? " open" : "")} aria-label="Main menu">
      {nav.map((s) => (
        <div key={s.title} className={"sg" + (open[s.title] ? " open" : "")} style={{ "--g": s.color }}>
          <button className="sg-h" onClick={() => setOpen({ ...open, [s.title]: !open[s.title] })} aria-expanded={!!open[s.title]}>
            <span>{s.title}</span>
            <ChevronDown size={14} />
          </button>
          <div className="sg-b">
            <div>
              {s.items.map((x) => (
                <NavLink key={x.to} to={x.to} end={x.end} className="si" onClick={close}>
                  <span className="si-ic">{x.icon && <x.icon size={17} />}</span>
                  <span className="si-t">{x.label}</span>
                  {x.badge && badges[x.badge] > 0 && <em>{badges[x.badge]}</em>}
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      ))}
      <p className="side-foot">
        Tip: press <kbd>Ctrl</kbd> <kbd>K</kbd> to search anything.
      </p>
    </nav>
  );
}

export function MobileBar({ onMenu }) {
  const quick = useMenu();
  return (
    <div className="mbar">
      <NavLink to="/admin" end>
        <LayoutDashboard size={20} />
        <span>Home</span>
      </NavLink>
      <NavLink to="/admin/m/animals">
        <PawPrint size={20} />
        <span>Animals</span>
      </NavLink>
      <div className="mb-plus" ref={quick.ref}>
        <button aria-label="Quick add" onClick={() => quick.setOpen(!quick.open)}>
          <Plus size={24} />
        </button>
        {quick.open && (
          <div className="adrop dd-q up" onClick={() => quick.setOpen(false)}>
            <div className="dd-h">Quick add</div>
            {QUICK.map((x) => (
              <Link key={x.k} to={x.to} className="dd-i">
                <span className="ic-bub">{x.icon && <x.icon size={15} />}</span>
                {x.label}
              </Link>
            ))}
          </div>
        )}
      </div>
      <NavLink to="/admin/calendar">
        <CalendarDays size={20} />
        <span>Calendar</span>
      </NavLink>
      <button onClick={onMenu}>
        <Menu size={20} />
        <span>Menu</span>
      </button>
    </div>
  );
}
