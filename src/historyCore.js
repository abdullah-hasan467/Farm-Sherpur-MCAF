// Animal history engine.
//  • buildHistory(animal, D)  → complete timeline + statistics for ONE animal (purchase, matings, pregnancies, kidding/calving,
//    miscarriages, treatments, vaccinations, sales, death …) assembled from the animal profile, Breeding & Reproduction,
//    Health, Vaccination, Sales, Daily Money Usage and the Animal History Log.
//  • trackChanges(…)          → when a goat / cattle / animal record is edited, the values that are about to be overwritten
//    (e.g. the previous mating date) are saved into the Animal History Log first, so nothing is ever lost.
//  • archiveAnimal(…)         → before an animal record is deleted, its whole history is saved into the Animal History Log.
import { low, same, num, today, addDays, diff, normCat, allAnimals } from "./calc";

const ANIMAL_MODS = ["goats", "cattle", "animals"];
const DEAD = ["Deceased", "Died"];
// event types that can only happen once per date for one animal — used to merge the same event coming from two places
const ONCE = [
  "Mating",
  "Birth",
  "Purchase",
  "Pregnancy Confirmed",
  "Kidding / Calving",
  "Miscarriage",
  "Weaning",
  "Sale",
  "Death",
];
export const KIDDING = "Kidding / Calving";

const ids = (a) => [a.tag, a.id].filter(Boolean).map(low);
const hit = (list, ...vals) => vals.some((v) => v && list.includes(low(v)));
const sum = (a, f) => a.reduce((s, x) => s + num(f(x)), 0);

let seq = 0;
const evId = () =>
  "EV-" +
  Date.now().toString(36).toUpperCase() +
  (seq++).toString(36).toUpperCase() +
  Math.random().toString(36).slice(2, 4).toUpperCase();
export const mkEvent = (tag, type, date, o = {}) => {
  const id = evId();
  return {
    id,
    rid: id,
    tag: tag || "",
    date: date || "",
    type,
    partner: o.partner || "",
    count: o.count ?? "",
    details: o.details || "",
    cost: o.cost ?? "",
    notes: o.notes || "",
    src: o.src || "Entered by hand",
  };
};

