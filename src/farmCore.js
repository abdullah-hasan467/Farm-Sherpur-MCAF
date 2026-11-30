// Farm planning logic: breeding planner (due dates, pregnancy checks, re-breeding, weaning) and the farm calendar.
// Pure functions — they only read the derived data `D`.
import { today, addDays, diff, num, low, allAnimals } from "./calc";
import { buildHistory } from "./historyCore";

// gestation length in days by animal family
export const GEST = { goat: 150, sheep: 150, cattle: 283, cow: 283, buffalo: 310, deer: 235 };
export const gestOf = (type) => {
  const t = String(type || "").toLowerCase();
  const k = Object.keys(GEST).find((x) => t.startsWith(x));
  return k ? GEST[k] : 150;
};
const DEAD = ["Deceased", "Died"];
const isFemale = (a) => String(a.gender || "").toLowerCase() !== "male";
const ageMonths = (a) => (a.ageM === "" || a.ageM == null ? null : num(a.ageM));
const firstBreedAge = (type) => (gestOf(type) > 200 ? 15 : 8); // months

// ───────────────────────── breeding planner ─────────────────────────
export function planner(D) {
  const t = today(),
    out = { due: [], check: [], rebreed: [], wean: [], first: [], pregnant: 0, females: 0 };
  for (const a of allAnimals(D)) {
    if (DEAD.includes(a.health) || !isFemale(a)) continue;
    out.females++;
    const H = buildHistory(a, D),
      st = H.stats,
      id = a.tag || a.id,
      base = { tag: id, type: a.type, breed: a.breed, shed: a.shed };
    const last = H.matings[H.matings.length - 1],
      lastBirth = [...H.births].filter((e) => e.date).pop(),
      pending = last && last.outcome === "Pending",
      confirmed =
        a.breeding === "Pregnant" ||
        H.timeline.some(
          (e) => e.type === "Pregnancy Confirmed" && e.date >= (last?.date || ""),
        );
    const markedPreg = H.stats.pregnant || a.breeding === "Pregnant" || H.g?.status === "Pregnant";
    if (!pending && markedPreg && (H.stats.expected || H.c?.expCalve || H.g?.expected)) {
      // marked Pregnant (e.g. a cow) with an expected date but no matching mating record
      out.pregnant++;
      const exp = H.stats.expected || H.c?.expCalve || H.g?.expected;
      out.due.push({
        ...base,
        date: exp,
        days: diff(t, exp),
        note: `marked Pregnant${H.c?.mating || H.g?.mating ? " · mated " + (H.c?.mating || H.g?.mating) : ""}`,
      });
    } else if (pending) {
      out.pregnant++;
      const exp =
        (H.stats.pregnant ? H.stats.expected : "") ||
        (H.g && H.g.expected && !H.g.actual ? H.g.expected : "") ||
        addDays(last.date, gestOf(a.type));
      out.due.push({
        ...base,
        date: exp,
        days: diff(t, exp),
        note: `mated ${last.date}${last.partner ? " with " + last.partner : ""}${confirmed ? " · confirmed pregnant" : ""}`,
      });
      const since = diff(last.date, t);
      if (!confirmed && since >= 25 && since <= 75)
        out.check.push({
          ...base,
          date: addDays(last.date, 45),
          days: since,
          note: `mated ${last.date} (${since} days ago) — pregnancy not confirmed yet`,
        });
    } else if (lastBirth && !(last && last.date > lastBirth.date)) {
      const since = diff(lastBirth.date, t);
      if (since >= 45)
        out.rebreed.push({
          ...base,
          date: lastBirth.date,
          days: since,
          note: `${a.type && gestOf(a.type) > 200 ? "calved" : "kidded"} ${lastBirth.date} — ${since} days ago, not mated since`,
        });
    } else if (!last && !lastBirth && a.breeding !== "Pregnant") {
      const m = ageMonths(a);
      if (m != null && m >= firstBreedAge(a.type))
        out.first.push({
          ...base,
          date: "",
          days: m,
          note: `${m} months old — no mating recorded yet`,
        });
    }
    // weaning: young born 75–150 days ago and no weaning date
    if (H.g && H.g.actual && !H.g.wean && num(H.g.kids) > 0) {
      const since = diff(H.g.actual, t);
      if (since >= 75 && since <= 180)
        out.wean.push({
          ...base,
          date: addDays(H.g.actual, 90),
          days: since,
          note: `${H.g.kids} kid(s) born ${H.g.actual} (${since} days ago) — no weaning date`,
        });
    }
  }
  out.due.sort((x, y) => x.date.localeCompare(y.date));
  out.check.sort((x, y) => y.days - x.days);
  out.rebreed.sort((x, y) => y.days - x.days);
  out.wean.sort((x, y) => y.days - x.days);
  out.first.sort((x, y) => y.days - x.days);
  return out;
}

