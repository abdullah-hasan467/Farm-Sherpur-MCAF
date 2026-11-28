import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Download,
  Eye,
  Plus,
  Pencil,
  Trash2,
  Search,
  FileText,
  X,
} from "lucide-react";
import { useApp } from "./ctx";
import { allAnimals, today, num, low, range } from "./calc";
import { DEFAULTS } from "../shared/modules";
import { buildHistory, removedAnimals, mkEvent } from "./historyCore";
import {
  animalPdf,
  farmReport,
  PORTIONS,
  savePdf,
  previewPdf,
} from "./reportPdf";
import { Badge } from "./Crud";
import { growth, family } from "./farmCore";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

const EV = {
  Mating: "y",
  "Pregnancy Confirmed": "g",
  "Kidding / Calving": "g",
  Miscarriage: "r",
  Death: "r",
  Treatment: "y",
  Vaccination: "g",
};
const Chip = ({ t }) => <span className={"b " + (EV[t] || "n")}>{t}</span>;
const SRC = {
  log: "History log",
  profile: "Animal record",
  breeding: "Breeding record",
  health: "Health record",
  vaccination: "Vaccination record",
  sales: "Sales record",
  weights: "Weight record",
};
const fd = (d) =>
  d
    ? new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";
const run = async (fn) => {
  await new Promise((r) => setTimeout(r, 30)); // let the button show "Creating…" before the PDF work starts
  try {
    fn();
  } catch (e) {
    alert("The PDF could not be created: " + (e?.message || e));
  }
};

// ───────────────────────── add / edit one history event ─────────────────────────
function EventForm({ tag, init, onClose }) {
  const { api, lists } = useApp(),
    [f, setF] = useState({
      type: "Mating",
      date: today(),
      partner: "",
      count: "",
      details: "",
      cost: "",
      notes: "",
      ...init,
    }),
    [err, setErr] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value }),
    types = lists.eventType || DEFAULTS.eventType;
  const save = async (e) => {
    e.preventDefault();
    if (!f.type) return setErr("Choose the event type");
    if (!f.date) return setErr("Enter the date it happened");
    if (f.date > today()) return setErr("The date cannot be in the future");
    const edit = !!init?.rid,
      base = edit
        ? init
        : mkEvent(tag, f.type, f.date, { src: "Entered by hand" });
    await api.put("events", {
      ...base,
      tag: base.tag || tag,
      type: f.type,
      date: f.date,
      partner: String(f.partner || "").trim(),
      count: f.count === "" || f.count == null ? "" : num(f.count),
      details: String(f.details || "").trim(),
      cost: f.cost === "" || f.cost == null ? "" : num(f.cost),
      notes: String(f.notes || "").trim(),
      src: edit ? "Edited by hand" : base.src,
    });
    onClose();
  };
  return (
    <div className="modal">
      <form className="card form mform" onSubmit={save}>
        <div className="row mh">
          <h3>
            {init?.rid ? "Edit" : "Add"} history event — {tag}
          </h3>
          <button type="button" className="ic" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="mb">
        <div className="grid">
          <label>
            Event type
            <select value={f.type} onChange={set("type")}>
              {[...new Set([...types, f.type])].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Date it happened
            <input
              type="date"
              max={today()}
              value={f.date}
              onChange={set("date")}
            />
          </label>
          <label>
            Male / partner ID (for mating)
            <input value={f.partner || ""} onChange={set("partner")} />
          </label>
          <label>
            Count (kids / calves born)
            <input
              type="number"
              min="0"
              value={f.count ?? ""}
              onChange={set("count")}
            />
          </label>
          <label>
            Cost
            <input
              type="number"
              min="0"
              step="any"
              value={f.cost ?? ""}
              onChange={set("cost")}
            />
          </label>
          <label className="wide">
            Details / result
            <input value={f.details || ""} onChange={set("details")} />
          </label>
          <label className="wide">
            Notes
            <textarea rows={2} value={f.notes || ""} onChange={set("notes")} />
          </label>
        </div>
        {err && <small className="err">{err}</small>}
        </div>
        <div className="row end mf">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn">Save</button>
        </div>
      </form>
    </div>
  );
}

