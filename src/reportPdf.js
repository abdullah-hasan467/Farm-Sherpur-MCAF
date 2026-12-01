// PDF reports (jsPDF + autoTable).
//  • animalPdf(H, S)                → one animal's complete history (profile, status, matings, miscarriages, treatments, costs…)
//  • farmReport(ctx, opts)          → any combination of portions (or the whole project) for a date range / animal type
// Built-in PDF fonts cannot draw Bangla letters, so Bangla text is shown as "[Bangla text]" in the PDF; it is always kept in the database,
// Excel export and JSON backup.
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { num, today, low, finance, allAnimals } from "./calc";
import { buildHistory } from "./historyCore";

const GREEN = [31, 107, 67],
  GOLD = [201, 162, 39],
  DARK = [29, 42, 34],
  GREY = [107, 122, 112],
  LIGHT = [238, 243, 239],
  LINE = [217, 224, 219];
const OKC = [23, 104, 58],
  BADC = [160, 35, 27],
  WARNC = [150, 98, 0];
const GOOD = [
    "Paid",
    "Up To Date",
    "Healthy",
    "Stock OK",
    "Producing",
    "Recovered",
    "Kidding / Calving",
    "Delivered",
    "Done",
    "Login",
  ],
  BAD = [
    "Overdue",
    "Due",
    "Reorder Now",
    "Deceased",
    "Died",
    "Critical",
    "Miscarriage",
    "Urgent",
    "Failed login",
  ],
  WARN = [
    "Due Soon",
    "Low Stock",
    "Partial",
    "Under Treatment",
    "Pending",
    "Due Today",
    "In Progress",
    "Pregnant",
    "Under Observation",
    "No outcome recorded",
  ];

// text that the built-in PDF fonts can print
export const pt = (s) =>
  String(s ?? "")
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/\u2192/g, "->")
    .replace(/\u2026/g, "...")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u09F3/g, "Tk ")
    .replace(/[\u0980-\u09FF][\u0980-\u09FF\s]*/g, (m) =>
      m.endsWith(" ") ? "[Bangla text] " : "[Bangla text]",
    )
    .replace(/[^\x20-\x7E\u00A0-\u00FF\n]+/g, "?")
    .replace(/[ \t]+/g, " ")
    .trim();
const fd = (d) =>
  d
    ? new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";
const stamp = () =>
  new Date().toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const money = (S, v) =>
  v === "" || v == null
    ? ""
    : (pt(S.currency) || "Tk") +
      " " +
      num(v).toLocaleString("en-US", { maximumFractionDigits: 2 });
const n2 = (v) =>
  v === "" || v == null ? "" : String(Math.round(num(v) * 100) / 100);
const SRC = {
  log: "History log",
  profile: "Animal record",
  breeding: "Breeding record",
  health: "Health record",
  vaccination: "Vaccination record",
  sales: "Sales record",
  weights: "Weight record",
};

// ───────────────────────── layout helpers ─────────────────────────
const newDoc = (land) =>
  new jsPDF({
    orientation: land ? "landscape" : "portrait",
    unit: "mm",
    format: "a4",
  });
const PW = (doc) => doc.internal.pageSize.getWidth(),
  PH = (doc) => doc.internal.pageSize.getHeight();