// ───────────────────────── calendar ─────────────────────────
// every kind of event shown on the farm calendar
export const KINDS = {
  birth: { label: "Expected birth / calving", color: "#d9488f", g: "Breeding" },
  check: { label: "Pregnancy check", color: "#7c5cd6", g: "Breeding" },
  rebreed: { label: "Ready to re-breed", color: "#1f9d63", g: "Breeding" },
  wean: { label: "Weaning", color: "#0f9b8e", g: "Breeding" },
  mating: { label: "Mating / insemination", color: "#b5479c", g: "Breeding" },
  calving: { label: "Kidding / calving", color: "#2fa84f", g: "Breeding" },
  miscarriage: { label: "Miscarriage", color: "#a61e1e", g: "Breeding" },
  vacc: { label: "Vaccination due", color: "#e08a00", g: "Health" },
  vaccgiven: { label: "Vaccination given", color: "#c2a000", g: "Health" },
  follow: { label: "Treatment follow-up", color: "#d93f3f", g: "Health" },
  treatment: { label: "Treatment", color: "#e5635a", g: "Health" },
  task: { label: "Task", color: "#2f7de1", g: "Work" },
  reminder: { label: "Reminder / alert", color: "#e41e3f", g: "Work" },
  sale: { label: "Sale", color: "#7c5cd6", g: "Money" },
  purchase: { label: "Animal bought", color: "#8a6d3b", g: "Money" },
  due: { label: "Payment pending", color: "#c0392b", g: "Money" },
  invest: { label: "Investment", color: "#5a6bd6", g: "Money" },
  order: { label: "Customer order", color: "#d9488f", g: "Customers" },
  inquiry: { label: "Inquiry", color: "#0f9b8e", g: "Customers" },
};
export function calendarEvents(D, plan = planner(D), reminders = []) {
  const E = [],
    add = (kind, date, title, sub = "", to = "") =>
      date && E.push({ kind, date, title, sub, to });
  const hist = (tag) => "/admin/history/" + encodeURIComponent(tag);
  for (const r of plan.due) add("birth", r.date, `${r.tag} — expected ${gestOf(r.type) > 200 ? "calving" : "birth"}`, r.note, hist(r.tag));
  for (const r of plan.check) add("check", r.date, `${r.tag} — pregnancy check`, r.note, hist(r.tag));
  for (const r of plan.rebreed) add("rebreed", addDays(r.date, 60), `${r.tag} — ready to re-breed`, r.note, hist(r.tag));
  for (const r of plan.wean) add("wean", r.date, `${r.tag} — weaning`, r.note, hist(r.tag));
  // what already happened, taken from each animal's history
  for (const a of allAnimals(D)) {
    const H = buildHistory(a, D),
      id = a.tag || a.id;
    for (const e of H.timeline) {
      const t = { Mating: "mating", "Kidding / Calving": "calving", Miscarriage: "miscarriage", Treatment: "treatment", Vaccination: "vaccgiven", Sale: "sale", Purchase: "purchase" }[e.type];
      if (t && e.date && !(e.type === "Mating" && e.role === "sire"))
        add(t, e.date, `${id} — ${KINDS[t].label.toLowerCase()}`, [e.partner && "with " + e.partner, e.details].filter(Boolean).join(" · "), hist(id));
    }
  }
  for (const v of D.vaccination || [])
    if (v.next) add("vacc", v.next, `${v.tag || v.animalId} — ${v.vaccine || "vaccination"} due`, v.status || "", "/admin/m/vaccination");
  for (const h of D.health || [])
    if (h.follow && !["Healthy", "Recovered"].includes(h.status))
      add("follow", h.follow, `${h.tag || h.animalId} — follow-up`, h.problem || h.diag || "", "/admin/m/health");
  for (const k of D.tasks || [])
    if (k.due && !["Done", "Cancelled"].includes(k.status))
      add("task", k.due, k.title || "Task", [k.priority, k.assignee].filter(Boolean).join(" · "), "/admin/m/tasks");
  for (const o of D.orders || []) add("order", o.date, `Order — ${o.name || ""}`, [o.product, o.qty && o.qty + " " + (o.unit || ""), o.status].filter(Boolean).join(" · "), "/admin/m/orders");
  for (const q of D.inquiries || []) add("inquiry", q.date, `Inquiry — ${q.name || ""}`, q.msg || "", "/admin/m/inquiries");
  for (const i of D.investments || []) add("invest", i.date, `Investment — ${i.who || ""}`, `${i.amount || ""} ${i.purpose || ""}`.trim(), "/admin/m/investments");
  for (const s of D.sales || []) if (num(s.due) > 0 && s.date) add("due", s.date, `Customer owes — ${s.customer || ""}`, `due ${s.due}`, "/admin/m/sales");
  for (const p of D.purchases || []) if (num(p.due) > 0 && p.date) add("due", p.date, `Owed to supplier — ${p.supplier || ""}`, `due ${p.due}`, "/admin/m/purchases");
  for (const x of D.expenses || []) if (num(x.due) > 0 && x.date) add("due", x.date, `Expense unpaid — ${x.supplier || x.desc || ""}`, `due ${x.due}`, "/admin/m/expenses");
  // alerts shown in Notifications (low stock, overdue vaccines…) appear on today's date
  const t0 = today();
  for (const r of reminders) add("reminder", t0, r[1], r[2], "/admin/notifications");
  return E.sort((a, b) => a.date.localeCompare(b.date));
}