// ───────────────────────── timeline for one animal ─────────────────────────
export function buildHistory(a, D) {
  const k = ids(a),
    g = (D.goats || []).find((x) => hit(k, x.tag, x.id)),
    c = (D.cattle || []).find((x) => hit(k, x.tag, x.id)),
    reg = (D.animals || []).find((x) => hit(k, x.tag, x.id)),
    pick = (f) => a[f] || g?.[f] || c?.[f] || reg?.[f] || "",
    E = [];
  const add = (type, date, o = {}) =>
    E.push({ type, date: date || "", src: "profile", ...o });

  // 1) logged events first: they win when the same event also exists elsewhere
  for (const e of D.events || [])
    if (hit(k, e.tag))
      E.push({
        type: e.type,
        date: e.date || "",
        partner: e.partner,
        count: e.count,
        details: e.details,
        cost: e.cost,
        notes: e.notes,
        src: "log",
        logged: e,
        missing: !e.date && ["Miscarriage", "Death"].includes(e.type),
      });

  // 2) the animal's own record
  const dob = pick("dob");
  if (dob) add("Birth", dob, { details: "Date of birth" });
  const pdate = pick("pdate");
  const buyRows = (D.daily || []).filter(
      (r) =>
        !r.bill && normCat(r.cat) === "Livestock Purchase" && hit(k, r.tag),
    ),
    purchaseCost = buyRows.length ? sum(buyRows, (r) => r.amount) : num(pick("cost"));
  if (pdate)
    add("Purchase", pdate, {
      details: "Purchased",
      cost: purchaseCost || "",
    });
  if (g) {
    if (g.mating)
      add("Mating", g.mating, {
        partner: g.buck,
        details: g.mating
          ? `Expected kidding ${addDays(g.mating, 150)}`
          : "",
      });
    if (g.actual)
      add(KIDDING, g.actual, {
        count: g.kids,
        details:
          [
            g.mk !== "" && g.mk != null ? `${g.mk} male` : "",
            g.fk !== "" && g.fk != null ? `${g.fk} female` : "",
            g.bwt ? `birth weight ${g.bwt} kg` : "",
          ]
            .filter(Boolean)
            .join(", ") || "Kidding",
      });
    if (g.wean)
      add("Weaning", g.wean, {
        details: g.wwt ? `weaning weight ${g.wwt} kg` : "Weaned",
      });
    if (g.status === "Miscarriage")
      add("Miscarriage", "", {
        details: "Status is Miscarriage — date was not recorded",
        missing: true,
      });
  }
  if (c?.mating)
    add("Mating", c.mating, {
      partner: c.bull,
      details: `Expected calving ${c.expCalve || addDays(c.mating, 283)}`,
    });
  if (c?.calved)
    add(KIDDING, c.calved, {
      details: c.lact ? `Calving — lactation ${c.lact}` : "Calving",
    });
  const bst = pick("breeding");
  if (bst === "Miscarriage" && !g)
    add("Miscarriage", "", {
      details: "Breeding status is Miscarriage — date was not recorded",
      missing: true,
    });
  if (DEAD.includes(pick("health")))
    add("Death", "", {
      details: `Health status is ${pick("health")} — date was not recorded`,
      missing: true,
    });

  // 3) Breeding & Reproduction records (as dam and as sire)
  for (const b of D.breeding || []) {
    const dam = hit(k, b.female),
      sire = hit(k, b.male);
    if (!dam && !sire) continue;
    const o = { src: "breeding", rid: b.rid };
    if (b.date)
      add("Mating", b.date, {
        ...o,
        partner: dam ? b.male : b.female,
        role: dam ? "" : "sire",
        details: b.method ? `Method: ${b.method}` : "",
      });
    if (!dam) continue;
    if (b.conf === "Pregnant" || (b.conf && b.confDate && b.conf !== "Miscarriage"))
      add("Pregnancy Confirmed", b.confDate, {
        ...o,
        details: b.conf + (b.expected ? ` — expected ${b.expected}` : ""),
      });
    if (b.conf === "Miscarriage" || /miscarr|abort/i.test(b.result || ""))
      add("Miscarriage", b.actual || b.confDate || "", {
        ...o,
        details: b.result || "Miscarriage",
        missing: !(b.actual || b.confDate),
      });
    else if (b.actual)
      add(KIDDING, b.actual, {
        ...o,
        count: b.offspring,
        details: b.result || "Birth",
      });
  }

  // 4) treatment, vaccination, sale and purchase payments
  for (const h of D.health || [])
    if (hit(k, h.tag, h.animalId))
      add("Treatment", h.date, {
        src: "health",
        rid: h.rid,
        details:
          [
            h.problem && h.problem !== "N/A" ? h.problem : "",
            h.diag && h.diag !== "Normal" ? "diagnosis: " + h.diag : "",
            h.treat,
            h.medicine,
            h.dose ? "dose: " + h.dose : "",
            h.vet ? "by " + h.vet : "",
          ]
            .filter(Boolean)
            .join(" · ") || "Health check",
        cost: h.cost,
        status: h.status,
      });
  for (const v of D.vaccination || [])
    if (hit(k, v.tag, v.animalId))
      add("Vaccination", v.date, {
        src: "vaccination",
        rid: v.rid,
        details:
          [
            v.vaccine,
            v.dose ? "(" + v.dose + ")" : "",
            v.provider ? "by " + v.provider : "",
            v.next ? "next due " + v.next : "",
          ]
            .filter(Boolean)
            .join(" "),
        cost: v.cost,
        status: v.status,
      });
  for (const s of D.sales || [])
    if (hit(k, s.tag, s.animalId))
      add("Sale", s.date, {
        src: "sales",
        rid: s.rid,
        details: `Sold to ${s.customer || "—"} for ${num(s.total)} (paid ${num(s.paid)}, due ${num(s.due)})`,
      });

  const wts = (D.weights || [])
    .filter((w) => hit(k, w.tag, w.animalId) && w.date && w.weight !== "" && w.weight != null)
    .sort((x, y) => x.date.localeCompare(y.date));
  for (const w of wts)
    add("Weight", w.date, {
      src: "weights",
      rid: w.rid,
      details:
        `${w.weight} kg` +
        (w.gain !== "" && w.gain != null
          ? ` (${w.gain >= 0 ? "+" : ""}${w.gain} kg in ${w.days} days = ${w.adg} g/day)`
          : ""),
    });

  // 5) merge duplicates (same type + same date), keeping the first and filling gaps from the others
  const seen = new Map(),
    T = [];
  for (const e of E) {
    const key = ONCE.includes(e.type) && e.date ? e.type + "|" + e.date + "|" + (e.role || "") : null;
    if (key && seen.has(key)) {
      const f = seen.get(key);
      for (const p of ["partner", "count", "details", "cost"])
        if ((f[p] === "" || f[p] == null) && e[p] !== "" && e[p] != null)
          f[p] = e[p];
      continue;
    }
    if (key) seen.set(key, e);
    T.push(e);
  }
  // an undated "Miscarriage" placeholder disappears as soon as a dated miscarriage exists
  const datedMisc = T.some((e) => e.type === "Miscarriage" && e.date),
    datedDeath = T.some((e) => e.type === "Death" && e.date);
  const timeline = T.filter(
    (e) =>
      !(e.missing && e.type === "Miscarriage" && datedMisc) &&
      !(e.missing && e.type === "Death" && datedDeath),
  ).sort((x, y) =>
    !x.date && !y.date
      ? 0
      : !x.date
        ? 1
        : !y.date
          ? -1
          : x.date.localeCompare(y.date) ||
            ONCE.indexOf(x.type) - ONCE.indexOf(y.type),
  );

  // ───── statistics ─────
  const of = (t) => timeline.filter((e) => e.type === t),
    own = of("Mating").filter((e) => e.role !== "sire" && e.date),
    sired = of("Mating").filter((e) => e.role === "sire" && e.date),
    births = of(KIDDING),
    misc = of("Miscarriage"),
    treat = of("Treatment"),
    vacc = of("Vaccination");
  const outcomes = [...births, ...misc]
    .filter((e) => e.date)
    .sort((x, y) => x.date.localeCompare(y.date));
  const matings = own.map((m, i) => {
    const nxt = own[i + 1]?.date || "9999-12-31",
      o = outcomes.find((x) => x.date >= m.date && x.date < nxt),
      lostUndated = !o && i === own.length - 1 && misc.some((x) => !x.date);
    return {
      n: i + 1,
      date: m.date,
      partner: m.partner || "",
      outcome: o
        ? o.type === "Miscarriage"
          ? "Miscarriage"
          : "Kidding / Calving"
        : lostUndated
          ? "Miscarriage"
          : diff(m.date, today()) <= 155
            ? "Pending"
            : "No outcome recorded",
      outcomeDate: o?.date || "",
      detail: lostUndated
        ? "date of miscarriage not recorded"
        : o
        ? [o.count !== "" && o.count != null ? o.count + " born" : "", o.details]
            .filter(Boolean)
            .join(" — ")
        : "",
    };
  });
  const milk = (D.milk || []).filter((m) => hit(k, m.tag, m.animalId)),
    cDone = c && c.calved && (!c.mating || c.calved >= c.mating),
    pr = g
      ? { m: g.mating, done: g.actual, st: g.status, ex: g.expected, pd: g.pdays, rm: g.remain }
      : c
        ? { m: c.mating, done: cDone, st: c.breeding, ex: c.expCalve, pd: c.pdays, rm: c.remain }
        : null,
    preg =
      pr &&
      (pr.m || pr.ex) &&
      !pr.done &&
      pr.st !== "Miscarriage" &&
      (pr.st === "Pregnant" || a.breeding === "Pregnant" || (c && c.breeding === "Pregnant"));
  const treatCost = sum(treat, (e) => e.cost),
    vaccCost = sum(vacc, (e) => e.cost);
  const stats = {
    times: own.length,
    sired: sired.length,
    firstMating: own[0]?.date || "",
    lastMating: own[own.length - 1]?.date || "",
    kiddings: births.length,
    kids: sum(births, (e) => e.count),
    miscarriages: misc.length,
    miscDates: misc.map((e) => e.date || "date not recorded"),
    treatments: treat.length,
    vaccinations: vacc.length,
    treatCost,
    vaccCost,
    purchaseCost,
    totalCost: purchaseCost + treatCost + vaccCost,
    milkDays: milk.length,
    milkLitres: sum(milk, (m) => num(m.am) + num(m.pm)),
    sold: sum(of("Sale"), () => 1),
    latestWeight: wts.length ? num(wts[wts.length - 1].weight) : "",
    weightAdg:
      wts.length > 1 && diff(wts[0].date, wts[wts.length - 1].date) > 0
        ? Math.round(
            ((num(wts[wts.length - 1].weight) - num(wts[0].weight)) /
              diff(wts[0].date, wts[wts.length - 1].date)) *
              1000,
          )
        : "",
    pregnant: !!preg,
    expected: preg ? pr.ex : "",
    daysPregnant: preg ? pr.pd : "",
    daysRemaining: preg ? pr.rm : "",
  };
  return {
    a,
    g,
    c,
    timeline,
    matings,
    misc,
    births,
    treat,
    vacc,
    stats,
    weights: wts,
    health: (D.health || []).filter((h) => hit(k, h.tag, h.animalId)),
    vaccination: (D.vaccination || []).filter((v) => hit(k, v.tag, v.animalId)),
    sales: (D.sales || []).filter((s) => hit(k, s.tag, s.animalId)),
  };
}

