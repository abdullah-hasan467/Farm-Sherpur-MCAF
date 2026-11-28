import { useMemo } from "react";
import { Link } from "react-router-dom";
import { HeartPulse, Baby, Stethoscope, RefreshCw, Scale, Sprout } from "lucide-react";
import { useApp } from "./ctx";
import { planner } from "./farmCore";

const fd = (d) =>
  d
    ? new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    : "";
const When = ({ days }) =>
  days < 0 ? (
    <span className="b r">{-days} days overdue</span>
  ) : days === 0 ? (
    <span className="b y">today</span>
  ) : days <= 14 ? (
    <span className="b y">in {days} days</span>
  ) : (
    <span className="b n">in {days} days</span>
  );

function Block({ icon: Ic, color, title, hint, rows, cols }) {
  return (
    <div className="card pl-block" style={{ "--g": color }}>
      <div className="pl-h">
        <span className="ic-bub big">
          <Ic size={18} />
        </span>
        <div>
          <h4>
            {title} <small>({rows.length})</small>
          </h4>
          <p className="hint">{hint}</p>
        </div>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c[0]}>{c[0]}</th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.tag + r.date + r.note}>
                {cols.map((c) => (
                  <td key={c[0]} style={c[2]}>
                    {c[1](r)}
                  </td>
                ))}
                <td className="act">
                  <Link className="btn ghost" to={"/admin/history/" + encodeURIComponent(r.tag)}>
                    Open
                  </Link>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={cols.length + 1} className="empty">
                  Nothing here right now.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Planner() {
  const { D } = useApp(),
    P = useMemo(() => planner(D), [D]),
    soon = P.due.filter((x) => x.days <= 30).length;
  const tag = (r) => (
    <Link to={"/admin/history/" + encodeURIComponent(r.tag)}>
      <b>{r.tag}</b>
    </Link>
  );
  const who = (r) => [r.type, r.breed].filter(Boolean).join(" · ");
  const Card = ({ t, v, s }) => (
    <div className="card stat">
      <span>{t}</span>
      <b>{v}</b>
      {s && <small>{s}</small>}
    </div>
  );
  return (
    <div>
      <div className="row">
        <h2>Breeding Planner</h2>
      </div>
      <p className="hint">
        Worked out from your mating, kidding / calving and weaning records — nothing to enter here. Gestation: goat / sheep 150 days, cattle 283, buffalo 310,
        deer 235.
      </p>
      <div className="stats">
        <Card t="Pregnant now" v={P.pregnant} s={`of ${P.females} females`} />
        <Card t="Births in next 30 days" v={soon} />
        <Card t="Pregnancy checks due" v={P.check.length} />
        <Card t="Ready to re-breed" v={P.rebreed.length} />
        <Card t="Weaning due" v={P.wean.length} />
        <Card t="Ready for first breeding" v={P.first.length} />
      </div>
      <Block
        icon={Baby}
        color="#d9488f"
        title="Expected births"
        hint="Mated and no birth recorded yet, nearest due date first."
        rows={P.due}
        cols={[
          ["Animal", tag],
          ["Type", who],
          ["Expected", (r) => fd(r.date)],
          ["When", (r) => <When days={r.days} />],
          ["Details", (r) => r.note, { whiteSpace: "normal", minWidth: 220 }],
        ]}
      />
      <Block
        icon={Stethoscope}
        color="#7c5cd6"
        title="Pregnancy check due"
        hint="Mated 25–75 days ago and not confirmed pregnant — time for a check."
        rows={P.check}
        cols={[
          ["Animal", tag],
          ["Type", who],
          ["Days since mating", (r) => r.days],
          ["Check around", (r) => fd(r.date)],
          ["Details", (r) => r.note, { whiteSpace: "normal", minWidth: 220 }],
        ]}
      />
      <Block
        icon={RefreshCw}
        color="#1f9d63"
        title="Ready to re-breed"
        hint="Gave birth 45+ days ago and has not been mated since."
        rows={P.rebreed}
        cols={[
          ["Animal", tag],
          ["Type", who],
          ["Last birth", (r) => fd(r.date)],
          ["Days since", (r) => r.days],
          ["Details", (r) => r.note, { whiteSpace: "normal", minWidth: 220 }],
        ]}
      />
      <Block
        icon={Scale}
        color="#0f9b8e"
        title="Weaning due"
        hint="Young born 75–180 days ago with no weaning date recorded."
        rows={P.wean}
        cols={[
          ["Dam", tag],
          ["Type", who],
          ["Weaning around", (r) => fd(r.date)],
          ["Days since birth", (r) => r.days],
          ["Details", (r) => r.note, { whiteSpace: "normal", minWidth: 220 }],
        ]}
      />
      <Block
        icon={Sprout}
        color="#e08a00"
        title="Ready for first breeding"
        hint="Females old enough (goat 8 months, cattle 15 months) with no mating recorded."
        rows={P.first}
        cols={[
          ["Animal", tag],
          ["Type", who],
          ["Age (months)", (r) => r.days],
          ["Details", (r) => r.note, { whiteSpace: "normal", minWidth: 220 }],
        ]}
      />
      <p className="hint">
        <HeartPulse size={13} /> To record a mating, open the animal’s History and use “Add mating”, or enter it in Goat Management / Breeding & Reproduction.
      </p>
    </div>
  );
}