const need = (doc, y, h) => {
  if (y + h > PH(doc) - 16) {
    doc.addPage();
    return 20;
  }
  return y;
};
function banner(doc, S, title, sub) {
  const W = PW(doc);
  doc.setFillColor(...GREEN);
  doc.rect(0, 0, W, 24, "F");
  doc.setFillColor(...GOLD);
  doc.rect(0, 24, W, 1.4, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(pt(S.name || "Farm"), 14, 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.text(pt(title), 14, 16.5);
  doc.setFontSize(8.5);
  if (sub) doc.text(pt(sub), 14, 21.5);
  doc.text("Generated: " + stamp(), W - 14, 10, { align: "right" });
  if (S.location) doc.text(pt(S.location), W - 14, 16.5, { align: "right" });
  doc.setTextColor(...DARK);
  return 33;
}
function h2(doc, text, y) {
  y = need(doc, y, 40);
  const W = PW(doc);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...GREEN);
  doc.text(pt(text), 14, y);
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.4);
  doc.line(14, y + 1.6, W - 14, y + 1.6);
  doc.setTextColor(...DARK);
  return y + 5;
}
const statusCell = (cols) => (d) => {
  if (d.section !== "body" || !cols.includes(d.column.index)) return;
  const v = String(d.cell.raw ?? "").replace(/ [-(].*$/, "");
  const c = GOOD.includes(v) ? OKC : BAD.includes(v) ? BADC : WARN.includes(v) ? WARNC : null;
  if (c) {
    d.cell.styles.textColor = c;
    d.cell.styles.fontStyle = "bold";
  }
};
function table(doc, y, head, body, o = {}) {
  y = need(doc, y, 22);
  autoTable(doc, {
    startY: y,
    head: [head.map(pt)],
    body: body.length
      ? body.map((r) => r.map(pt))
      : [
          [
            {
              content: "No records.",
              colSpan: head.length,
              styles: { halign: "center", textColor: GREY, fontStyle: "italic" },
            },
          ],
        ],
    foot: o.foot ? [o.foot.map(pt)] : undefined,
    showFoot: "lastPage",
    margin: { left: 14, right: 14, top: 18, bottom: 16 },
    theme: "grid",
    styles: {
      fontSize: o.fs || 8,
      cellPadding: 1.7,
      lineColor: LINE,
      lineWidth: 0.1,
      textColor: DARK,
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: { fillColor: GREEN, textColor: 255, fontStyle: "bold" },
    footStyles: { fillColor: LIGHT, textColor: DARK, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [247, 249, 247] },
    columnStyles: o.cols || {},
    didParseCell: statusCell(o.status || []),
  });
  return doc.lastAutoTable.finalY + 6;
}
function kv(doc, y, pairs, o = {}) {
  y = need(doc, y, 18);
  const rows = [];
  for (let i = 0; i < pairs.length; i += 2) {
    const a = pairs[i],
      b = pairs[i + 1] || ["", ""];
    rows.push([a[0], a[1] ?? "", b[0], b[1] ?? ""].map(pt));
  }
  const lab = {
    fontStyle: "bold",
    fillColor: LIGHT,
    textColor: GREY,
    cellWidth: o.lw || 33,
  };
  autoTable(doc, {
    startY: y,
    body: rows,
    margin: { left: 14, right: o.right || 14, top: 18, bottom: 16 },
    theme: "grid",
    styles: {
      fontSize: 8.5,
      cellPadding: 1.9,
      lineColor: LINE,
      lineWidth: 0.1,
      textColor: DARK,
    },
    columnStyles: { 0: lab, 2: lab },
    didParseCell: statusCell([1, 3]),
  });
  return doc.lastAutoTable.finalY + 6;
}
function finish(doc, S, title) {
  const n = doc.internal.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    const W = PW(doc),
      H = PH(doc);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.2);
    doc.line(14, H - 11, W - 14, H - 11);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...GREY);
    doc.text(pt(`${S.name || "Farm"}  |  ${title}`), 14, H - 6.5);
    doc.text(`Page ${i} of ${n}`, W - 14, H - 6.5, { align: "right" });
    if (i > 1) {
      doc.text(pt(`${S.name || "Farm"}  |  ${title}`), 14, 10);
      doc.setDrawColor(...GOLD);
      doc.line(14, 12, W - 14, 12);
    }
  }
}
export const savePdf = (doc, name) => doc.save(name);
export const previewPdf = (doc) => {
  const u = doc.output("bloburl");
  if (!window.open(u, "_blank")) doc.save("preview.pdf");
};
const safe = (s) => String(s || "x").replace(/[^A-Za-z0-9_-]+/g, "-");