// Animals that no longer have a record but still have history in the log (deleted animals — their history is never thrown away)
export function removedAnimals(D, animals) {
  const have = new Set(animals.flatMap(ids)),
    by = {};
  for (const e of D.events || []) {
    const t = low(e.tag);
    if (!t || have.has(t)) continue;
    (by[t] ||= { tag: e.tag, events: [] }).events.push(e);
  }
  return Object.values(by).map((x) => {
    const del = x.events.find((e) => e.type === "Record Deleted");
    return {
      tag: x.tag,
      id: x.tag,
      type: "Removed",
      removed: true,
      deletedOn: del?.date || "",
      note: del?.details || "",
      events: x.events.length,
    };
  });
}

// ───────────────────────── automatic logging ─────────────────────────
// Date fields that can repeat in an animal's life: when the value changes to a LATER date (or is cleared) the old one is a real
// past event and is kept; when it changes to an EARLIER date it is treated as a correction of a typing mistake.
const REPEAT = {
  goats: [
    [
      "mating",
      "Mating",
      (r) => ({
        partner: r.buck,
        details: "Mating (saved when the record was edited)",
      }),
    ],
    [
      "actual",
      KIDDING,
      (r) => ({
        count: r.kids,
        details:
          [
            r.mk !== "" && r.mk != null ? `${r.mk} male` : "",
            r.fk !== "" && r.fk != null ? `${r.fk} female` : "",
          ]
            .filter(Boolean)
            .join(", ") || "Kidding",
      }),
    ],
    [
      "wean",
      "Weaning",
      (r) => ({ details: r.wwt ? `weaning weight ${r.wwt} kg` : "Weaned" }),
    ],
  ],
  cattle: [
    [
      "mating",
      "Mating",
      (r) => ({ partner: r.bull, details: "Mating (saved when the record was edited)" }),
    ],
    [
      "calved",
      KIDDING,
      (r) => ({ details: r.lact ? `Calving — lactation ${r.lact}` : "Calving" }),
    ],
  ],
  animals: [],
};
const STATUS = [
  ["status", "Pregnancy status"],
  ["breeding", "Breeding status"],
  ["health", "Health status"],
];

