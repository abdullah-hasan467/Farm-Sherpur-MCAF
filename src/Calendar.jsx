import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useApp } from "./ctx";
import { today } from "./calc";
import { calendarEvents, monthGrid, KINDS } from "./farmCore";
import { useReminders } from "./Pages";

const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const fd = (d) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" });

export default function FarmCalendar() {
  const { D } = useApp(),
    t = today(),
    [ym, setYm] = useState([+t.slice(0, 4), +t.slice(5, 7) - 1]),
    [sel, setSel] = useState(t),
    [off, setOff] = useState({}),
    rem = useReminders(),
    remKey = JSON.stringify(rem),
    all = useMemo(() => calendarEvents(D, undefined, rem), [D, remKey]),
    ev = all.filter((e) => !off[e.kind]),
    by = useMemo(() => {
      const o = {};
      ev.forEach((e) => (o[e.date] ||= []).push(e));
      return o;
    }, [ev]),
    cells = monthGrid(ym[0], ym[1]),
    go = (n) => {
      const d = new Date(Date.UTC(ym[0], ym[1] + n, 1));
      setYm([d.getUTCFullYear(), d.getUTCMonth()]);
    },
    day = by[sel] || [],
    up = ev.filter((e) => e.date >= t).slice(0, 8);
  return (
    <div>
      <div className="row">
        <h2>Farm Calendar</h2>
        <div className="row tools">
          <button className="btn ghost" aria-label="Previous month" onClick={() => go(-1)}>
            <ChevronLeft size={16} />
          </button>
          <b className="cal-title">
            {MON[ym[1]]} {ym[0]}
          </b>
          <button className="btn ghost" aria-label="Next month" onClick={() => go(1)}>
            <ChevronRight size={16} />
          </button>
          <button
            className="btn ghost"
            onClick={() => {
              setYm([+t.slice(0, 4), +t.slice(5, 7) - 1]);
              setSel(t);
            }}
          >
            Today
          </button>
        </div>
      </div>
      <div className="cal-legend">
        {[...new Set(Object.values(KINDS).map((v) => v.g))].map((g) => (
          <span key={g} className="cal-grp">
            <b>{g}</b>
            {Object.entries(KINDS)
              .filter(([, v]) => v.g === g)
              .map(([k, v]) => (
                <button key={k} className={"cal-chip" + (off[k] ? " off" : "")} onClick={() => setOff({ ...off, [k]: !off[k] })} title={`${all.filter((e) => e.kind === k).length} events`}>
                  <i style={{ background: v.color }} /> {v.label}
                </button>
              ))}
          </span>
        ))}
        <button className="cal-chip" onClick={() => setOff(Object.fromEntries(Object.keys(KINDS).map((k) => [k, false])))}>Show all</button>
        <button className="cal-chip" onClick={() => setOff(Object.fromEntries(Object.keys(KINDS).map((k) => [k, true])))}>Hide all</button>
      </div>
      <div className="cal-wrap">
        <div className="card cal">
          <div className="cal-h">
            {DOW.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="cal-g">
            {cells.map((c) => {
              const L = by[c.date] || [];
              return (
                <button
                  key={c.date}
                  className={"cal-c" + (c.inMonth ? "" : " out") + (c.date === t ? " today" : "") + (c.date === sel ? " sel" : "")}
                  onClick={() => setSel(c.date)}
                >
                  <b>{+c.date.slice(8)}</b>
                  <span className="cal-dots">
                    {L.slice(0, 3).map((e, i) => (
                      <i key={i} style={{ background: KINDS[e.kind].color }} title={e.title} />
                    ))}
                    {L.length > 3 && <em>+{L.length - 3}</em>}
                  </span>
                  <span className="cal-names">
                    {L.slice(0, 2).map((e, i) => (
                      <small key={i} style={{ borderColor: KINDS[e.kind].color }}>
                        {e.title}
                      </small>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="cal-side">
          <div className="card">
            <h4>{fd(sel)}</h4>
            {day.map((e, i) => (
              <Link key={i} to={e.to || "/admin"} className="cal-ev" style={{ "--g": KINDS[e.kind].color }}>
                <i />
                <span>
                  <b>{e.title}</b>
                  <small>
                    {KINDS[e.kind].label}
                    {e.sub ? " · " + e.sub : ""}
                  </small>
                </span>
              </Link>
            ))}
            {!day.length && <p className="empty">Nothing planned for this day.</p>}
          </div>
          <div className="card">
            <h4>Coming up</h4>
            {up.map((e, i) => (
              <Link key={i} to={e.to || "/admin"} className="cal-ev" style={{ "--g": KINDS[e.kind].color }}>
                <i />
                <span>
                  <b>{e.title}</b>
                  <small>
                    {new Date(e.date + "T00:00:00Z").toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" })} · {KINDS[e.kind].label}
                  </small>
                </span>
              </Link>
            ))}
            {!up.length && <p className="empty">No upcoming events.</p>}
          </div>
        </div>
      </div>
      <p className="hint">
        Shows everything from your records automatically: expected births and calvings (goats and cows), pregnancy checks, matings, kidding / calving, miscarriages, vaccinations, treatments and follow-ups, tasks, reminders and alerts, sales, payments pending, orders and inquiries. Click a day to see the details.
      </p>
    </div>
  );
}