// ───────────────────────── one animal ─────────────────────────
function animalBlock(doc, S, H, y0) {
  const a = H.a,
    g = H.g,
    c = H.c,
    st = H.stats,
    W = PW(doc),
    pick = (f) => a[f] || g?.[f] || c?.[f] || "";
  let y = y0;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...DARK);
  doc.text(
    pt(
      `${a.tag || a.id}  -  ${[a.type, a.breed, a.gender].filter(Boolean).join(", ")}`,
    ),
    14,
    y,
  );
  y += 4;
  let right = 14,
    photoEnd = y;
  const photo = (a.photos?.length ? a.photos : g?.photos || c?.photos || [])[0];
  if (photo) {
    try {
      doc.addImage(
        photo,
        /^data:image\/png/.test(photo) ? "PNG" : "JPEG",
        W - 14 - 34,
        y,
        34,
        34,
      );
      doc.setDrawColor(...LINE);
      doc.rect(W - 14 - 34, y, 34, 34);
      right = 14 + 34 + 4;
      photoEnd = y + 38;
    } catch {}
  }
  const age =
    a.ageM === "" || a.ageM == null
      ? ""
      : (a.ageY ? a.ageY + " yr " : "") + (num(a.ageM) % 12) + " mo";
  y = kv(
    doc,
    y,
    [
      ["Animal ID", a.id],
      ["Tag number", a.tag],
      ["Type", a.type],
      ["Breed", a.breed],
      ["Gender", a.gender],
      ["Colour", pick("color")],
      ["Date of birth", fd(pick("dob"))],
      ["Age", age],
      ["Weight", pick("weight") ? pick("weight") + " kg" : ""],
      ["Shed / Pen", [pick("shed"), pick("pen")].filter(Boolean).join(" / ")],
      ["Purchase date", fd(pick("pdate"))],
      ["Purchase cost", money(S, st.purchaseCost)],
      ["Current value", money(S, pick("value"))],
      ["Dam / Sire", [pick("dam"), pick("sire")].filter(Boolean).join(" / ")],
    ],
    { right },
  );
  y = Math.max(y, photoEnd);
  y = h2(doc, "Current status", y);
  const stat = [
    ["Health status", a.health],
    ["Breeding status", a.breeding || g?.status],
    ["Vaccination status", a.vacc],
    ["Production status", a.prod],
    ["Last mating", fd(st.lastMating)],
    [
      "Expected kidding",
      st.pregnant
        ? fd(st.expected) +
          (st.daysRemaining !== "" ? ` (${st.daysRemaining} days left)` : "")
        : "",
    ],
  ];
  if (st.pregnant) stat.push(["Days pregnant", String(st.daysPregnant)], ["", ""]);
  y = kv(doc, y, stat);
  y = h2(doc, "Summary", y);
  const sum = [
    ["Times mated", String(st.times)],
    ["First / last mating", [fd(st.firstMating), fd(st.lastMating)].filter(Boolean).join("  /  ")],
    ["Kidding / calving", String(st.kiddings)],
    ["Young born (total)", String(st.kids || 0)],
    ["Miscarriages", String(st.miscarriages)],
    [
      "Miscarriage dates",
      st.miscDates
        .map((d) => (d === "date not recorded" ? d : fd(d)))
        .join(", "),
    ],
    ["Treatments", String(st.treatments)],
    ["Vaccinations", String(st.vaccinations)],
    ["Total cost so far", money(S, st.totalCost)],
  ];
  if (st.sired) sum.push(["Times used as sire", String(st.sired)]);
  if (st.milkDays)
    sum.push(["Milk records", `${st.milkDays} days / ${n2(st.milkLitres)} L`]);
  y = kv(doc, y, sum);
  y = h2(doc, "Breeding & mating history", y);
  y = table(
    doc,
    y,
    ["#", "Mating date", "Male / partner", "Outcome", "Outcome date", "Details"],
    H.matings.map((m) => [
      m.n,
      fd(m.date),
      m.partner,
      m.outcome,
      fd(m.outcomeDate),
      m.detail,
    ]),
    { status: [3], cols: { 0: { cellWidth: 9 } } },
  );
  if (H.misc.length) {
    y = h2(doc, "Miscarriage records", y);
    y = table(
      doc,
      y,
      ["#", "Date", "Details", "Source"],
      H.misc.map((e, i) => [
        i + 1,
        e.date ? fd(e.date) : "Date not recorded",
        e.details,
        SRC[e.src] || e.src,
      ]),
      { cols: { 0: { cellWidth: 9 } } },
    );
  }
  if (H.births.length) {
    y = h2(doc, "Kidding / calving records", y);
    y = table(
      doc,
      y,
      ["#", "Date", "Young born", "Details"],
      H.births.map((e, i) => [
        i + 1,
        e.date ? fd(e.date) : "Date not recorded",
        e.count,
        e.details,
      ]),
      { cols: { 0: { cellWidth: 9 } } },
    );
  }
  y = h2(doc, "Complete history (oldest to newest)", y);
  y = table(
    doc,
    y,
    ["Date", "Event", "Details", "Partner", "Cost", "Source"],
    H.timeline.map((e) => [
      e.date ? fd(e.date) : "Not recorded",
      e.type,
      e.details || "",
      e.partner || "",
      e.cost !== "" && e.cost != null ? money(S, e.cost) : "",
      SRC[e.src] || e.src,
    ]),
    { cols: { 0: { cellWidth: 24 } }, status: [1] },
  );
  y = h2(doc, "Treatment & health records", y);
  y = table(
    doc,
    y,
    ["Date", "Problem / diagnosis", "Treatment & medicine", "Dose", "Vet", "Cost", "Status", "Follow-up"],
    H.health.map((r) => [
      fd(r.date),
      [r.problem, r.diag].filter((x) => x && x !== "N/A").join(" / "),
      [r.treat, r.medicine].filter(Boolean).join(" - "),
      r.dose,
      r.vet,
      money(S, r.cost),
      r.status,
      fd(r.follow),
    ]),
    { fs: 7.5, status: [6] },
  );
  y = h2(doc, "Vaccination records", y);
  y = table(
    doc,
    y,
    ["Date", "Vaccine", "Dose", "Provider", "Cost", "Next due", "Status"],
    H.vaccination.map((r) => [
      fd(r.date),
      r.vaccine,
      r.dose,
      r.provider,
      money(S, r.cost),
      fd(r.next),
      r.status,
    ]),
    { status: [6] },
  );
  y = h2(doc, "Weight & growth", y);
  y = table(
    doc,
    y,
    ["Date", "Weight (kg)", "Gain (kg)", "Days since last", "Daily gain (g/day)", "Notes"],
    (H.weights || []).map((r) => [fd(r.date), n2(r.weight), n2(r.gain), r.days, r.adg, r.notes || ""]),
  );
  y = h2(doc, "Cost summary", y);
  const sold = H.sales.reduce((s, r) => s + num(r.total), 0);
  const costRows = [
    ["Purchase cost", money(S, st.purchaseCost)],
    ["Treatment cost", money(S, st.treatCost)],
    ["Vaccination cost", money(S, st.vaccCost)],
  ];
  if (sold) costRows.push(["Sale amount", money(S, sold)]);
  y = table(doc, y, ["Item", "Amount"], costRows, {
    foot: ["Total cost", money(S, st.totalCost)],
    cols: { 1: { halign: "right" } },
  });
  const notes = [a.notes || g?.note || c?.notes, pick("sup")].filter(Boolean);
  if (notes.length) {
    y = h2(doc, "Notes & supervision", y);
    y = kv(doc, y, [
      ["Notes", a.notes || g?.note || c?.notes || ""],
      ["Supervision", pick("sup")],
    ]);
  }
  return y;
}
export function animalPdf(H, S) {
  const doc = newDoc(false),
    a = H.a,
    y = banner(
      doc,
      S,
      "Animal History Report",
      `${a.tag || a.id}  |  ${[a.type, a.breed, a.gender].filter(Boolean).join(", ")}`,
    );
  animalBlock(doc, S, H, y);
  finish(doc, S, "Animal History Report - " + (a.tag || a.id));
  return { doc, name: `Animal-History-${safe(a.tag || a.id)}-${today()}.pdf` };
}

