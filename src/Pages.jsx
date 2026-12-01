import { useState, useEffect } from "react";
import { Package, PawPrint, Rabbit, Users, Milk, TrendingUp, Receipt, Landmark, Coins, Warehouse, Syringe, Stethoscope, HandCoins, Truck, PiggyBank, Activity, Baby, Wallet } from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Legend,
  LineChart,
  Line,
  CartesianGrid,
} from "recharts";
import { useApp } from "./ctx";
import {
  finance,
  monthly,
  range,
  today,
  addDays,
  num,
  allAnimals,
  normCat,
  audit,
  low,
  same,
} from "./calc";
import { exportXlsx } from "./io";
import { TodayPanel } from "./Today";
const COL = [
  "#1f6b43",
  "#c9a227",
  "#2f9e6e",
  "#8a6d3b",
  "#5b8c5a",
  "#b5651d",
  "#4a7c8c",
];
// Animal families for the dashboard: Cattle (cow, buffalo, deer…) · Goat · Sheep · other custom types
const FAM = (t) => {
  const x = String(t || "")
    .trim()
    .toLowerCase();
  if (!x || x === "unspecified") return "Unspecified";
  if (/^goat/.test(x)) return "Goat";
  if (/^sheep/.test(x)) return "Sheep";
  if (/^(cattle|cow|bull|ox|buffalo|deer|calf)/.test(x)) return "Cattle";
  if (/^other/.test(x)) return "Other";
  return t;
};
const SUB = (t, fam) => {
  const x = String(t || "")
    .trim()
    .toLowerCase();
  if (fam !== "Cattle") return t || fam;
  if (/^(cattle|cow|bull|ox|calf)/.test(x)) return "Cow";
  if (/^buffalo/.test(x)) return "Buffalo";
  if (/^deer/.test(x)) return "Deer";
  return "Others";
};
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export const ratio = (m, f) => {
  if (!m && !f) return "—";
  if (!m || !f) return `${m} : ${f}`;
  const g = gcd(m, f);
  return `${m / g} : ${f / g}`;
};
const SEX = (a) =>
  /^m/i.test(a.gender || "")
    ? "Male"
    : /^f/i.test(a.gender || "")
      ? "Female"
      : "Unspecified";
const pl = (n) =>
  n === "Cow" ? "Cows" : n === "Deer" ? "Deer" : /s$/.test(n) ? n : n + "s";
