import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ListChecks, Baby, Syringe, HeartPulse, Plus, Search } from "lucide-react";
import { useApp } from "./ctx";
import { today, addDays } from "./calc";
import { planner } from "./farmCore";
import { openPalette } from "./Palette";
import { MOD_ICON } from "./nav";

const SHORT = [
  ["sales", "Add sale"],
  ["milk", "Record milk"],
  ["health", "Health record"],
  ["breeding", "Record mating"],
  ["weights", "Record weight"],
  ["tasks", "New task"],
];
const fd = (d) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });

function Tile({ icon: Ic, color, title, n, lines, to, empty }) {
  return (
    <div className="card today-t" style={{ "--g": color }}>
      <div className="today-h">
        <span className="ic-bub big">
          <Ic size={18} />
        </span>
        <div>
          <small>{title}</small>
          <b>{n}</b>
        </div>
        <Link to={to} className="today-go">
          View
        </Link>
      </div>
      <ul>
        {lines.slice(0, 3).map((l, i) => (
          <li key={i}>{l}</li>
        ))}
        {!lines.length && <li className="mut">{empty}</li>}
      </ul>
    </div>
  );
}

export function QuickActions() {
  return (
    <div className="qa">
      {SHORT.map(([k, l]) => {
        const Ic = MOD_ICON[k] || Plus;
        return (
          <Link key={k} to={`/admin/m/${k}?new=1`} className="qa-i">
            <span className="ic-bub big">
              <Ic size={18} />
            </span>
            {l}
          </Link>
        );
      })}
      <button className="qa-i" onClick={openPalette}>
        <span className="ic-bub big">
          <Search size={18} />
        </span>
        Search
      </button>
    </div>
  );
}

export function TodayPanel() {
  const { D } = useApp(),
    t = today(),
    w = addDays(t, 14),
    P = useMemo(() => planner(D), [D]),
    tasks = (D.tasks || []).filter((k) => !["Done", "Cancelled"].includes(k.status) && k.due && k.due <= addDays(t, 3)).sort((a, b) => a.due.localeCompare(b.due)),
    births = P.due.filter((x) => x.date <= w),
    vac = (D.vaccination || []).filter((v) => ["Overdue", "Due Soon"].includes(v.status)),
    breed = [...P.check, ...P.rebreed];
  return (
    <div>
      <QuickActions />
      <h3 className="sec-t">Today at the farm</h3>
      <div className="today">
        <Tile
          icon={ListChecks}
          color="#2f7de1"
          title="Tasks due (3 days)"
          n={tasks.length}
          to="/admin/m/tasks"
          empty="No tasks due."
          lines={tasks.map((k) => `${k.flag === "Overdue" ? "⚠ " : ""}${k.title} — ${fd(k.due)}`)}
        />
        <Tile
          icon={Baby}
          color="#d9488f"
          title="Births in 14 days"
          n={births.length}
          to="/admin/planner"
          empty="No births expected soon."
          lines={births.map((x) => `${x.tag} — ${fd(x.date)}`)}
        />
        <Tile
          icon={Syringe}
          color="#e08a00"
          title="Vaccinations due"
          n={vac.length}
          to="/admin/m/vaccination"
          empty="All vaccinations up to date."
          lines={vac.map((v) => `${v.tag || v.animalId} — ${v.vaccine || ""} (${v.status})`)}
        />
        <Tile
          icon={HeartPulse}
          color="#7c5cd6"
          title="Breeding actions"
          n={breed.length}
          to="/admin/planner"
          empty="No breeding actions."
          lines={breed.map((x) => `${x.tag} — ${x.note}`)}
        />
      </div>
    </div>
  );
}