// Called after an animal record has been saved. `before` = the record as it was (undefined for a new record).
export async function trackChanges(api, T, modKey, before, after) {
  if (!ANIMAL_MODS.includes(modKey) || !before) return 0;
  const tag = after.tag || after.id || before.tag || before.id;
  if (!tag) return 0;
  const have = new Set(
      (T.events || [])
        .filter((e) => same(e.tag, tag))
        .map((e) => e.type + "|" + e.date),
    ),
    src = "Auto-saved when the record was edited";
  let n = 0;
  const put = async (type, date, o = {}, dedupe = true) => {
    const key = type + "|" + date;
    if (dedupe && date && have.has(key)) return;
    have.add(key);
    await api.put("events", mkEvent(tag, type, date, { src, ...o }));
    n++;
  };
  for (const [f, type, info] of REPEAT[modKey] || []) {
    const o = before[f],
      v = after[f];
    if (o === v) continue;
    // an earlier date than before = a typing correction: move the entry that was auto-saved for the wrong date instead of adding another one
    if (o && v && v < o) {
      const prev = (T.events || []).find(
        (e) =>
          same(e.tag, tag) && e.type === type && e.date === o && e.src === src,
      );
      if (prev) {
        await api.put("events", { ...prev, date: v });
        have.delete(type + "|" + o);
        have.add(type + "|" + v);
        n++;
        continue;
      }
    }
    if (o && (!v || v > o)) await put(type, o, info(before));
    if (v) await put(type, v, info(after));
  }
  for (const [f, label] of STATUS) {
    const o = before[f] || "",
      v = after[f] || "";
    if (o === v || !(o || v)) continue;
    await put(
      "Status Change",
      today(),
      { details: `${label}: ${o || "—"} → ${v || "—"}` },
      false,
    );
    if (v === "Miscarriage" && o !== "Miscarriage")
      await put("Miscarriage", today(), {
        details:
          "Recorded when the status was set to Miscarriage (date = the day it was entered — edit the date in History if it happened earlier)",
      });
    if (DEAD.includes(v) && !DEAD.includes(o))
      await put("Death", today(), {
        details: "Recorded when the health status was set to " + v,
      });
  }
  return n;
}

// Called just before an animal record is deleted: its whole history is copied into the Animal History Log.
export async function archiveAnimal(api, D, a) {
  const tag = a.tag || a.id;
  if (!tag) return 0;
  const H = buildHistory(a, D),
    src = "Archived when the animal record was deleted";
  let n = 0;
  for (const e of H.timeline.filter((x) => x.src === "profile")) {
    await api.put(
      "events",
      mkEvent(tag, e.type, e.date, {
        partner: e.partner,
        count: e.count,
        details: e.details,
        cost: e.cost,
        src,
      }),
    );
    n++;
  }
  await api.put(
    "events",
    mkEvent(tag, "Record Deleted", today(), {
      details:
        [a.type, a.breed, a.gender, a.dob ? "born " + a.dob : "", a.pdate ? "bought " + a.pdate : "", a.health]
          .filter(Boolean)
          .join(" · ") || "Animal record removed",
      src,
    }),
  );
  return n + 1;
}

// Every animal on the farm with its key numbers (used by the History list and the reports)
export function allWithHistory(D) {
  return allAnimals(D).map((a) => ({ a, H: buildHistory(a, D) }));
}
