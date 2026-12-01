import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { X, SlidersHorizontal, Type, ListChecks, Users, Wrench } from "lucide-react";
import { useApp, toggleTheme } from "./ctx";
import { saveSettings } from "./db";
import { FONTS } from "./fonts";
import { session } from "./auth";
import { LISTS, MODS, mod } from "../shared/modules";
import { ListManager } from "./Crud";
import { Team } from "./Settings";
import TeamApi from "./TeamApi";
import { apiOn } from "./env";
import { roleNow } from "./apiMode";


const LIVESTOCK = ["animalType", "breed", "gender", "shed", "pen", "health", "breeding", "vaccine", "medicine"];
const FINANCE = ["expCat", "saleCat", "payStatus", "payMethod", "customer", "supplier", "investor", "invType"];
// which dropdown lists belong to the page you are on
function listsFor(path) {
  const m = path.match(/^\/admin\/m\/([^/?]+)/);
  if (m) {
    const md = mod(m[1]);
    return { title: md?.label || "this page", keys: [...new Set((md?.f || []).map((f) => f.list).filter(Boolean))] };
  }
  if (/^\/admin\/(planner|history|calendar)/.test(path)) return { title: "Livestock", keys: LIVESTOCK };
  if (/^\/admin\/finance/.test(path)) return { title: "Finance", keys: FINANCE };
  return { title: "the whole farm", keys: LISTS.map((l) => l[0]) };
}

// Settings that are reachable from EVERY admin page (top-bar gear or "Page settings" button)
export default function PageSettings() {
  const { S, lists, api, remote } = useApp(),
    loc = useLocation(),
    [open, setOpen] = useState(false),
    [tab, setTab] = useState("lists"),
    ctx = useMemo(() => listsFor(loc.pathname), [loc.pathname]),
    isSuper = roleNow() === "super",
    label = (k) => LISTS.find((l) => l[0] === k)?.[1] || k;
  useEffect(() => {
    const f = (e) => {
      setTab(e.detail || "lists");
      setOpen(true);
    };
    window.addEventListener("open-settings", f);
    return () => window.removeEventListener("open-settings", f);
  }, []);
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  if (!open) return null;
  const set = (patch) => saveSettings(patch);
  const Tab = ({ id, icon: Ic, children }) => (
    <button className={"ps-tab" + (tab === id ? " on" : "")} onClick={() => setTab(id)}>
      <Ic size={15} /> {children}
    </button>
  );
  return (
    <div className="modal ps-back" onMouseDown={() => setOpen(false)}>
      <div className="card ps" role="dialog" aria-label="Settings" onMouseDown={(e) => e.stopPropagation()}>
        <div className="row ps-h">
          <div>
            <h3>Settings</h3>
            <small className="mut">for {ctx.title}</small>
          </div>
          <button className="ic" aria-label="Close" onClick={() => setOpen(false)}>
            <X size={18} />
          </button>
        </div>
        <div className="ps-tabs">
          <Tab id="lists" icon={ListChecks}>Dropdown lists</Tab>
          <Tab id="display" icon={Type}>Fonts & text size</Tab>
          <Tab id="team" icon={Users}>Admins</Tab>
          <Tab id="more" icon={Wrench}>More</Tab>
        </div>
        <div className="ps-body">
          {!isSuper && <p className="hint">Only a Super Admin can change settings, dropdown lists and accounts.</p>}
          {isSuper && tab === "lists" && (
            <>
              <p className="hint">Add or delete the choices that appear in the dropdowns of {ctx.title}. Records that already use a deleted choice keep their value.</p>
              {!api.setList ? (
                <p className="hint">Lists are managed on the main computer by the Super Admin.</p>
              ) : ctx.keys.length ? (
                ctx.keys.map((k) => <ListManager key={k} list={k} label={label(k)} items={lists[k] || []} onSave={(v) => api.setList(k, v)} />)
              ) : (
                <p className="empty">This page has no dropdown lists.</p>
              )}
            </>
          )}
          {isSuper && tab === "display" &&
            (remote ? (
              <p className="hint">Fonts and colours are set on the main computer (Settings → Farm identity).</p>
            ) : (
              <div className="grid">
                <label>
                  Body font
                  <select value={S.font} onChange={(e) => set({ font: e.target.value })}>
                    {FONTS.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Heading font
                  <select value={S.headFont} onChange={(e) => set({ headFont: e.target.value })}>
                    {FONTS.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Text size: {S.fontScale}%
                  <input type="range" min="85" max="130" value={S.fontScale} onChange={(e) => set({ fontScale: +e.target.value })} />
                </label>
                <label>
                  Primary colour
                  <input type="color" value={S.primary} onChange={(e) => set({ primary: e.target.value })} />
                </label>
                <label>
                  Accent colour
                  <input type="color" value={S.accent} onChange={(e) => set({ accent: e.target.value })} />
                </label>
                <label>
                  Day / night
                  <button type="button" className="btn ghost" onClick={toggleTheme}>
                    Switch day / night
                  </button>
                </label>
                <p className="hint wide">Changes apply immediately to the whole admin and the public website. For every colour (text, headlines, backgrounds) open <Link to="/admin/theme" className="btn ghost">Theme & Colours</Link></p>
              </div>
            ))}
          {tab === "team" && (isSuper ? apiOn ? <TeamApi /> : <Team /> : <p className="hint">Only the Super Admin can add or delete administrators.</p>)}
          {tab === "more" && (
            <div className="ps-links">
              {!remote && <Link to="/admin/settings" className="btn ghost">Full Settings & Images</Link>}
              <Link to="/admin/data" className="btn ghost">Data & Backup</Link>
              <Link to="/admin/activity" className="btn ghost">Login / Logout Report</Link>
              <Link to="/admin/history" className="btn ghost">History & Reports</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