// ───────────────────────── whole farm / portions ─────────────────────────
export const PORTIONS = [
  ["summary", "Farm summary (animals, status, breeding & finance totals)"],
  ["animals", "All animals - list & current status"],
  ["breeding", "Breeding & mating history (times mated, dates, outcomes)"],
  ["miscarriage", "Miscarriage records (dates)"],
  ["kidding", "Kidding / calving records"],
  ["buying", "Animal purchase dates & costs"],
  ["health", "Health & treatment records"],
  ["vaccination", "Vaccination records"],
  ["weights", "Weight & growth records"],
  ["milk", "Milk production"],
  ["feed", "Feed inventory & consumption"],
  ["sales", "Sales & customers"],
  ["purchases", "Purchases"],
  ["expenses", "Expenses"],
  ["daily", "Daily money usage"],
  ["investment", "Farm investment & members"],
  ["suppliers", "Suppliers"],
  ["tasks", "Tasks & to-do list"],
  ["log", "Animal History Log (every saved event)"],
  ["animalwise", "Animal-wise full history (one section per animal)"],
];
const tot = (rows, f) => rows.reduce((s, r) => s + num(f(r)), 0);

export function farmReport(ctx, opts) {
  const { D, S } = ctx,
    { portions, from = "", to = "", type = "" } = opts,
    doc = newDoc(true),
    A = allAnimals(D).filter((a) => !type || a.type === type),
    keys = new Set(A.flatMap((a) => [a.tag, a.id]).filter(Boolean).map(low)),
    mine = (...v) => !type || v.some((x) => x && keys.has(low(x))),
    inR = (d) => (d ? (!from || d >= from) && (!to || d <= to) : !(from || to)),
    HS = A.map((a) => buildHistory(a, D)),
    $ = (v) => money(S, v);
  const per = [
    from || to ? `${from ? fd(from) : "start"} to ${to ? fd(to) : "today"}` : "All dates",
    type ? "Animal type: " + type : "All animal types",
  ].join("   |   ");
  const one = portions.length === 1 ? PORTIONS.find((p) => p[0] === portions[0])[1] : "";
  let y = banner(doc, S, one ? one.split(" (")[0] : "Farm Report", per);
  let first = true;
  const sec = (title, rows) => (y = h2(doc, title + (rows != null ? `  (${rows})` : ""), y));
  const P = {
    summary() {
      sec("Farm summary");
      const by = {};
      A.forEach((a) => {
        const o = (by[a.type || "Unspecified"] ||= { n: 0, m: 0, f: 0, p: 0, t: 0 });
        o.n++;
        if (a.gender === "Male") o.m++;
        if (a.gender === "Female") o.f++;
        if (a.breeding === "Pregnant") o.p++;
        if (["Under Treatment", "Critical"].includes(a.health)) o.t++;
      });
      y = table(
        doc,
        y,
        ["Animal type", "Total", "Male", "Female", "Pregnant", "Under treatment / critical"],
        Object.entries(by).map(([k, o]) => [k, o.n, o.m, o.f, o.p, o.t]),
        { foot: ["Total", A.length, "", "", "", ""] },
      );
      const cnt = (f) => {
        const o = {};
        A.forEach((a) => (o[a[f] || "Not set"] = (o[a[f] || "Not set"] || 0) + 1));
        return Object.entries(o).map(([k, v]) => [k, v]);
      };
      y = table(doc, y, ["Health status", "Animals"], cnt("health"), { status: [0], cols: { 1: { halign: "right" } } });
      y = table(doc, y, ["Breeding status", "Animals"], cnt("breeding"), { status: [0], cols: { 1: { halign: "right" } } });
      const sx = (k) => HS.reduce((s, h) => s + h.stats[k], 0);
      y = table(
        doc,
        y,
        ["Breeding totals (recorded history)", "Count"],
        [
          ["Matings recorded", sx("times")],
          ["Kidding / calving events", sx("kiddings")],
          ["Young born", sx("kids")],
          ["Miscarriages", sx("miscarriages")],
          ["Animals currently pregnant", HS.filter((h) => h.stats.pregnant).length],
        ],
        { cols: { 1: { halign: "right" } } },
      );
      const f = finance(D, from, to);
      y = table(
        doc,
        y,
        ["Finance (selected period)", "Amount"],
        [
          ["Revenue (sales + milk)", $(f.revenue)],
          ["Total expenses", $(f.expenses)],
          ["Net profit", $(f.profit)],
          ["Investment received", $(f.inv)],
          ["Money used (cash book)", $(f.cashOut)],
          ["Receivables (customers owe)", $(f.receivables)],
          ["Payables (farm owes)", $(f.payables)],
        ],
        { cols: { 1: { halign: "right" } } },
      );
    },
    animals() {
      sec("All animals - list & current status", A.length);
      y = table(
        doc,
        y,
        ["Tag", "Animal ID", "Type", "Breed", "Gender", "Age", "Weight kg", "Purchased", "Purchase cost", "Health", "Breeding", "Vaccination", "Shed / Pen"],
        A.map((a, i) => [
          a.tag || "",
          a.id || "",
          a.type,
          a.breed,
          a.gender,
          a.ageM === "" || a.ageM == null ? "" : (a.ageY ? a.ageY + "y " : "") + (num(a.ageM) % 12) + "m",
          a.weight,
          fd(a.pdate),
          $(HS[i].stats.purchaseCost),
          a.health,
          a.breeding,
          a.vacc,
          [a.shed, a.pen].filter(Boolean).join(" / "),
        ]),
        { fs: 7, status: [9, 10, 11] },
      );
    },
    breeding() {
      sec("Breeding summary - every animal", HS.filter((h) => h.stats.times).length);
      y = table(
        doc,
        y,
        ["Tag", "Type", "Times mated", "First mating", "Last mating", "Kidding / calving", "Young born", "Miscarriages", "Current breeding status"],
        HS.filter((h) => h.stats.times || h.stats.miscarriages || h.stats.kiddings).map((h) => [
          h.a.tag || h.a.id,
          h.a.type,
          h.stats.times,
          fd(h.stats.firstMating),
          fd(h.stats.lastMating),
          h.stats.kiddings,
          h.stats.kids || 0,
          h.stats.miscarriages,
          h.a.breeding || h.g?.status || "",
        ]),
        { status: [8] },
      );
      const rows = HS.flatMap((h) =>
        h.matings
          .filter((m) => inR(m.date))
          .map((m) => [h.a.tag || h.a.id, h.a.type, m.n, fd(m.date), m.partner, m.outcome, fd(m.outcomeDate), m.detail]),
      );
      sec("Every mating", rows.length);
      y = table(doc, y, ["Tag", "Type", "Mating #", "Mating date", "Male / partner", "Outcome", "Outcome date", "Details"], rows, { status: [5] });
    },
    miscarriage() {
      const rows = HS.flatMap((h) =>
        h.misc
          .filter((e) => inR(e.date))
          .map((e) => [h.a.tag || h.a.id, h.a.type, e.date ? fd(e.date) : "Date not recorded", e.details, SRC[e.src] || e.src]),
      );
      sec("Miscarriage records", rows.length);
      y = table(doc, y, ["Tag", "Type", "Date", "Details", "Source"], rows);
    },
    kidding() {
      const rows = HS.flatMap((h) =>
        h.births
          .filter((e) => inR(e.date))
          .map((e) => [h.a.tag || h.a.id, h.a.type, e.date ? fd(e.date) : "Date not recorded", e.count, e.details, SRC[e.src] || e.src]),
      );
      sec("Kidding / calving records", rows.length);
      y = table(doc, y, ["Tag", "Type", "Date", "Young born", "Details", "Source"], rows, {
        foot: ["Total", "", "", String(tot(rows, (r) => r[3])), "", ""],
      });
    },
    buying() {
      const rows = A.map((a, i) => [a, HS[i].stats.purchaseCost])
        .filter(([a]) => inR(a.pdate))
        .sort((x, z) => String(x[0].pdate).localeCompare(String(z[0].pdate)));
      sec("Animal purchase dates & costs", rows.length);
      y = table(
        doc,
        y,
        ["Purchase date", "Tag", "Type", "Breed", "Gender", "Purchase cost"],
        rows.map(([a, c]) => [fd(a.pdate), a.tag || a.id, a.type, a.breed, a.gender, $(c)]),
        { foot: ["Total", "", "", "", "", $(tot(rows, (r) => r[1]))], cols: { 5: { halign: "right" } } },
      );
    },
    health() {
      const rows = (D.health || []).filter((r) => inR(r.date) && mine(r.tag, r.animalId));
      sec("Health & treatment records", rows.length);
      y = table(
        doc,
        y,
        ["Date", "Tag", "Problem", "Diagnosis", "Treatment", "Medicine", "Dose", "Vet", "Cost", "Status", "Follow-up"],
        rows.map((r) => [fd(r.date), r.tag, r.problem, r.diag, r.treat, r.medicine, r.dose, r.vet, $(r.cost), r.status, fd(r.follow)]),
        { fs: 7.5, status: [9], foot: ["Total", "", "", "", "", "", "", "", $(tot(rows, (r) => r.cost)), "", ""] },
      );
    },
    vaccination() {
      const rows = (D.vaccination || []).filter((r) => inR(r.date) && mine(r.tag, r.animalId));
      sec("Vaccination records", rows.length);
      y = table(
        doc,
        y,
        ["Date", "Tag", "Vaccine", "Dose", "Provider", "Cost", "Next due", "Status"],
        rows.map((r) => [fd(r.date), r.tag, r.vaccine, r.dose, r.provider, $(r.cost), fd(r.next), r.status]),
        { status: [7], foot: ["Total", "", "", "", "", $(tot(rows, (r) => r.cost)), "", ""] },
      );
    },
    weights() {
      const rows = (D.weights || [])
        .filter((r) => inR(r.date) && mine(r.tag, r.animalId))
        .sort((x, z) => String(x.date).localeCompare(String(z.date)));
      sec("Weight & growth records", rows.length);
      y = table(
        doc,
        y,
        ["Date", "Tag", "Weight kg", "Gain kg", "Days since last", "Daily gain g/day", "Notes"],
        rows.map((r) => [fd(r.date), r.tag, n2(r.weight), n2(r.gain), r.days, r.adg, r.notes || ""]),
      );
    },
    tasks() {
      const rows = (D.tasks || []).filter((r) => inR(r.due));
      sec("Tasks & to-do list", rows.length);
      y = table(
        doc,
        y,
        ["Due", "Task", "Category", "Priority", "Status", "Assigned to", "Animal / tag", "Due status"],
        rows.map((r) => [fd(r.due), r.title, r.cat, r.priority, r.status, r.assignee, r.tag, r.flag]),
        { status: [4, 7] },
      );
    },
    milk() {
      const rows = (D.milk || []).filter((r) => inR(r.date) && mine(r.tag, r.animalId));
      sec("Milk production", rows.length);
      y = table(
        doc,
        y,
        ["Date", "Tag", "Shed", "Morning L", "Evening L", "Total L", "Price / L", "Revenue"],
        rows.map((r) => [fd(r.date), r.tag, r.shed, n2(r.am), n2(r.pm), n2(r.total), $(r.price), $(r.rev)]),
        { foot: ["Total", "", "", n2(tot(rows, (r) => r.am)), n2(tot(rows, (r) => r.pm)), n2(tot(rows, (r) => r.total)), "", $(tot(rows, (r) => r.rev))] },
      );
    },
    feed() {
      sec("Feed inventory", (D.feedInv || []).length);
      y = table(
        doc,
        y,
        ["Feed", "Type", "Unit", "Current stock", "Reorder level", "Supplier", "Unit cost", "Stock value", "Status"],
        (D.feedInv || []).map((r) => [r.name, r.type, r.unit, n2(r.stock), n2(r.reorder), r.supplier, $(r.ucost), $(r.value), r.status]),
        { status: [8] },
      );
      const rows = (D.feedCons || []).filter((r) => inR(r.date));
      sec("Feed consumption", rows.length);
      y = table(
        doc,
        y,
        ["Date", "Group", "Shed", "Feed", "Quantity", "Unit", "Unit cost", "Cost"],
        rows.map((r) => [fd(r.date), r.group, r.shed, r.feed, n2(r.qty), r.unit, $(r.ucost), $(r.cost)]),
        { foot: ["Total", "", "", "", "", "", "", $(tot(rows, (r) => r.cost))] },
      );
    },
    sales() {
      const rows = (D.sales || []).filter(
        (r) => inR(r.date) && (!type || mine(r.tag, r.animalId)),
      );
      sec("Sales & customers", rows.length);
      y = table(
        doc,
        y,
        ["Date", "Sale ID", "Customer", "Product", "Tag", "Qty", "Unit price", "Total", "Paid", "Due", "Status"],
        rows.map((r) => [fd(r.date), r.id, r.customer, r.product, r.tag, n2(r.qty), $(r.price), $(r.total), $(r.paid), $(r.due), r.status]),
        { status: [10], foot: ["Total", "", "", "", "", "", "", $(tot(rows, (r) => r.total)), $(tot(rows, (r) => r.paid)), $(tot(rows, (r) => r.due)), ""] },
      );
    },
    purchases() {
      const rows = (D.purchases || []).filter((r) => inR(r.date));
      sec("Purchases", rows.length);
      y = table(
        doc,
        y,
        ["Date", "ID", "Item", "Category", "Supplier", "Qty", "Unit cost", "Total", "Paid", "Due", "Status", "Type"],
        rows.map((r) => [fd(r.date), r.id, r.item, r.cat, r.supplier, n2(r.qty), $(r.ucost), $(r.total), $(r.ptotal), $(r.due), r.status, r.etype]),
        { status: [10], foot: ["Total", "", "", "", "", "", "", $(tot(rows, (r) => r.total)), $(tot(rows, (r) => r.ptotal)), $(tot(rows, (r) => r.due)), "", ""] },
      );
    },
    expenses() {
      const rows = (D.expenses || []).filter((r) => inR(r.date));
      sec("Expenses", rows.length);
      y = table(
        doc,
        y,
        ["Date", "ID", "Category", "Description", "Supplier", "Animal / tag", "Total", "Paid", "Due", "Status", "Type", "Source"],
        rows.map((r) => [fd(r.date), r.id, r.cat, r.desc, r.supplier, r.tag, $(r.total), $(r.ptotal), $(r.due), r.status, r.etype, r.src]),
        { fs: 7, status: [9], foot: ["Total", "", "", "", "", "", $(tot(rows, (r) => r.total)), $(tot(rows, (r) => r.ptotal)), $(tot(rows, (r) => r.due)), "", "", ""] },
      );
    },
    daily() {
      const rows = (D.daily || []).filter((r) => inR(r.date));
      sec("Daily money usage", rows.length);
      y = table(
        doc,
        y,
        ["Date", "ID", "Category", "Description", "Payee", "Amount", "Method", "Animal / tag", "Recorded as"],
        rows.map((r) => [fd(r.date), r.id, r.cat, r.desc, r.payee, $(r.amount), r.method, r.tag, r.kind]),
        { foot: ["Total", "", "", "", "", $(tot(rows, (r) => r.amount)), "", "", ""] },
      );
    },
    investment() {
      const rows = (D.investments || []).filter((r) => inR(r.date));
      sec("Farm investment", rows.length);
      y = table(
        doc,
        y,
        ["Date", "ID", "Investor", "Type", "Amount", "Method", "Purpose", "Linked member"],
        rows.map((r) => [fd(r.date), r.id, r.who, r.type, $(r.amount), r.method, r.purpose, r.member]),
        { foot: ["Total", "", "", "", $(tot(rows, (r) => r.amount)), "", "", ""] },
      );
      sec("Farm members", (D.members || []).length);
      y = table(
        doc,
        y,
        ["ID", "Name", "Investor name", "Contact", "Joined", "Total investment", "Share %"],
        (D.members || []).map((r) => [r.id, r.name, r.alias, r.contact, fd(r.join), $(r.invest), n2(r.share)]),
      );
    },
    suppliers() {
      sec("Suppliers", (D.suppliers || []).length);
      y = table(
        doc,
        y,
        ["ID", "Supplier", "Contact", "Category", "Total purchases", "Total paid", "Balance due"],
        (D.suppliers || []).map((r) => [r.id, r.name, r.contact, r.cat, $(r.tp), $(r.paid), $(r.bal)]),
        { foot: ["Total", "", "", "", $(tot(D.suppliers || [], (r) => r.tp)), $(tot(D.suppliers || [], (r) => r.paid)), $(tot(D.suppliers || [], (r) => r.bal))] },
      );
    },
    log() {
      const rows = (D.events || [])
        .filter((r) => inR(r.date) && mine(r.tag))
        .sort((x, z) => String(x.date).localeCompare(String(z.date)));
      sec("Animal History Log", rows.length);
      y = table(
        doc,
        y,
        ["Date", "Animal", "Event", "Partner", "Count", "Details", "Cost", "Logged as"],
        rows.map((r) => [r.date ? fd(r.date) : "Not recorded", r.tag, r.type, r.partner, r.count, r.details, $(r.cost), r.src]),
      );
    },
    animalwise() {
      if (!HS.length) return sec("Animal-wise full history", 0);
      HS.forEach((h, i) => {
        const top = first && i === 0;
        if (!top) {
          doc.addPage();
          y = 20;
        }
        y = animalBlock(doc, S, h, y);
      });
    },
  };
  for (const k of portions) {
    if (!P[k]) continue;
    if (!first && k !== "animalwise") y = need(doc, y, 40);
    P[k]();
    first = false;
  }
  const title = one ? one.split(" (")[0] : "Farm Report";
  finish(doc, S, title);
  return { doc, name: `${safe(title)}-${today()}.pdf` };
}

// Login / Logout report
export function activityPdf(rows, S, period) {
  const doc = newDoc(false);
  let y = banner(doc, S, "Login / Logout Report", period);
  y = table(
    doc,
    y,
    ["#", "User", "Role", "Action", "Date", "Time", "Device", "Session"],
    rows.map((r, i) => [i + 1, r.u, r.role === "super" ? "Super Admin" : r.role ? "Admin" : "", r.label, r.date, r.time, r.note || r.dev, r.len]),
    { status: [3], cols: { 0: { cellWidth: 9 } } },
  );
  finish(doc, S, "Login / Logout Report");
  return { doc, name: `Login-Logout-Report-${today()}.pdf` };
}