// 6-week month grid (Monday first) for year/month (month 0-11)
export function monthGrid(year, month) {
  const first = new Date(Date.UTC(year, month, 1)),
    start = new Date(first);
  start.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    return { date: d.toISOString().slice(0, 10), inMonth: d.getUTCMonth() === month };
  });
}

// weight growth for one animal: [{date, weight, adg}] + overall average daily gain (g/day)
export function growth(D, a) {
  const k = [a.tag, a.id].filter(Boolean).map(low),
    L = (D.weights || [])
      .filter((w) => [w.tag, w.animalId].some((v) => v && k.includes(low(v))) && w.date && w.weight !== "" && w.weight != null)
      .sort((x, y) => x.date.localeCompare(y.date)),
    f = L[0],
    l = L[L.length - 1],
    d = f && l ? diff(f.date, l.date) : 0;
  return {
    rows: L.map((w) => ({ date: w.date, weight: num(w.weight), adg: w.adg })),
    latest: l ? num(l.weight) : "",
    adg: L.length > 1 && d > 0 ? Math.round(((num(l.weight) - num(f.weight)) / d) * 1000) : "",
  };
}

// parents and offspring from the Dam / Sire fields
export function family(a, D) {
  const k = [a.tag, a.id].filter(Boolean).map(low),
    all = allAnimals(D),
    find = (v) => (v ? all.find((x) => [x.tag, x.id].some((y) => y && low(y) === low(v))) : null),
    pick = (f) => a[f] || find(a.tag || a.id)?.[f] || "";
  return {
    dam: pick("dam"),
    sire: pick("sire"),
    damRec: find(pick("dam")),
    sireRec: find(pick("sire")),
    kids: all.filter((x) => [x.dam, x.sire].some((v) => v && k.includes(low(v)))),
  };
}