// ───────────────────────── one animal ─────────────────────────
function AnimalDetail({ tag }) {
  const { D, S, api, lists } = useApp(),
    animals = useMemo(() => allAnimals(D), [D]),
    a = useMemo(
      () =>
        animals.find((x) => [x.tag, x.id].some((v) => v && low(v) === low(tag))) ||
        removedAnimals(D, animals).find((r) => low(r.tag) === low(tag)) ||
        null,
      [animals, D, tag],
    ),
    H = useMemo(() => (a ? buildHistory(a, D) : null), [a, D]),
    G = useMemo(() => (a && !a.removed ? growth(D, a) : null), [a, D]),
    Fam = useMemo(() => (a && !a.removed ? family(a, D) : null), [a, D]),
    [form, setForm] = useState(null),
    [et, setEt] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [q, setQ] = useState(""),
    [busy, setBusy] = useState("");
  const back = (
    <Link to="/admin/history" className="btn ghost hist-back">
      <ArrowLeft size={15} /> All animals
    </Link>
  );
  if (!a)
    return (
      <div>
        {back}
        <p className="empty card">
          No animal or saved history was found for “{tag}”.
        </p>
      </div>
    );
  const st = H.stats,
    cur = S.currency,
    m = (n) => cur + Math.round(num(n) * 100) / 100,
    types = [...new Set(H.timeline.map((e) => e.type))],
    rows = H.timeline.filter(
      (e) =>
        (!et || e.type === et) &&
        (!from || (e.date && e.date >= from)) &&
        (!to || (e.date && e.date <= to)) &&
        (!q ||
          [e.type, e.details, e.partner, e.notes]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase())),
    );
  const srcLink = (e) => {
    const k =
      e.src === "profile"
        ? H.g
          ? "goats"
          : H.c
            ? "cattle"
            : "animals"
        : e.src === "log"
          ? ""
          : e.src;
    return k ? (
      <Link to={"/admin/m/" + k}>{SRC[e.src] || e.src}</Link>
    ) : (
      SRC[e.src] || e.src
    );
  };
  const go = (preview) => {
    setBusy(preview ? "v" : "d");
    run(() => {
      const { doc, name } = animalPdf(H, S);
      preview ? previewPdf(doc) : savePdf(doc, name);
    }).finally(() => setBusy(""));
  };
  const del = async (e) => {
    if (
      confirm(
        "Delete this saved history entry permanently? (Entries that come from the animal record, breeding, health or vaccination records are not affected.)",
      )
    )
      await api.del("events", e.logged);
  };
  const Card = ({ t, v, s }) => (
    <div className="card stat">
      <span>{t}</span>
      <b>{v}</b>
      {s && <small>{s}</small>}
    </div>
  );
  return (
    <div>
      {back}
      <div className="row">
        <h2>
          {a.tag || a.id}{" "}
          <small>
            {a.removed
              ? "(animal record removed)"
              : [a.type, a.breed, a.gender].filter(Boolean).join(" · ")}
          </small>
        </h2>
        <span className="row tools">
          <button className="btn" disabled={!!busy} onClick={() => go(false)}>
            <Download size={15} /> {busy === "d" ? "Creating…" : "Download PDF"}
          </button>
          <button
            className="btn ghost"
            disabled={!!busy}
            onClick={() => go(true)}
          >
            <Eye size={15} /> {busy === "v" ? "Creating…" : "View PDF"}
          </button>
        </span>
      </div>
      {a.removed && (
        <p className="hint">
          This animal’s record was deleted
          {a.deletedOn ? " on " + fd(a.deletedOn) : ""}
          {a.note ? " (" + a.note + ")" : ""}. Everything that was saved about
          it is kept here.
        </p>
      )}
      {!a.removed && (
        <div className="row tools">
          <Badge v={a.health} />
          <Badge v={a.breeding} />
          {st.pregnant && (
            <span className="b y">
              Pregnant — expected {fd(st.expected)} ({st.daysRemaining} days
              left)
            </span>
          )}
        </div>
      )}
      <div className="stats">
        <Card t="Times mated" v={st.times} s={st.lastMating ? "last " + fd(st.lastMating) : ""} />
        <Card t="Kidding / calving" v={st.kiddings} s={st.kids ? st.kids + " young born" : ""} />
        <Card t="Miscarriages" v={st.miscarriages} />
        <Card t="Treatments" v={st.treatments} />
        <Card t="Vaccinations" v={st.vaccinations} />
        <Card t="Total cost" v={m(st.totalCost)} s={"bought for " + m(st.purchaseCost)} />
      </div>
      {!a.removed && (
        <div className="charts">
          <div className="card">
            <div className="row">
              <h4>
                Weight & growth{" "}
                {G.latest !== "" && (
                  <small>
                    latest {G.latest} kg{G.adg !== "" ? ` · ${G.adg} g/day average gain` : ""}
                  </small>
                )}
              </h4>
              <Link className="btn ghost" to="/admin/m/weights?new=1">
                <Plus size={14} /> Record weight
              </Link>
            </div>
            {G.rows.length > 1 ? (
              <ResponsiveContainer height={190}>
                <LineChart data={G.rows}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis unit=" kg" tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
                  <Tooltip />
                  <Line type="monotone" dataKey="weight" name="Weight (kg)" stroke="#1f6b43" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="hint">Record at least two weights to see the growth chart.</p>
            )}
          </div>
          <div className="card">
            <h4>Family</h4>
            <div className="fam">
              {[
                ["Dam (mother)", Fam.dam, Fam.damRec],
                ["Sire (father)", Fam.sire, Fam.sireRec],
              ].map(([l, v, rec]) => (
                <div key={l}>
                  <small>{l}</small>
                  {v ? (
                    rec ? (
                      <Link to={"/admin/history/" + encodeURIComponent(rec.tag || rec.id)}>{v}</Link>
                    ) : (
                      <span>{v}</span>
                    )
                  ) : (
                    <span className="mut">not recorded</span>
                  )}
                </div>
              ))}
              <div>
                <small>Offspring ({Fam.kids.length})</small>
                <span className="chips">
                  {Fam.kids.map((k) => (
                    <Link key={k.tag || k.id} className="chip" to={"/admin/history/" + encodeURIComponent(k.tag || k.id)}>
                      {k.tag || k.id}
                    </Link>
                  ))}
                  {!Fam.kids.length && <span className="mut">none recorded</span>}
                </span>
              </div>
            </div>
            <p className="hint">Taken from the Dam ID / Sire ID fields of each animal.</p>
          </div>
        </div>
      )}
      <p className="hint">
        <b>Mating dates:</b>{" "}
        {H.matings.length
          ? H.matings.map((x) => fd(x.date)).join(", ")
          : "none recorded"}
        {" · "}
        <b>Miscarriage dates:</b>{" "}
        {st.miscDates.length
          ? st.miscDates
              .map((d) => (d === "date not recorded" ? d : fd(d)))
              .join(", ")
          : "none"}
      </p>
      <div className="row tools">
        <button className="btn ghost" onClick={() => setForm({ type: "Mating" })}>
          <Plus size={14} /> Add mating
        </button>
        <button
          className="btn ghost"
          onClick={() => setForm({ type: "Miscarriage" })}
        >
          <Plus size={14} /> Add miscarriage
        </button>
        <button
          className="btn ghost"
          onClick={() => setForm({ type: "Kidding / Calving" })}
        >
          <Plus size={14} /> Add kidding / calving
        </button>
        <button className="btn ghost" onClick={() => setForm({ type: "Note" })}>
          <Plus size={14} /> Add other event
        </button>
      </div>

      <h3>Breeding & mating history</h3>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              {["#", "Mating date", "Male / partner", "Outcome", "Outcome date", "Details"].map(
                (h) => (
                  <th key={h}>{h}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {H.matings.map((x) => (
              <tr key={x.n + x.date}>
                <td>{x.n}</td>
                <td>{fd(x.date)}</td>
                <td>{x.partner}</td>
                <td>
                  <Badge v={x.outcome} />
                </td>
                <td>{fd(x.outcomeDate)}</td>
                <td>{x.detail}</td>
              </tr>
            ))}
            {!H.matings.length && (
              <tr>
                <td colSpan={6} className="empty">
                  No matings recorded yet — use “Add mating”, or enter the
                  Mating Date in Goat Management / Breeding & Reproduction.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h3>Complete history</h3>
      <div className="row tools">
        <div className="search">
          <Search size={15} />
          <input
            placeholder="Search history…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select value={et} onChange={(e) => setEt(e.target.value)}>
          <option value="">All events</option>
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <label>
          From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        {(et || from || to || q) && (
          <button
            className="btn ghost"
            onClick={() => {
              setEt("");
              setFrom("");
              setTo("");
              setQ("");
            }}
          >
            Reset
          </button>
        )}
      </div>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              {["Date", "Event", "Details", "Partner", "Count", "Cost", "Source", ""].map(
                (h) => (
                  <th key={h}>{h}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((e, i) => (
              <tr key={i}>
                <td>{e.date ? fd(e.date) : <i>Not recorded</i>}</td>
                <td>
                  <Chip t={e.type} />
                </td>
                <td style={{ whiteSpace: "normal", minWidth: 220 }}>
                  {e.details}
                  {e.notes ? <small> — {e.notes}</small> : null}
                </td>
                <td>{e.partner}</td>
                <td>{e.count}</td>
                <td>{e.cost !== "" && e.cost != null ? m(e.cost) : ""}</td>
                <td>{srcLink(e)}</td>
                <td className="act">
                  {e.logged ? (
                    <>
                      <button className="ic" title="Edit" onClick={() => setForm(e.logged)}>
                        <Pencil size={15} />
                      </button>
                      <button className="ic" title="Delete" onClick={() => del(e)}>
                        <Trash2 size={15} />
                      </button>
                    </>
                  ) : e.missing ? (
                    <button
                      className="btn ghost"
                      onClick={() =>
                        setForm({ type: e.type, details: "Date added from History" })
                      }
                    >
                      Add date
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={8} className="empty">
                  Nothing matches.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="hint">
        History is built from the animal record, Breeding & Reproduction,
        Health, Vaccination, Sales, Daily Money Usage and the Animal History
        Log. When you change a mating / kidding date in Goat or Cattle
        Management, the previous one is saved automatically, and the history of
        a deleted animal is kept. Entries you add here are saved in the Animal
        History Log (Livestock menu).
      </p>
      {form && (
        <EventForm
          key={form.rid || form.type + (form.details || "")}
          tag={a.tag || a.id}
          init={form}
          onClose={() => setForm(null)}
        />
      )}
    </div>
  );
}

// ───────────────────────── animal list ─────────────────────────
function AnimalList() {
  const { D, S } = useApp(),
    rows = useMemo(
      () => allAnimals(D).map((a) => ({ a, H: buildHistory(a, D) })),
      [D],
    ),
    gone = useMemo(
      () => removedAnimals(D, rows.map((r) => r.a)),
      [D, rows],
    ),
    [q, setQ] = useState(""),
    [ty, setTy] = useState(""),
    [page, setPage] = useState(0),
    [busy, setBusy] = useState("");
  const list = rows.filter(
    ({ a }) =>
      (!ty || a.type === ty) &&
      (!q ||
        [a.tag, a.id, a.type, a.breed, a.gender, a.health, a.breeding]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase())),
  );
  const N = 15,
    pg = list.slice(page * N, page * N + N);
  const go = (H, preview) => {
    const k = (preview ? "v" : "d") + (H.a.tag || H.a.id);
    setBusy(k);
    run(() => {
      const { doc, name } = animalPdf(H, S);
      preview ? previewPdf(doc) : savePdf(doc, name);
    }).finally(() => setBusy(""));
  };
  return (
    <div>
      <div className="row tools">
        <div className="search">
          <Search size={15} />
          <input
            placeholder="Search animals…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
          />
        </div>
        <select
          value={ty}
          onChange={(e) => {
            setTy(e.target.value);
            setPage(0);
          }}
        >
          <option value="">All types</option>
          {[...new Set(rows.map((r) => r.a.type).filter(Boolean))].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              {[
                "Tag",
                "Type",
                "Breed",
                "Gender",
                "Health",
                "Breeding",
                "Times mated",
                "Last mating",
                "Kidding / calving",
                "Miscarriages",
                "",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pg.map(({ a, H }) => (
              <tr key={(a._from || "") + a.rid + a.id + a.tag}>
                <td>
                  <Link to={"/admin/history/" + encodeURIComponent(a.tag || a.id)}>
                    <b>{a.tag || a.id}</b>
                  </Link>
                </td>
                <td>{a.type}</td>
                <td>{a.breed}</td>
                <td>{a.gender}</td>
                <td>
                  <Badge v={a.health} />
                </td>
                <td>
                  <Badge v={a.breeding} />
                </td>
                <td className="num">{H.stats.times}</td>
                <td>{fd(H.stats.lastMating)}</td>
                <td className="num">{H.stats.kiddings}</td>
                <td className="num">{H.stats.miscarriages}</td>
                <td className="act">
                  <Link
                    className="btn ghost"
                    to={"/admin/history/" + encodeURIComponent(a.tag || a.id)}
                  >
                    <Eye size={14} /> History
                  </Link>{" "}
                  <button
                    className="btn ghost"
                    disabled={!!busy}
                    onClick={() => go(H, false)}
                  >
                    <Download size={14} />{" "}
                    {busy === "d" + (a.tag || a.id) ? "…" : "PDF"}
                  </button>
                </td>
              </tr>
            ))}
            {!pg.length && (
              <tr>
                <td colSpan={11} className="empty">
                  No animals found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="row end pager">
        <span>{list.length} animals</span>
        <button className="btn ghost" disabled={!page} onClick={() => setPage(page - 1)}>
          Prev
        </button>
        <span>
          Page {page + 1}/{Math.max(1, Math.ceil(list.length / N))}
        </span>
        <button
          className="btn ghost"
          disabled={(page + 1) * N >= list.length}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </div>
      {gone.length > 0 && (
        <>
          <h3>Removed animals — history kept</h3>
          <div className="card scroll">
            <table>
              <thead>
                <tr>
                  {["Tag", "Removed on", "Details", "Saved entries", ""].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {gone.map((r) => (
                  <tr key={r.tag}>
                    <td>
                      <b>{r.tag}</b>
                    </td>
                    <td>{fd(r.deletedOn)}</td>
                    <td>{r.note}</td>
                    <td className="num">{r.events}</td>
                    <td className="act">
                      <Link
                        className="btn ghost"
                        to={"/admin/history/" + encodeURIComponent(r.tag)}
                      >
                        <Eye size={14} /> History
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

// ───────────────────────── report builder ─────────────────────────
function Reports() {
  const { D, S } = useApp(),
    [preset, setPreset] = useState("All time"),
    [a, setA] = useState(""),
    [b, setB] = useState(""),
    [type, setType] = useState(""),
    [sel, setSel] = useState(() => new Set(["summary", "breeding"])),
    [busy, setBusy] = useState("");
  const [from, to] = preset === "All time" ? ["", ""] : range(preset, a, b),
    types = [...new Set(allAnimals(D).map((x) => x.type).filter(Boolean))];
  const make = (keys, preview, tag) => {
    setBusy(tag);
    run(() => {
      const { doc, name } = farmReport({ D, S }, { portions: keys, from, to, type });
      preview ? previewPdf(doc) : savePdf(doc, name);
    }).finally(() => setBusy(""));
  };
  const all = PORTIONS.map((p) => p[0]),
    chosen = all.filter((k) => sel.has(k)),
    flip = (k) =>
      setSel((s) => {
        const n = new Set(s);
        n.has(k) ? n.delete(k) : n.add(k);
        return n;
      });
  return (
    <div>
      <p className="hint">
        Choose the period and animal type, then download any single section or
        several sections together as one PDF — or the whole project. Every PDF
        has a header, status colours, totals and page numbers.
      </p>
      <div className="card form">
        <div className="row tools">
          <label>
            Period{" "}
            <select value={preset} onChange={(e) => setPreset(e.target.value)}>
              {["All time", "Today", "This Week", "This Month", "Last Month", "This Year", "Custom"].map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          </label>
          {preset === "Custom" && (
            <>
              <label>
                From <input type="date" value={a} onChange={(e) => setA(e.target.value)} />
              </label>
              <label>
                To <input type="date" value={b} onChange={(e) => setB(e.target.value)} />
              </label>
            </>
          )}
          <label>
            Animal type{" "}
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">All animals</option>
              {types.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="row tools">
          <button
            className="btn"
            disabled={!!busy}
            onClick={() => make(all, false, "all")}
          >
            <Download size={15} />{" "}
            {busy === "all" ? "Creating…" : "Download whole project (PDF)"}
          </button>
          <button
            className="btn"
            disabled={!!busy || !chosen.length}
            onClick={() => make(chosen, false, "sel")}
          >
            <FileText size={15} />{" "}
            {busy === "sel"
              ? "Creating…"
              : `Download selected (${chosen.length}) as one PDF`}
          </button>
          <button
            className="btn ghost"
            disabled={!!busy || !chosen.length}
            onClick={() => make(chosen, true, "selv")}
          >
            <Eye size={15} /> View selected
          </button>
          <button className="btn ghost" onClick={() => setSel(new Set(all))}>
            Select all
          </button>
          <button className="btn ghost" onClick={() => setSel(new Set())}>
            Clear
          </button>
        </div>
        <div className="hist-pick">
          {PORTIONS.map(([k, label]) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={sel.has(k)}
                onChange={() => flip(k)}
              />
              <span>{label}</span>
              <button
                type="button"
                className="btn ghost"
                disabled={!!busy}
                onClick={() => make([k], false, "d" + k)}
              >
                <Download size={14} /> {busy === "d" + k ? "…" : "PDF"}
              </button>
              <button
                type="button"
                className="btn ghost"
                disabled={!!busy}
                onClick={() => make([k], true, "v" + k)}
              >
                <Eye size={14} /> {busy === "v" + k ? "…" : "View"}
              </button>
            </label>
          ))}
        </div>
      </div>
      <p className="hint">
        Bangla text (for example in Supervision) cannot be drawn by the PDF
        fonts and appears as “[Bangla text]” in the PDF. It is always kept in
        the database, the Excel export and the backup file.
      </p>
    </div>
  );
}

export default function HistoryPage() {
  const { tag } = useParams(),
    [tab, setTab] = useState("animals");
  if (tag) return <AnimalDetail key={tag} tag={decodeURIComponent(tag)} />;
  return (
    <div>
      <div className="row">
        <h2>History & Reports</h2>
      </div>
      <p className="hint">
        Open any animal to see its full saved history — purchase date, every
        mating date and how many times it was mated, pregnancies, kidding /
        calving, miscarriage dates, treatments, vaccinations, sale or death —
        and download it as a PDF. Use “Download Reports” for any other portion
        or the whole project.
      </p>
      <div className="row tools">
        {[
          ["animals", "Animal History"],
          ["reports", "Download Reports"],
        ].map(([k, l]) => (
          <button
            key={k}
            className={"btn " + (tab === k ? "" : "ghost")}
            onClick={() => setTab(k)}
          >
            {l}
          </button>
        ))}
      </div>
      {tab === "animals" ? <AnimalList /> : <Reports />}
    </div>
  );
}