function AnimalTip({ active, payload, total }) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  if (!d || !d.subs) return null;
  return (
    <div className="atip">
      <h5>
        {d.name} — {d.value}
        {total ? ` (${Math.round((d.value / total) * 100)}%)` : ""}
      </h5>
      {d.subs.map((x) => (
        <div key={x.name} className={"ln" + (x.value ? "" : " z")}>
          <span>{pl(x.name)}</span>
          <b>{x.value}</b>
        </div>
      ))}
      <hr />
      <div className="ln">
        <span>Male</span>
        <b>{d.male}</b>
      </div>
      <div className="ln">
        <span>Female</span>
        <b>{d.female}</b>
      </div>
      {d.unk > 0 && (
        <div className="ln">
          <span>Not specified</span>
          <b>{d.unk}</b>
        </div>
      )}
      <div className="ln">
        <span>Male : Female</span>
        <span className="ratio">{ratio(d.male, d.female)}</span>
      </div>
    </div>
  );
}
// metric → 3D icon tile + colour
const IC = [
  [/order/i, Package, "#d9488f"],
  [/total animals/i, PawPrint, "#1f9d63"],
  [/goat/i, Rabbit, "#2f9e6e"],
  [/male|female/i, Users, "#2f7de1"],
  [/milk/i, Milk, "#3b8ff0"],
  [/revenue/i, TrendingUp, "#2fa84f"],
  [/profit/i, Wallet, "#1f6b43"],
  [/capital/i, Landmark, "#7c5cd6"],
  [/expense/i, Receipt, "#d93f3f"],
  [/feed/i, Warehouse, "#e08a00"],
  [/vaccin/i, Syringe, "#e08a00"],
  [/treat|health/i, Stethoscope, "#d93f3f"],
  [/customer/i, HandCoins, "#d9488f"],
  [/supplier/i, Truck, "#8a6d3b"],
  [/invest/i, PiggyBank, "#5a6bd6"],
  [/born|calv|kid|pregnan/i, Baby, "#d9488f"],
];
const iconFor = (t) => IC.find(([r]) => r.test(t)) || [0, Activity, "#2f9e6e"];
// numbers count up when the card appears
function CountUp({ v }) {
  const str = String(v),
    m = str.match(/-?[\d,]*\.?\d+/),
    [x, setX] = useState(0);
  useEffect(() => {
    if (!m) return;
    const target = parseFloat(m[0].replace(/,/g, ""));
    let raf, t0;
    const step = (t) => {
      t0 ??= t;
      const k = Math.min(1, (t - t0) / 800);
      setX(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [str]);
  if (!m) return str;
  const dec = (m[0].split(".")[1] || "").length,
    n = x.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: m[0].includes(",") });
  return (
    <>
      {str.slice(0, m.index)}
      {n}
      {str.slice(m.index + m[0].length)}
    </>
  );
}
const Card = ({ t, v, s }) => {
  const [, Ic, c] = iconFor(t);
  return (
    <div
      className="card stat s3d"
      style={{ "--g": c }}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--rx", -((e.clientY - r.top) / r.height - 0.5) * 12 + "deg");
        e.currentTarget.style.setProperty("--ry", ((e.clientX - r.left) / r.width - 0.5) * 14 + "deg");
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.setProperty("--rx", "0deg");
        e.currentTarget.style.setProperty("--ry", "0deg");
      }}
    >
      <span className="s3d-ic">
        <Ic size={24} />
      </span>
      <div className="s3d-t">
        <span>{t}</span>
        <b>
          <CountUp v={v} />
        </b>
        {s && <small>{s}</small>}
      </div>
    </div>
  );
};
// top banner: greeting, farm name and the numbers that matter today
function DashHero({ S, act, milkToday, profit, tasks, p }) {
  const h = new Date().getHours(),
    who = (() => {
      try {
        return JSON.parse(sessionStorage.getItem("sess"))?.u || "";
      } catch {
        return "";
      }
    })(),
    hi = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  return (
    <div className="dh">
      <svg className="dh-art" viewBox="0 0 800 260" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
        <defs>
          <radialGradient id="dhSun" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#fff6c9" />
            <stop offset="0.45" stopColor="#ffd45e" />
            <stop offset="1" stopColor="#ffb300" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle className="dh-sun" cx="640" cy="70" r="120" fill="url(#dhSun)" />
        <g className="dh-cloud c1"><ellipse cx="420" cy="58" rx="46" ry="14" /><ellipse cx="448" cy="48" rx="30" ry="14" /><ellipse cx="396" cy="52" rx="26" ry="11" /></g>
        <g className="dh-cloud c2"><ellipse cx="740" cy="30" rx="40" ry="11" /><ellipse cx="762" cy="22" rx="24" ry="11" /></g>
        <path d="M0 200 C 120 150, 240 190, 380 160 S 640 120, 800 170 V260 H0Z" fill="rgba(255,255,255,.12)" />
        <path d="M0 225 C 150 185, 300 230, 460 195 S 700 170, 800 205 V260 H0Z" fill="rgba(0,0,0,.14)" />
        <path d="M0 245 C 200 215, 380 250, 560 228 S 760 222, 800 236 V260 H0Z" fill="rgba(0,0,0,.22)" />
      </svg>
      <div className="dh-in">
        <small>{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}</small>
        <h2>
          {hi}
          {who ? ", " + who : ""} 👋
        </h2>
        <p>{S.name}</p>
        <div className="dh-k">
          {[
            ["Active animals", act],
            ["Milk today (L)", milkToday],
            ["Net profit · " + p, profit],
            ["Tasks due", tasks],
          ].map(([l, v]) => (
            <div key={l} className="dh-chip">
              <small>{l}</small>
              <b>
                <CountUp v={v} />
              </b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
export function Dashboard() {
  const { D, S, lists } = useApp(),
    [p, setP] = useState("This Month"),
    [a, setA] = useState(""),
    [b, setB] = useState(""),
    [animalChart, setAnimalChart] = useState("Pie"),
    [from, to] = range(p, a, b),
    F = finance(D, from, to),
    ALL = finance(D, "", ""),
    cur = S.currency,
    m = (n) => cur + Math.round(n).toLocaleString();
  const all = allAnimals(D),
    act = all.filter((x) => !["Deceased", "Died"].includes(x.health));
  const milk = D.milk
    .filter((r) => (!from || r.date >= from) && (!to || r.date <= to))
    .reduce((s, r) => s + num(r.total), 0);
  const cattleSubs = lists.cattleType || ["Cow", "Buffalo", "Deer", "Others"],
    fams = [...new Set(act.map((x) => FAM(x.type)))];
  const types = fams
    .map((f) => {
      const mem = act.filter((x) => FAM(x.type) === f),
        names = [
          ...new Set([
            ...(f === "Cattle" ? cattleSubs : []),
            ...mem.map((x) => SUB(x.type, f)),
          ]),
        ],
        male = mem.filter((x) => SEX(x) === "Male").length,
        female = mem.filter((x) => SEX(x) === "Female").length;
      return {
        name: f,
        value: mem.length,
        male,
        female,
        unk: mem.length - male - female,
        subs: names.map((n) => ({
          name: n,
          value: mem.filter((x) => SUB(x.type, f) === n).length,
        })),
      };
    })
    .sort((a, b) => b.value - a.value);
  const tM = types.reduce((s, t) => s + t.male, 0),
    tF = types.reduce((s, t) => s + t.female, 0);
  const y = new Date().getFullYear(),
    mo = monthly(D, y);
  const cats = {};
  [...D.expenses, ...D.purchases].forEach((r) => {
    const k = r.cat ? normCat(r.cat) : "Uncategorised";
    cats[k] = (cats[k] || 0) + num(r.total);
  });
  const feedUse = {};
  D.feedCons.forEach(
    (r) => (feedUse[r.feed] = (feedUse[r.feed] || 0) + num(r.qty)),
  );
  return (
    <div>
      <div className="row">
        <h2>Dashboard</h2>
        <div className="row tools">
          {[
            "Today",
            "This Week",
            "This Month",
            "Last Month",
            "This Year",
            "Custom",
          ].map((x) => (
            <button
              key={x}
              className={"btn " + (p === x ? "" : "ghost")}
              onClick={() => setP(x)}
            >
              {x}
            </button>
          ))}
          {p === "Custom" && (
            <>
              <input
                type="date"
                value={a}
                onChange={(e) => setA(e.target.value)}
              />
              <input
                type="date"
                value={b}
                onChange={(e) => setB(e.target.value)}
              />
            </>
          )}
        </div>
      </div>
      <DashHero
        S={S}
        act={act.length}
        milkToday={D.milk.filter((r) => r.date === today()).reduce((x, r) => x + num(r.total), 0).toFixed(1)}
        profit={m(F.profit)}
        tasks={(D.tasks || []).filter((k) => !["Done", "Cancelled"].includes(k.status) && k.due && k.due <= today()).length}
        p={p}
      />
      <TodayPanel />
      <h3 className="sec-t">Overview</h3>
      <div className="stats">
        <Card
          t="New Orders"
          v={D.orders.filter((o) => o.status === "New").length}
        />
        <Card t="Total Animals" v={all.length} s={`${act.length} active`} />
        {types.map((t) => (
          <Card
            key={t.name}
            t={t.name + " Animals"}
            v={t.value}
            s={
              t.subs.length > 1
                ? t.subs
                    .filter((x) => x.value)
                    .map((x) => `${x.value} ${pl(x.name)}`)
                    .join(" · ")
                : ""
            }
          />
        ))}
        <Card
          t="Male : Female"
          v={ratio(tM, tF)}
          s={`${tM} male · ${tF} female`}
        />
        <Card t="Milk (L)" v={milk.toFixed(1)} s={p} />
        <Card t="Revenue" v={m(F.revenue)} s={p} />
        <Card t="Expenses" v={m(F.expenses)} s={p} />
        <Card
          t="Capital Spending"
          v={m(F.capital)}
          s={`${p} · livestock & equipment (in Expenses)`}
        />
        <Card t="Net Profit" v={m(F.profit)} s={p} />
        <Card
          t="Feed Stock Value"
          v={m(D.feedInv.reduce((s, r) => s + num(r.value), 0))}
        />
        <Card
          t="Vaccinations Due Soon"
          v={D.vaccination.filter((r) => r.status === "Due Soon").length}
          s={`${D.vaccination.filter((r) => r.status === "Overdue").length} overdue`}
        />
        <Card
          t="Pending Treatments"
          v={all.filter((x) => x.health === "Under Treatment").length}
        />
        <Card t="Customer Outstanding" v={m(F.receivables)} />
        <Card t="Supplier Outstanding" v={m(F.payables)} />
        <Card t="Total Investment" v={m(ALL.inv)} />
        <Card
          t="Total Money Received"
          v={m(ALL.cashIn)}
          s="All-time cash inflow"
        />
        <Card
          t="Total Money Used"
          v={m(ALL.cashOut)}
          s="All-time cash outflow"
        />
        <Card
          t="Available Money / Cash Balance"
          v={m(ALL.net)}
          s="Cash received minus cash paid"
        />
      </div>
      <div className="charts">
        <div className="card">
          <div className="row">
            <h4>Livestock Distribution</h4>
            <select
              aria-label="Animal chart type"
              style={{ width: 130 }}
              value={animalChart}
              onChange={(e) => setAnimalChart(e.target.value)}
            >
              <option>Pie</option>
              <option>Bar</option>
            </select>
          </div>
          <p className="hint">
            Animals by type (Cattle, Goat…) · hover to see cows, buffalo, deer…
            and male / female · {act.length} active animals
          </p>
          <ResponsiveContainer height={260}>
            {animalChart === "Pie" ? (
              <PieChart>
                <Pie
                  data={types}
                  dataKey="value"
                  nameKey="name"
                  label={({ name, value }) => `${name} ${value}`}
                >
                  {types.map((_, i) => (
                    <Cell key={i} fill={COL[i % 7]} />
                  ))}
                </Pie>
                <Tooltip content={<AnimalTip total={act.length} />} />
                <Legend />
              </PieChart>
            ) : (
              <BarChart data={types}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip
                  content={<AnimalTip total={act.length} />}
                  cursor={{ fillOpacity: 0.08 }}
                />
                <Legend />
                <Bar dataKey="value" name="Animals" fill="#1f6b43">
                  {types.map((_, i) => (
                    <Cell key={i} fill={COL[i % 7]} />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h4>Male : Female Ratio</h4>
          <p className="hint">
            By animal type · overall {ratio(tM, tF)} ({tM} male, {tF} female)
          </p>
          <div className="rlist">
            {types.map((t) => {
              const k = t.male + t.female || 1;
              return (
                <div key={t.name}>
                  <div className="rh">
                    <span>
                      <b>{t.name}</b>
                    </span>
                    <span>
                      ♂ {t.male} : ♀ {t.female} &nbsp;
                      <b>({ratio(t.male, t.female)})</b>
                    </span>
                  </div>
                  <div
                    className="rbar"
                    title={`${t.male} male, ${t.female} female`}
                  >
                    <i
                      style={{
                        width: (t.male / k) * 100 + "%",
                        background: "#2f6fb0",
                      }}
                    />
                    <i
                      style={{
                        width: (t.female / k) * 100 + "%",
                        background: "#d9568a",
                      }}
                    />
                  </div>
                  {t.unk > 0 && (
                    <small>
                      <span>{t.unk} without gender recorded</span>
                    </small>
                  )}
                </div>
              );
            })}
            {!types.length && <p className="empty">No animals yet.</p>}
          </div>
          <p className="hint">
            <span className="sw" style={{ background: "#2f6fb0" }} />
            Male{" "}
            <span
              className="sw"
              style={{ background: "#d9568a", marginLeft: 12 }}
            />
            Female
          </p>
        </div>
        <div className="card">
          <h4>Revenue vs Expenses ({y})</h4>
          <ResponsiveContainer height={220}>
            <BarChart data={mo}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="m" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="Revenue" fill="#1f6b43" />
              <Bar dataKey="Expenses" fill="#c9a227" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h4>Milk Production ({y})</h4>
          <ResponsiveContainer height={220}>
            <LineChart data={mo}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="m" />
              <YAxis />
              <Tooltip />
              <Line dataKey="Milk" stroke="#1f6b43" />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h4>Spending by Category</h4>
          <ResponsiveContainer height={220}>
            <PieChart>
              <Pie
                data={Object.entries(cats).map(([name, value]) => ({
                  name,
                  value,
                }))}
                dataKey="value"
                nameKey="name"
              >
                {Object.keys(cats).map((_, i) => (
                  <Cell key={i} fill={COL[i % 7]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h4>Feed Consumption</h4>
          <ResponsiveContainer height={220}>
            <BarChart
              data={Object.entries(feedUse).map(([name, Qty]) => ({
                name,
                Qty,
              }))}
            >
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="Qty" fill="#2f9e6e" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h4>Monthly Profit ({y})</h4>
          <ResponsiveContainer height={220}>
            <BarChart data={mo}>
              <XAxis dataKey="m" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="Profit" fill="#8a6d3b" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
export function useReminders() {
  const { D } = useApp(),
    t = today(),
    w = addDays(t, 30),
    L = [];
  D.vaccination
    .filter((r) => r.status === "Overdue")
    .forEach((r) =>
      L.push([
        "r",
        "Vaccination overdue",
        `${r.tag} — ${r.vaccine} (due ${r.next})`,
      ]),
    );
  D.vaccination
    .filter((r) => r.status === "Due Soon")
    .forEach((r) =>
      L.push([
        "y",
        "Vaccination due within 7 days",
        `${r.tag} — ${r.vaccine} (${r.next})`,
      ]),
    );
  D.health
    .filter(
      (r) =>
        r.follow &&
        r.follow <= addDays(t, 7) &&
        ["Under Treatment", "Under Observation", "Critical"].includes(r.status),
    )
    .forEach((r) =>
      L.push([
        r.follow < t ? "r" : "y",
        "Treatment follow-up",
        `${r.tag} — ${r.problem || r.diag} (${r.follow})`,
      ]),
    );
  [
    ...D.goats.map((r) => [r.tag, r.expected, r.actual]),
    ...D.breeding.map((r) => [r.female, r.expected, r.actual]),
  ]
    .filter(([, e, a]) => e && !a && e >= t && e <= w)
    .forEach(([id, e]) =>
      L.push(["y", "Upcoming birth (30 days)", `${id} — expected ${e}`]),
    );
  (D.tasks || [])
    .filter((r) => r.due && !["Done", "Cancelled"].includes(r.status) && r.due <= addDays(t, 3))
    .forEach((r) =>
      L.push([
        r.due < t ? "r" : "y",
        r.due < t ? "Task overdue" : "Task due soon",
        `${r.title} (${r.due})`,
      ]),
    );
  D.feedInv
    .filter((r) => r.status !== "Stock OK")
    .forEach((r) =>
      L.push([
        r.status === "Reorder Now" ? "r" : "y",
        "Feed " + r.status,
        `${r.name}: ${r.stock} ${r.unit || ""}`,
      ]),
    );
  D.orders
    .filter((o) => o.status === "New")
    .forEach((o) =>
      L.push([
        "r",
        "New customer order",
        `${o.name} — ${o.product} ${o.qty || ""}${o.unit || ""} (${o.date})`,
      ]),
    );
  D.sales
    .filter((r) => num(r.due) > 0)
    .forEach((r) =>
      L.push([
        "y",
        "Customer payment outstanding",
        `${r.customer || "—"} — ${num(r.due)}`,
      ]),
    );
  [...D.purchases, ...D.expenses]
    .filter((r) => num(r.due) > 0)
    .forEach((r) =>
      L.push([
        "y",
        "Supplier payment outstanding",
        `${r.supplier || "—"} — ${num(r.due)}${r.status === "Partial" ? " still due" : ""} (${r.id})`,
      ]),
    );
  return L;
}
export function Reminders() {
  const L = useReminders();
  return (
    <div>
      <h2>Notification Center</h2>
      <div className="card">
        {L.length ? (
          L.map((x, i) => (
            <div key={i} className={"note " + x[0]}>
              <b>{x[1]}</b>
              <span>{x[2]}</span>
            </div>
          ))
        ) : (
          <p className="empty">🟢 Nothing needs attention right now.</p>
        )}
      </div>
    </div>
  );
}
export function Finance() {
  const { D, T, S, lists, ctx } = useApp(),
    [tab, setTab] = useState("Summary"),
    [mm, setMm] = useState(new Date().getMonth() + 1),
    [ep, setEp] = useState("All time"),
    cur = S.currency,
    m = (n) => cur + Math.round(n).toLocaleString(),
    t = today(),
    y = t.slice(0, 4);
  const A = finance(D, "", ""),
    Dy = finance(D, t, t),
    Yr = finance(D, `${y}-01-01`, `${y}-12-31`);
  const Row = (l, v, b) => (
    <tr key={l} className={b ? "tot" : ""}>
      <td>{l}</td>
      <td className="num">{v}</td>
    </tr>
  );
  const cust = {};
  D.sales.forEach((r) => {
    const c = (cust[r.customer || "—"] ||= { s: 0, p: 0, l: "" });
    c.s += num(r.total);
    c.p += num(r.paid);
    if (r.date > c.l) c.l = r.date;
  });
  const pm = monthly(D, y)[mm - 1],
    mk = `${y}-${String(mm).padStart(2, "0")}`;
  // Expenses by category / type / source (Daily Money Usage rows are already inside D.expenses)
  const [ef, et] = range(ep, "", ""),
    inR = (d) => d && (!ef || d >= ef) && (!et || d <= et),
    eb = {};
  const addE = (r, k) => {
    if (!inR(r.date)) return;
    const c = r.cat ? normCat(r.cat) : "Other",
      o = (eb[c] ||= { cat: c, type: r.etype, d: 0, b: 0, n: 0 });
    o[k] += num(r.total);
    o.n++;
  };
  D.expenses.forEach((r) => addE(r, r._from ? "d" : "b"));
  D.purchases.forEach((r) => addE(r, "b"));
  const ebRows = Object.values(eb).sort((a, b) => b.d + b.b - (a.d + a.b)),
    ebTot = ebRows.reduce((s, x) => s + x.d + x.b, 0),
    byType = { Operating: 0, Capital: 0 };
  ebRows.forEach((x) => (byType[x.type] = (byType[x.type] || 0) + x.d + x.b));
  // Suppliers / bills
  const bills = [...D.purchases, ...D.expenses.filter((r) => !r._from)].filter(
      (r) => num(r.due) > 0,
    ),
    un = {};
  D.expenses
    .filter(
      (r) =>
        r._from &&
        low(r.supplier) &&
        !D.suppliers.some((s) => same(s.name, r.supplier)),
    )
    .forEach((r) => {
      const k = r.supplier.trim(),
        o = (un[k] ||= { n: 0, t: 0 });
      o.n++;
      o.t += num(r.total);
    });
  // Money by payment method
  const meth = {};
  D.daily.forEach((r) => {
    const k = r.method || "Not recorded",
      o = (meth[k] ||= { out: 0, inn: 0 });
    o.out += num(r.amount);
  });
  D.investments.forEach((r) => {
    const k = r.method || "Not recorded",
      o = (meth[k] ||= { out: 0, inn: 0 });
    o.inn += num(r.amount);
  });
  // Animal cost
  const bk = ctx.buy || {},
    sumC = (a, f) => a.reduce((s, x) => s + num(f(x)), 0);
  const animals = allAnimals(D).map((a) => {
    const b = bk[low(a.tag)] ?? bk[low(a.id)],
      pc = b != null ? b : num(a.cost),
      mine = (r) =>
        (r.tag && r.tag === a.tag) ||
        (r.animalId && (r.animalId === a.id || r.animalId === a.tag)),
      vac = sumC(D.vaccination.filter(mine), (x) => x.cost),
      tr = sumC(D.health.filter(mine), (x) => x.cost);
    return { a, pc, vac, tr, tot: pc + vac + tr };
  });
  // Investors
  const unl = D.investments.filter(
      (i) => i.member === "Not linked to a member",
    ),
    AU = audit(D, T, lists),
    bad = AU.filter((x) => x.sev === "r" || x.sev === "y").length;
  const tabs = [
    "Summary",
    "Cash Flow",
    "Receivables",
    "Payables",
    "Expenses",
    "Animal Cost",
    "Investors",
    "Monthly",
    "Checks",
  ];
  return (
    <div>
      <div className="row">
        <h2>Financial Reports</h2>
        <button
          className="btn ghost"
          onClick={() =>
            exportXlsx(
              D,
              [
                "sales",
                "purchases",
                "expenses",
                "daily",
                "investments",
                "suppliers",
                "members",
              ],
              "financial-report.xlsx",
            )
          }
        >
          Export Excel
        </button>
      </div>
      <div className="row tools">
        {tabs.map((x) => (
          <button
            key={x}
            className={"btn " + (tab === x ? "" : "ghost")}
            onClick={() => setTab(x)}
          >
            {x}
            {x === "Checks" && bad > 0 ? ` (${bad})` : ""}
          </button>
        ))}
      </div>
      <div className="card scroll">
        {tab === "Summary" && (
          <table>
            <tbody>
              {[
                Row("Total Investment", m(A.inv)),
                Row("Total Revenue (Milk + Sales)", m(A.revenue)),
                Row(
                  "Total Expenses (Daily Money Usage + Expenses + Purchases)",
                  m(A.expenses),
                ),
                Row("   of which Operating expenses", m(A.operating)),
                Row(
                  "   of which Capital spending (Livestock & Equipment)",
                  m(A.capital),
                ),
                Row("Net Profit / Loss", m(A.profit), 1),
                Row(
                  "Operating Profit / Loss (before capital spending)",
                  m(A.opProfit),
                ),
                Row("Profit Margin", (A.margin * 100).toFixed(1) + "%"),
                Row("Customer Receivables", m(A.receivables)),
                Row("Supplier Payables", m(A.payables)),
                Row("Total Money Used (cash paid out)", m(A.cashOut)),
                Row("Current Cash Position", m(A.net), 1),
              ]}
            </tbody>
          </table>
        )}
        {tab === "Cash Flow" && (
          <>
            <table>
              <thead>
                <tr>
                  <th>Period</th>
                  <th className="num">Cash In</th>
                  <th className="num">Cash Out</th>
                  <th className="num">Net</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["Today", Dy],
                  [
                    "This Month",
                    finance(D, t.slice(0, 8) + "01", t.slice(0, 8) + "31"),
                  ],
                  ["This Year", Yr],
                  ["All time", A],
                ].map(([l, x]) => (
                  <tr key={l}>
                    <td>{l}</td>
                    <td className="num">{m(x.cashIn)}</td>
                    <td className="num">{m(x.cashOut)}</td>
                    <td className="num">{m(x.net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table>
              <thead>
                <tr>
                  <th>Payment method</th>
                  <th className="num">Investment received</th>
                  <th className="num">Money used</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(meth).map(([k, v]) => (
                  <tr key={k}>
                    <td>{k}</td>
                    <td className="num">{m(v.inn)}</td>
                    <td className="num">{m(v.out)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        {tab === "Receivables" && (
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Total Sales</th>
                <th>Paid</th>
                <th>Due</th>
                <th>Last Sale</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(cust).map(([k, c]) => (
                <tr key={k}>
                  <td>{k}</td>
                  <td>{m(c.s)}</td>
                  <td>{m(c.p)}</td>
                  <td>{m(c.s - c.p)}</td>
                  <td>{c.l}</td>
                  <td>{c.s - c.p > 0 ? "Outstanding" : "Settled"}</td>
                </tr>
              ))}
              {!Object.keys(cust).length && (
                <tr>
                  <td className="empty" colSpan={6}>
                    No sales recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
        {tab === "Payables" && (
          <>
            <table>
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Total Purchases</th>
                  <th>Paid</th>
                  <th>Balance Due</th>
                </tr>
              </thead>
              <tbody>
                {D.suppliers.map((r) => (
                  <tr key={r.rid}>
                    <td>{r.name}</td>
                    <td>{m(r.tp)}</td>
                    <td>{m(r.paid)}</td>
                    <td>{m(r.bal)}</td>
                  </tr>
                ))}
                {!D.suppliers.length && (
                  <tr>
                    <td className="empty" colSpan={4}>
                      No suppliers recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {bills.length > 0 && (
              <table>
                <thead>
                  <tr>
                    <th>Bill</th>
                    <th>Date</th>
                    <th>Supplier</th>
                    <th>Item</th>
                    <th>Total</th>
                    <th>Paid</th>
                    <th>Due</th>
                  </tr>
                </thead>
                <tbody>
                  {bills.map((r) => (
                    <tr key={r.rid}>
                      <td>{r.id}</td>
                      <td>{r.date}</td>
                      <td>{r.supplier || "—"}</td>
                      <td>{r.item || r.desc}</td>
                      <td>{m(r.total)}</td>
                      <td>{m(r.ptotal)}</td>
                      <td>{m(r.due)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {Object.keys(un).length > 0 && (
              <table>
                <thead>
                  <tr>
                    <th>Payee not in Suppliers</th>
                    <th>Payments</th>
                    <th>Total paid</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(un).map(([k, v]) => (
                    <tr key={k}>
                      <td>{k}</td>
                      <td>{v.n}</td>
                      <td>{m(v.t)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
        {tab === "Expenses" && (
          <>
            <div className="row tools" style={{ padding: "8px 12px" }}>
              {[
                "All time",
                "Today",
                "This Week",
                "This Month",
                "Last Month",
                "This Year",
              ].map((x) => (
                <button
                  key={x}
                  className={"btn " + (ep === x ? "" : "ghost")}
                  onClick={() => setEp(x)}
                >
                  {x}
                </button>
              ))}
            </div>
            <table>
              <thead>
                <tr>
                  <th>Expense category</th>
                  <th>Type</th>
                  <th className="num">From Daily Money Usage</th>
                  <th className="num">From Bills &amp; Purchases</th>
                  <th className="num">Total</th>
                  <th className="num">Share</th>
                </tr>
              </thead>
              <tbody>
                {ebRows.map((x) => (
                  <tr key={x.cat}>
                    <td>{x.cat}</td>
                    <td>{x.type}</td>
                    <td className="num">{m(x.d)}</td>
                    <td className="num">{m(x.b)}</td>
                    <td className="num">{m(x.d + x.b)}</td>
                    <td className="num">
                      {ebTot ? (((x.d + x.b) / ebTot) * 100).toFixed(1) : 0}%
                    </td>
                  </tr>
                ))}
                {!ebRows.length && (
                  <tr>
                    <td className="empty" colSpan={6}>
                      No expenses in this period.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr className="tot">
                  <td>Total expenses</td>
                  <td />
                  <td className="num">
                    {m(ebRows.reduce((s, x) => s + x.d, 0))}
                  </td>
                  <td className="num">
                    {m(ebRows.reduce((s, x) => s + x.b, 0))}
                  </td>
                  <td className="num">{m(ebTot)}</td>
                  <td />
                </tr>
                <tr>
                  <td>Operating</td>
                  <td />
                  <td />
                  <td />
                  <td className="num">{m(byType.Operating)}</td>
                  <td />
                </tr>
                <tr>
                  <td>Capital (Livestock &amp; Equipment)</td>
                  <td />
                  <td />
                  <td />
                  <td className="num">{m(byType.Capital)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </>
        )}
        {tab === "Animal Cost" && (
          <>
            <table>
              <thead>
                <tr>
                  <th>Animal</th>
                  <th>Type</th>
                  <th className="num">Purchase cost</th>
                  <th className="num">Vaccination</th>
                  <th className="num">Treatment</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {animals.map(({ a, pc, vac, tr, tot }) => (
                  <tr key={(a._from || "") + (a.rid || a.id)}>
                    <td>{a.tag || a.id}</td>
                    <td>{a.type}</td>
                    <td className="num">{m(pc)}</td>
                    <td className="num">{m(vac)}</td>
                    <td className="num">{m(tr)}</td>
                    <td className="num">{m(tot)}</td>
                  </tr>
                ))}
                {!animals.length && (
                  <tr>
                    <td className="empty" colSpan={6}>
                      No animals yet.
                    </td>
                  </tr>
                )}
              </tbody>
              {animals.length > 0 && (
                <tfoot>
                  <tr className="tot">
                    <td>Total</td>
                    <td />
                    <td className="num">{m(sumC(animals, (x) => x.pc))}</td>
                    <td className="num">{m(sumC(animals, (x) => x.vac))}</td>
                    <td className="num">{m(sumC(animals, (x) => x.tr))}</td>
                    <td className="num">{m(sumC(animals, (x) => x.tot))}</td>
                  </tr>
                </tfoot>
              )}
            </table>
            <p className="hint" style={{ padding: "0 12px" }}>
              Purchase cost = Daily Money Usage rows with category “Livestock
              Purchase” and the animal's tag (or the Purchase Cost field if
              none). Vaccination and treatment costs are cost allocations of
              money already spent — they are not added again to farm expenses.
              If the same cost was typed in both Vaccination and Health &amp;
              Treatment, it shows twice here.
            </p>
          </>
        )}
        {tab === "Investors" && (
          <table>
            <thead>
              <tr>
                <th>Member</th>
                <th>Investor name</th>
                <th className="num">Invested</th>
                <th className="num">Share</th>
              </tr>
            </thead>
            <tbody>
              {D.members.map((r) => (
                <tr key={r.rid}>
                  <td>{r.name}</td>
                  <td>{r.alias || "—"}</td>
                  <td className="num">{m(r.invest)}</td>
                  <td className="num">{num(r.share)}%</td>
                </tr>
              ))}
              {unl.length > 0 && (
                <tr>
                  <td>Not linked to any member</td>
                  <td>{[...new Set(unl.map((i) => i.who))].join(", ")}</td>
                  <td className="num">{m(sumC(unl, (x) => x.amount))}</td>
                  <td />
                </tr>
              )}
              {!D.members.length && !unl.length && (
                <tr>
                  <td className="empty" colSpan={4}>
                    No members recorded.
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="tot">
                <td>Total investment</td>
                <td />
                <td className="num">{m(A.inv)}</td>
                <td className="num">
                  {Math.round(sumC(D.members, (x) => x.share) * 100) / 100}%
                </td>
              </tr>
            </tfoot>
          </table>
        )}
        {tab === "Monthly" && (
          <>
            <select value={mm} onChange={(e) => setMm(+e.target.value)}>
              {pm &&
                Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {monthly(D, y)[i].m} {y}
                  </option>
                ))}
            </select>
            <table>
              <tbody>
                {[
                  Row("Revenue", m(pm.Revenue)),
                  Row("Expenses", m(pm.Expenses)),
                  Row("Profit / Loss", m(pm.Profit), 1),
                  Row("Milk Production (L)", pm.Milk.toFixed(1)),
                  Row(
                    "Animals Added",
                    allAnimals(D).filter((a) => a.pdate?.startsWith(mk)).length,
                  ),
                  Row(
                    "Vaccinations Given",
                    D.vaccination.filter((a) => a.date?.startsWith(mk)).length,
                  ),
                ]}
              </tbody>
            </table>
          </>
        )}
        {tab === "Checks" && (
          <div style={{ padding: 12 }}>
            {AU.map((x, i) => (
              <div key={i} className={"note " + x.sev}>
                <b>{x.area}</b>
                <span>{x.msg}</span>
              </div>
            ))}
            {!AU.length && <p className="empty">Nothing to check yet.</p>}
          </div>
        )}
      </div>
      <p className="hint">
        One rule keeps everything in step: money paid goes into Daily Money
        Usage once. Each row becomes an Expense automatically (or pays a bill
        when you pick “Pays Bill”), so nothing is counted twice.
        Feed-consumption, treatment and vaccination costs are analytical cost
        records and are not added again to totals.
      </p>
    </div>
  );
}

// Hasan
