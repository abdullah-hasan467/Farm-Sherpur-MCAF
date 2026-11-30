import { MODS, DEFAULTS, REQ_CATS, CAPITAL_CATS } from "../shared/modules";
export const iso = (d) => d.toISOString().slice(0, 10);
export const today = () => iso(new Date());
export const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return iso(x);
};
export const diff = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
export const num = (v) => parseFloat(v) || 0;
export const mdiff = (a, b) => {
  a = new Date(a);
  b = new Date(b);
  let m =
    (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  if (b.getDate() < a.getDate()) m--;
  return Math.max(m, 0);
};
const by = (a, k) => {
  const o = {};
  (a || []).forEach((r) => (o[r[k]] = o[r[k]] || []).push(r));
  return o;
};
const sum = (a, f) => (a || []).reduce((s, r) => s + num(f(r)), 0);
const vstat = (r) =>
  !r.next
    ? ""
    : r.next < today()
      ? "Overdue"
      : r.next <= addDays(today(), 7)
        ? "Due Soon"
        : "Up To Date";
const pstat = (t, p) => (p >= t && t > 0 ? "Paid" : p > 0 ? "Partial" : "Due");
// ───────── Finance coordination ─────────
// ONE rule set keeps Sales, Customers, Purchases, Expenses, Suppliers, Farm Investment, Members and Daily Money Usage in step:
//  • Daily Money Usage = the cash book (money actually paid out). Every row that does NOT pay a bill automatically appears in Expenses
//    (source = Daily Money Usage, id EXD-<transaction id>) with its expense category and type — nothing is typed twice.
//  • Purchases / manual Expenses are BILLS. A Daily row that picks “Pays Bill” settles that bill (not a new expense), so Paid / Due / Status,
//    Supplier balances and Payables always follow the payments. “Paid at Entry” on a bill is a payment made when the bill is entered.
//  • Expense Type: Capital = Livestock Purchase + Equipment, everything else = Operating. Livestock Purchase rows that carry an animal tag
//    also show as that animal's purchase cost.
//  • Farm Investment is linked to Farm Members by Investor Name; each member's investment and share % are calculated from it.
export const low = (s) =>
  String(s ?? "")
    .trim()
    .toLowerCase();
export const same = (a, b) => low(a) !== "" && low(a) === low(b);
const CATALIAS = {
  "buy goat": "Livestock Purchase",
  "buy goats": "Livestock Purchase",
  "buy cattle": "Livestock Purchase",
  "buy cow": "Livestock Purchase",
  "buy cows": "Livestock Purchase",
  "buy animal": "Livestock Purchase",
  "buy animals": "Livestock Purchase",
  "goat purchase": "Livestock Purchase",
  livestock: "Livestock Purchase",
  "livestock purchase": "Livestock Purchase",
  medine: "Medicine",
  vaccine: "Vaccination",
};
export const normCat = (c) => {
  const x = low(c);
  return x ? CATALIAS[x] || String(c).trim() : "Other";
};
export const etypeOf = (c) =>
  CAPITAL_CATS.includes(normCat(c)) ? "Capital" : "Operating";
const JUNK = new Set([...DEFAULTS.invType, "Monthly Membership Fee (750)"]);
// Dropdown lists: stored lists + categories the finance links rely on (+ drops investment types that were saved by mistake into the Supplier list)
export const mergeLists = (L) => {
  const lists = { ...DEFAULTS };
  (L || []).forEach((x) => (lists[x.k] = x.v));
  lists.expCat = [...new Set([...(lists.expCat || []), ...REQ_CATS])];
  lists.supplier = (lists.supplier || []).filter((x) => !JUNK.has(x));
  return lists;
};
export const buildCtx = (T) => {
  const dl = T.daily || [],
    pay = {},
    buy = {};
  dl.forEach((r) => {
    if (r.bill) pay[r.bill] = (pay[r.bill] || 0) + num(r.amount);
  });
  dl.filter(
    (r) => !r.bill && normCat(r.cat) === "Livestock Purchase" && low(r.tag),
  ).forEach((r) => {
    const k = low(r.tag);
    buy[k] = (buy[k] || 0) + num(r.amount);
  });
  const wt = {};
  (T.weights || []).forEach((r) => {
    const k = low(r.tag || r.animalId);
    if (k && r.date && r.weight !== "" && r.weight != null)
      (wt[k] ||= []).push(r);
  });
  Object.values(wt).forEach((a) =>
    a.sort((x, y) => String(x.date).localeCompare(String(y.date))),
  );
  return {
    T,
    D: {},
    wt,
    an: Object.fromEntries((T.animals || []).map((a) => [a.id, a])),
    vacc: by(T.vaccination, "animalId"),
    milk: by(T.milk, "animalId"),
    cons: by(T.feedCons, "feed"),
    pay,
    buy,
  };
};
const ageOf = (dob) => {
  const m = dob ? mdiff(dob, today()) : "";
  return { ageM: m, ageY: m === "" ? "" : Math.floor(m / 12) };
};
const animalExtra = (r, c) => {
  const id = r.id || r.tag,
    v = ((c.vacc || {})[id] || [])
      .concat(r.tag && r.tag !== id ? (c.vacc || {})[r.tag] || [] : [])
      .map(vstat),
    ml =
      ((c.milk || {})[id] || []).length || ((c.milk || {})[r.tag] || []).length;
  const bk = c.buy || {},
    by_ = bk[low(r.tag)] ?? bk[low(id)];
  return {
    ...ageOf(r.dob),
    vacc: v.includes("Overdue")
      ? "Overdue"
      : v.includes("Due Soon")
        ? "Due Soon"
        : "Up To Date",
    prod: ml ? "Producing" : "Not Producing",
    buy: by_ == null ? "" : by_,
  };
};
export const DERIVE = {
  animals: (r, c) => {
    const m = r.dob ? mdiff(r.dob, today()) : "";
    const v = (c.vacc[r.id] || []).map(vstat);
    return {
      ...r,
      ageM: m,
      ageY: m === "" ? "" : Math.floor(m / 12),
      vacc: v.includes("Overdue")
        ? "Overdue"
        : v.includes("Due Soon")
          ? "Due Soon"
          : "Up To Date",
      prod: (c.milk[r.id] || []).length ? "Producing" : "Not Producing",
    };
  },
  goats: (r, c) => {
    const e = r.mating ? addDays(r.mating, 150) : "";
    const g =
      r.wwt && r.bwt && r.actual && r.wean && diff(r.actual, r.wean) > 0
        ? ((num(r.wwt) - num(r.bwt)) / diff(r.actual, r.wean)).toFixed(3)
        : "";
    return {
      ...r,
      ...animalExtra(r, c),
      expected: e,
      pdays: r.mating ? diff(r.mating, r.actual || today()) : "",
      remain: e ? (r.actual ? "Delivered" : Math.max(diff(today(), e), 0)) : "",
      growth: g,
    };
  },
  cattle: (r, c) => {
    const id = r.id || r.tag,
      ms = ((c.milk || {})[id] || (c.milk || {})[r.tag] || []).map(
        (x) => num(x.am) + num(x.pm),
      );
    const ex = r.expCalve || (r.mating ? addDays(r.mating, 283) : ""),
      done = r.calved && (!r.mating || r.calved >= r.mating);
    return {
      ...r,
      ...animalExtra(r, c),
      expCalve: ex,
      pdays: r.mating ? diff(r.mating, done ? r.calved : today()) : "",
      remain: ex ? (done ? "Delivered" : Math.max(diff(today(), ex), 0)) : "",
      avgMilk: ms.length
        ? (ms.reduce((a, b) => a + b, 0) / ms.length).toFixed(2)
        : "",
    };
  },
  breeding: (r) => ({
    ...r,
    pdays: r.date ? diff(r.date, r.actual || today()) : "",
    remain: r.expected
      ? r.actual
        ? "Delivered"
        : Math.max(diff(today(), r.expected), 0)
      : "",
  }),
  vaccination: (r) => ({ ...r, status: vstat(r) }),
  weights: (r, c) => {
    const L = (c.wt || {})[low(r.tag || r.animalId)] || [],
      i = L.findIndex((x) => x.rid === r.rid),
      p = i > 0 ? L[i - 1] : null;
    if (!p || r.weight === "" || r.weight == null)
      return { ...r, gain: "", days: "", adg: "" };
    const d = diff(p.date, r.date),
      g = num(r.weight) - num(p.weight);
    return {
      ...r,
      gain: Math.round(g * 100) / 100,
      days: d,
      adg: d > 0 ? Math.round((g / d) * 1000) : "",
    };
  },
  tasks: (r) => {
    const t = today();
    return {
      ...r,
      flag:
        r.status === "Done" || r.status === "Cancelled"
          ? r.status
          : !r.due
            ? ""
            : r.due < t
              ? "Overdue"
              : r.due === t
                ? "Due Today"
                : r.due <= addDays(t, 3)
                  ? "Due Soon"
                  : "Upcoming",
    };
  },
  milk: (r) => {
    const t = num(r.am) + num(r.pm);
    return { ...r, total: t, rev: t * num(r.price) };
  },
  feedInv: (r, c) => {
    const used = sum(c.cons[r.name], (x) => x.qty);
    const st = num(r.open) + num(r.bought) - num(r.consumed) - used;
    return {
      ...r,
      stock: st,
      value: st * num(r.ucost),
      status:
        st <= 0
          ? "Reorder Now"
          : st <= num(r.reorder)
            ? "Low Stock"
            : "Stock OK",
    };
  },
  feedCons: (r) => ({ ...r, cost: num(r.qty) * num(r.ucost) }),
  sales: (r) => {
    const t = num(r.qty) * num(r.price);
    return {
      ...r,
      total: t,
      due: t - num(r.paid),
      status: pstat(t, num(r.paid)),
    };
  },
  purchases: (r, c) => billCalc(r, c),
  expenses: (r, c) => billCalc(r, c),
  suppliers: (r, c) => supCalc(r, c),
  investments: (r, c) => {
    const m = (c.T.members || []).find((x) =>
      [x.alias, x.name, x.id].filter(Boolean).some((k) => same(k, r.who)),
    );
    return { ...r, member: m ? m.name : r.who ? "Not linked to a member" : "" };
  },
  members: (r, c) => {
    const inv = c.D.investments || [],
      mine = inv.filter((i) =>
        [r.alias, r.name, r.id].filter(Boolean).some((k) => same(k, i.who)),
      ),
      tot = sum(inv, (x) => x.amount),
      v = mine.length ? sum(mine, (x) => x.amount) : num(r.invest);
    return {
      ...r,
      invest: v,
      share: tot ? Math.round((v / tot) * 10000) / 100 : num(r.share),
    };
  },
  daily: (r, c) => dailyCalc(r, billMap(c.D)),
};
// A bill's payments = what was paid when it was entered + every Daily Money Usage row that points at it
const billCalc = (r, c) => {
  const t = num(r.qty) * num(r.ucost),
    p = num(r.paid) + num((c.pay || {})[r.id]);
  return {
    ...r,
    total: t,
    ptotal: p,
    due: Math.max(t - p, 0),
    status: pstat(t, p),
    etype: etypeOf(r.cat),
    src: r.src || "Manual entry",
  };
};
const billMap = (D) => {
  const o = {};
  [
    ...(D.purchases || []),
    ...(D.expenses || []).filter((x) => !x._from),
  ].forEach((b) => {
    if (b.id) o[b.id] = b;
  });
  return o;
};
const dailyCalc = (r, bills) => {
  const b = r.bill ? bills[r.bill] : null;
  return {
    ...r,
    etype: b ? b.etype : etypeOf(r.cat),
    kind: b ? "Bill payment" : "Expense",
    link: b
      ? b.id + " · " + (b.supplier || b.item || b.desc || "")
      : r.bill
        ? r.bill + " (bill not found — counted as expense)"
        : "EXD-" + (r.id || ""),
  };
};
const supCalc = (r, c) => {
  const D = c.D,
    mine = (x) => same(x.supplier, r.name),
    bl = [
      ...(D.purchases || []),
      ...(D.expenses || []).filter((x) => !x._from),
    ].filter(mine),
    dr = (D.expenses || []).filter((x) => x._from && mine(x)),
    billed = sum(bl, (x) => x.total),
    direct = sum(dr, (x) => x.total),
    paidB = sum(bl, (x) => x.ptotal);
  return {
    ...r,
    tp: billed + direct,
    paid: paidB + direct,
    bal: billed - paidB,
  };
};
export function derive(T, c) {
  for (const m of MODS)
    if (!["suppliers", "daily"].includes(m.k))
      c.D[m.k] = (T[m.k] || []).map((r) =>
        DERIVE[m.k] ? DERIVE[m.k](r, c) : r,
      );
  const bills = billMap({ purchases: c.D.purchases, expenses: c.D.expenses }),
    stored = (T.daily || []).map((r) => dailyCalc(r, bills));
  // 1) every Daily row that is not a bill payment becomes an Expense row (read-only there; edit / delete it in Daily Money Usage)
  const direct = stored
    .filter((r) => !(r.bill && bills[r.bill]))
    .map((r) => ({
      id: "EXD-" + r.id,
      date: r.date,
      cat: normCat(r.cat),
      desc: r.desc || "",
      supplier: r.payee || "",
      tag: r.tag || "",
      qty: 1,
      ucost: num(r.amount),
      total: num(r.amount),
      paid: num(r.amount),
      ptotal: num(r.amount),
      due: 0,
      status: "Paid",
      etype: etypeOf(r.cat),
      src: "Daily Money Usage · " + r.id,
      method: r.method || "",
      rid: "EXD-" + r.rid,
      _from: "daily",
      _rid: r.rid,
    }));
  c.D.expenses = [...c.D.expenses, ...direct];
  // 2) money paid at the moment a bill is entered is cash out too — shown in Daily Money Usage (read-only; edit the bill)
  const vpay = [
    ["purchases", c.D.purchases],
    ["expenses", c.D.expenses.filter((x) => !x._from)],
  ].flatMap(([k, a]) =>
    a
      .filter((b) => num(b.paid) > 0)
      .map((b) => ({
        date: b.date,
        id: "PAY-" + b.id,
        cat: b.cat,
        desc: "Paid at entry — " + (b.item || b.desc || ""),
        payee: b.supplier || "",
        amount: num(b.paid),
        method: "",
        bill: b.id,
        tag: b.tag || "",
        notes: "",
        etype: b.etype,
        kind: "Bill payment (at entry)",
        link: b.id,
        rid: "PAY-" + b.id,
        _from: k,
        _rid: b.rid,
        _ro: 1,
      })),
  );
  c.D.daily = [...stored, ...vpay];
  c.D.suppliers = (T.suppliers || []).map((r) => supCalc(r, c));
  return c.D;
}
export function finance(D, from, to) {
  const inR = (d) => d && (!from || d >= from) && (!to || d <= to);
  const f = (a, k, v, p = () => 1) =>
    (a || [])
      .filter((r) => inR(r[k]) && p(r))
      .reduce((s, r) => s + num(r[v]), 0);
  const inv = f(D.investments, "date", "amount"),
    milk = f(D.milk, "date", "rev"),
    sales = f(D.sales, "date", "total"),
    salesPaid = f(D.sales, "date", "paid");
  // Expenses already contain every Daily Money Usage row that is not a bill payment, so nothing is counted twice
  const exp = f(D.expenses, "date", "total"),
    pur = f(D.purchases, "date", "total"),
    cap = (r) => r.etype === "Capital";
  const capital =
      f(D.expenses, "date", "total", cap) +
      f(D.purchases, "date", "total", cap),
    fromDaily = f(D.expenses, "date", "total", (r) => r._from);
  const revenue = milk + sales,
    expenses = exp + pur,
    daily = f(D.daily, "date", "amount");
  const cashIn = inv + milk + salesPaid,
    cashOut = daily;
  const bills = [
    ...(D.purchases || []),
    ...(D.expenses || []).filter((r) => !r._from),
  ];
  return {
    inv,
    milk,
    sales,
    revenue,
    expenses,
    capital,
    operating: expenses - capital,
    opProfit: revenue - (expenses - capital),
    fromDaily,
    fromBills: expenses - fromDaily,
    profit: revenue - expenses,
    margin: revenue ? (revenue - expenses) / revenue : 0,
    cashIn,
    cashOut,
    net: cashIn - cashOut,
    receivables: sum(D.sales, (r) => r.due),
    payables: sum(bills, (r) => r.due),
  };
}
export const monthly = (D, y) =>
  Array.from({ length: 12 }, (_, i) => {
    const m = String(i + 1).padStart(2, "0"),
      from = `${y}-${m}-01`,
      to = `${y}-${m}-31`,
      x = finance(D, from, to);
    const milk = (D.milk || [])
      .filter((r) => r.date >= from && r.date <= to)
      .reduce((s, r) => s + num(r.total), 0);
    return {
      m: [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ][i],
      Revenue: x.revenue,
      Expenses: x.expenses,
      Profit: x.profit,
      Milk: milk,
    };
  });
export function range(p, a, b) {
  const t = new Date(),
    y = t.getFullYear(),
    m = t.getMonth(),
    s = today();
  if (p === "Today") return [s, s];
  if (p === "This Week") {
    const d = new Date(t);
    d.setDate(t.getDate() - t.getDay());
    return [iso(d), s];
  }
  if (p === "This Month")
    return [
      iso(new Date(Date.UTC(y, m, 1))),
      iso(new Date(Date.UTC(y, m + 1, 0))),
    ];
  if (p === "Last Month")
    return [
      iso(new Date(Date.UTC(y, m - 1, 1))),
      iso(new Date(Date.UTC(y, m, 0))),
    ];
  if (p === "This Year") return [`${y}-01-01`, `${y}-12-31`];
  if (p === "Custom") return [a, b];
  return ["", ""];
}

// Every animal on the farm. Cattle Management and Goat Management are the places where animals are entered; every record
// there appears automatically in Animal Management (read-only). Older Animal Register rows are still listed (matched by tag).
// Rows that come from Goat / Cattle Management carry _from + _rid so the source record can be opened / deleted.
export function allAnimals(D) {
  const gp = {},
    gk = {},
    A = [];
  const key = (x) => [x.tag, x.id].filter(Boolean);
  for (const g of D.goats || [])
    for (const k of key(g)) {
      gp[k] = g;
      gk[k] = "goats";
    }
  for (const c of D.cattle || [])
    for (const k of key(c)) {
      gp[k] = c;
      gk[k] = "cattle";
    }
  const SRC = { goats: "Goat Management", cattle: "Cattle Management" },
    blank = (v) => v === "" || v == null;
  const merge = (a, x, k) => {
    const o = { ...a, _src: "Register + " + SRC[k] };
    if (!(a.photos || []).length && (x.photos || []).length) {
      o.photos = x.photos;
      o.pub = a.pub || x.pub;
    }
    for (const [f, v] of [
      ["breed", x.breed],
      ["gender", x.gender],
      ["weight", x.weight],
      ["color", x.color],
      ["breeding", x.breeding || x.status],
      ["health", x.health],
    ])
      if (blank(o[f]) && !blank(v)) o[f] = v;
    return o;
  };
  for (const a of D.animals || []) {
    const k = gp[a.tag] ? a.tag : gp[a.id] ? a.id : null;
    A.push(k ? merge(a, gp[k], gk[k]) : { ...a, _src: "Animal Register" });
  }
  const seen = new Set(A.flatMap((a) => [a.id, a.tag]).filter(Boolean));
  const from = (r, k, dt) => {
    const id = r.id || r.tag;
    if (!id || seen.has(id) || (r.tag && seen.has(r.tag))) return;
    seen.add(id);
    r.tag && seen.add(r.tag);
    const { doe, buck, ...rest } = r;
    A.push({
      ...rest,
      id,
      tag: r.tag || id,
      type: r.type || dt,
      breed: r.breed || "",
      gender: r.gender || "",
      breeding: r.breeding || r.status || "",
      health: r.health || "",
      weight: r.weight ?? "",
      notes: r.notes || r.note || "",
      photos: r.photos || [],
      _from: k,
      _rid: r.rid,
      _src: SRC[k],
    });
  };
  for (const g of D.goats || []) from(g, "goats", "Goat");
  for (const c of D.cattle || []) from(c, "cattle", "Cow");
  return A;
}

// Save-time validation for the finance forms. Returns [fieldKey,message] or null.
export function checkRec(m, d, T, rec) {
  const pays = (id, skip) =>
    (T.daily || [])
      .filter((x) => id && x.bill === id && x.rid !== skip)
      .reduce((s, x) => s + num(x.amount), 0);
  if (m.k === "daily") {
    const A = num(d.amount);
    if (!(A > 0)) return ["amount", "Amount must be greater than 0"];
    if (d.bill) {
      const b = [...(T.purchases || []), ...(T.expenses || [])].find(
        (x) => x.id === d.bill,
      );
      if (!b) return ["bill", "This bill does not exist"];
      const due =
        num(b.qty) * num(b.ucost) - num(b.paid) - pays(b.id, rec?.rid);
      if (A > due + 0.005)
        return [
          "amount",
          `More than the amount still due on ${b.id} (${Math.max(Math.round(due * 100) / 100, 0)})`,
        ];
    }
  }
  if (m.k === "purchases" || m.k === "expenses") {
    const tot = num(d.qty) * num(d.ucost),
      p = num(d.paid) + pays(d.id || rec?.id);
    if (p > tot + 0.005)
      return ["paid", `Payments (${p}) are more than the total cost (${tot})`];
  }
  if (m.k === "sales" && num(d.paid) > num(d.qty) * num(d.price) + 0.005)
    return ["paid", "Paid is more than the total sale"];
  if (m.k === "investments" && !(num(d.amount) > 0))
    return ["amount", "Amount must be greater than 0"];
  return null;
}

// Finance audit: everything that would make the books untraceable or out of step, with the record it concerns.
export function audit(D, T, lists) {
  const out = [],
    add = (sev, area, msg) => out.push({ sev, area, msg }),
    t = today();
  const cats = new Set((lists.expCat || []).map(low)),
    meths = new Set((lists.payMethod || []).map(low)),
    bills = billMap(D);
  const tags = new Set(
      allAnimals(D)
        .flatMap((a) => [a.tag, a.id])
        .filter(Boolean)
        .map(low),
    ),
    seen = {};
  for (const r of T.daily || []) {
    const id = r.id || r.rid,
      A = "Daily Money Usage";
    if (!low(r.cat))
      add(
        "r",
        A,
        `${id}: no category — it is listed as “Other” in Expenses. Pick the right category.`,
      );
    else if (!cats.has(low(r.cat)))
      add(
        "y",
        A,
        `${id}: category “${r.cat}” is not in the Expense Category list — counted as “${normCat(r.cat)}”.`,
      );
    if (!low(r.method)) add("y", A, `${id}: payment method is missing.`);
    else if (!meths.has(low(r.method)))
      add("y", A, `${id}: payment method “${r.method}” is not in the list.`);
    if (!(num(r.amount) > 0)) add("r", A, `${id}: amount is zero or missing.`);
    if (r.date > t) add("y", A, `${id}: dated in the future (${r.date}).`);
    if (!r.date) add("r", A, `${id}: date is missing.`);
    if (r.bill && !bills[r.bill])
      add(
        "y",
        A,
        `${id}: points to bill “${r.bill}” which no longer exists — it is counted as a normal expense.`,
      );
    if (normCat(r.cat) === "Livestock Purchase" && !r.bill) {
      if (!low(r.tag) || !tags.has(low(r.tag)))
        add(
          "y",
          A,
          `${id}: Livestock Purchase without a matching animal tag (“${r.tag || "blank"}”) — the cost cannot be tied to an animal.`,
        );
    }
    const k = [
      r.date,
      num(r.amount),
      low(r.payee),
      low(r.desc),
      low(r.tag),
      low(r.cat),
    ].join("|");
    (seen[k] = seen[k] || []).push(id);
  }
  Object.values(seen)
    .filter((a) => a.length > 1)
    .forEach((a) =>
      add(
        "y",
        "Daily Money Usage",
        `Possible duplicate entries: ${a.join(", ")} (same date, amount, payee, description and tag).`,
      ),
    );
  for (const b of [
    ...(D.purchases || []),
    ...(D.expenses || []).filter((x) => !x._from),
  ]) {
    const A = b.item !== undefined ? "Purchases" : "Expenses";
    if (b.ptotal > b.total + 0.005)
      add(
        "r",
        A,
        `${b.id}: paid ${b.ptotal} is more than the total ${b.total}.`,
      );
    if (b.due > 0 && b.date && diff(b.date, t) > 30)
      add(
        "y",
        A,
        `${b.id}: ${b.due} still unpaid after ${diff(b.date, t)} days${b.supplier ? ` (${b.supplier})` : ""}.`,
      );
    if (!low(b.supplier))
      add(
        "b",
        A,
        `${b.id}: no supplier selected, so it cannot appear in a supplier balance.`,
      );
  }
  for (const s of D.sales || []) {
    if (!low(s.customer))
      add("y", "Sales", `${s.id || s.rid}: no customer selected.`);
    if (num(s.paid) > s.total + 0.005)
      add("r", "Sales", `${s.id || s.rid}: paid is more than the sale total.`);
  }
  for (const i of D.investments || [])
    if (i.member === "Not linked to a member")
      add(
        "y",
        "Farm Investment",
        `${i.id}: investor “${i.who}” does not match any Farm Member — enter the same name in Farm Members → “Investor Name”.`,
      );
  if ((D.members || []).length) {
    const tot = sum(D.members, (m) => m.share);
    if (Math.abs(tot - 100) > 0.1)
      add(
        "y",
        "Farm Members",
        `Member shares add up to ${Math.round(tot * 100) / 100}%, not 100%.`,
      );
  }
  for (const a of allAnimals(D)) {
    const bk = a.buy === "" || a.buy == null ? null : num(a.buy);
    if (bk != null && num(a.cost) > 0 && Math.abs(num(a.cost) - bk) > 0.5)
      add(
        "y",
        "Animals",
        `${a.tag || a.id}: Purchase Cost ${num(a.cost)} differs from the Daily Money Usage cost ${bk}.`,
      );
  }
  const names = (D.suppliers || []).map((x) => x.name),
    un = [
      ...new Set(
        D.expenses
          .filter(
            (x) =>
              x._from &&
              low(x.supplier) &&
              !names.some((n) => same(n, x.supplier)),
          )
          .map((x) => x.supplier.trim()),
      ),
    ];
  if (un.length)
    add(
      "b",
      "Suppliers",
      `Payees in Daily Money Usage that are not in Suppliers: ${un.slice(0, 12).join(", ")}${un.length > 12 ? "…" : ""}. Add the ones you buy from regularly so their totals are tracked.`,
    );
  const cash = sum(D.daily, (r) => r.amount),
    exp =
      sum(
        D.expenses.filter((x) => x._from),
        (r) => r.total,
      ) +
      sum(
        [...(D.purchases || []), ...D.expenses.filter((x) => !x._from)],
        (r) => r.ptotal,
      );
  if (Math.abs(cash - exp) > 0.5)
    add(
      "r",
      "Reconciliation",
      `Cash book (${Math.round(cash)}) and expense payments (${Math.round(exp)}) differ by ${Math.round(cash - exp)}.`,
    );
  else
    add(
      "g",
      "Reconciliation",
      `Cash book reconciles: total money used ${Math.round(cash).toLocaleString()} = direct expenses + payments on bills.`,
    );
  const rank = { r: 0, y: 1, b: 2, g: 3 };
  return out.sort((a, b) => rank[a.sev] - rank[b.sev]);
}

//  Hasan
