import { apiOn } from "./env";
import { apiState, http } from "./apiMode";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { db, uid, saveSettings } from "./db";
import { MODS, LISTS, DEFAULTS } from "../shared/modules";
import { iso } from "./calc";
const norm = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const hs = (o) =>
  "x" +
  [...JSON.stringify(o)]
    .reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
    .toString(36);
const conv = (f, v) => {
  if (v == null || v === "") return "";
  if (f.t === "d")
    return typeof v === "number"
      ? iso(new Date(Math.round((v - 25569) * 864e5)))
      : v instanceof Date
        ? iso(v)
        : String(v).slice(0, 10);
  if (f.t === "n") return isNaN(parseFloat(v)) ? "" : parseFloat(v);
  let s = String(v).trim().replace(/\.0$/, "");
  if (f.phone && /^1\d{9}$/.test(s)) s = "0" + s;
  return s;
};
// Parse workbook -> preview (nothing written until confirm)
export async function parseWorkbook(buf) {
  const wb = XLSX.read(buf, { type: "array" }),
    rep = [],
    tables = {};
  for (const m of MODS) {
    if (!m.sheet) continue;
    const ws = wb.Sheets[m.sheet];
    if (!ws) {
      rep.push({ m: m.label, n: 0, dup: 0, skip: 0, note: "sheet not found" });
      continue;
    }
    const rows = XLSX.utils.sheet_to_json(ws, {
        header: 1,
        raw: true,
        defval: null,
      }),
      inp = m.f.filter((f) => f.t !== "c" && f.t !== "i" && f.t !== "b");
    let hi = rows
      .slice(0, 8)
      .findIndex(
        (r) =>
          inp.filter((f) =>
            r.some(
              (c) => norm(c) === norm(f.l) || (f.h && norm(c) === norm(f.h)),
            ),
          ).length >= Math.min(3, inp.length),
      );
    if (hi < 0) {
      rep.push({
        m: m.label,
        n: 0,
        dup: 0,
        skip: 0,
        note: "headers not recognised",
      });
      continue;
    }
    const idx = inp
        .map((f) => [
          f,
          rows[hi].findIndex(
            (c) => norm(c) === norm(f.l) || (f.h && norm(c) === norm(f.h)),
          ),
        ])
        .filter((x) => x[1] >= 0),
      si =
        m.k === "purchases" || m.k === "expenses"
          ? rows[hi].findIndex((c) => norm(c) === "paymentstatus")
          : -1;
    const have = new Set((await db[m.k].toArray()).map((r) => r.rid)),
      seen = new Set(),
      out = [];
    let dup = 0,
      skip = 0;
    for (const row of rows.slice(hi + 1)) {
      const r = {};
      let n = 0;
      for (const [f, i] of idx) {
        const v = conv(f, row[i]);
        r[f.k] = v;
        if (v !== "") n++;
      }
      if (n < 2) {
        if (n) skip++;
        continue;
      }
      // Payment Status is now calculated from payments; an old sheet row marked Paid is kept as fully paid at entry
      if (
        si >= 0 &&
        String(row[si] ?? "")
          .trim()
          .toLowerCase() === "paid" &&
        r.paid === undefined
      )
        r.paid = (parseFloat(r.qty) || 0) * (parseFloat(r.ucost) || 0);
      r.rid = m.id && r[m.id] ? String(r[m.id]) : hs(r);
      if (have.has(r.rid) || seen.has(r.rid)) {
        dup++;
        continue;
      }
      seen.add(r.rid);
      out.push(r);
    }
    tables[m.k] = out;
    rep.push({ m: m.label, n: out.length, dup, skip, note: "" });
  }
  const lists = {};
  const ls = wb.Sheets["Settings & Lists"];
  if (ls) {
    const R = XLSX.utils.sheet_to_json(ls, {
      header: 1,
      raw: true,
      defval: null,
    });
    LISTS.forEach(([k], c) => {
      const v = R.slice(4)
        .map((r) => r[c])
        .filter((x) => x != null && x !== "")
        .map(String);
      if (k === "investor")
        R.slice(4).forEach((r) => r[20] && v.push(String(r[20])));
      lists[k] = [...new Set(v)];
    });
    rep.push({
      m: "Dropdown lists",
      n: Object.values(lists).reduce((a, b) => a + b.length, 0),
      dup: 0,
      skip: 0,
      note: "merged with existing",
    });
  }
  let profile = null;
  const fp = wb.Sheets["Farm Profile"];
  if (fp) {
    const R = XLSX.utils.sheet_to_json(fp, {
        header: 1,
        raw: true,
        defval: null,
      }),
      g = (l) => {
        const r = R.find((x) => norm(x[0]) === norm(l));
        return r && r[1] != null ? String(r[1]).trim().replace(/\.0$/, "") : "";
      };
    const ph = g("Contact Number");
    profile = {
      name: g("Farm Name"),
      location: g("Farm Location"),
      contact: /^1\d{9}$/.test(ph) ? "0" + ph : ph,
      email: g("Email"),
      established: g("Farm Established Date"),
    };
    rep.push({
      m: "Farm profile",
      n: 1,
      dup: 0,
      skip: 0,
      note: "private until you enable contact on the public site",
    });
  }
  return { tables, lists, profile, rep };
}
export async function applyImport({ tables, lists, profile }) {
  for (const [k, rows] of Object.entries(tables)) await db[k].bulkPut(rows);
  for (const [k, v] of Object.entries(lists)) {
    const c = (await db.lists.get(k))?.v || DEFAULTS[k] || [];
    await db.lists.put({ k, v: [...new Set([...c, ...v])] });
  }
  if (profile)
    await saveSettings(
      Object.fromEntries(Object.entries(profile).filter(([, v]) => v)),
    );
}
const rowsOf = (m, D) =>
  (D[m.k] || []).map((r) =>
    Object.fromEntries(
      m.f.filter((f) => f.t !== "i" && f.t !== "j").map((f) => [f.l, r[f.k] ?? ""]),
    ),
  );
export function exportXlsx(D, keys, name) {
  const wb = XLSX.utils.book_new();
  for (const m of MODS.filter((m) => !keys || keys.includes(m.k)))
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(rowsOf(m, D)),
      (m.sheet || m.label).slice(0, 31),
    );
  XLSX.writeFile(wb, name || "farm-export.xlsx");
}
export function exportPdf(m, D, title) {
  const d = new jsPDF({ orientation: "landscape" }),
    f = m.f.filter((f) => f.t !== "i" && f.t !== "j" && f.t !== "a" && f.t !== "b");
  d.text(title || m.label, 14, 14);
  autoTable(d, {
    startY: 20,
    styles: { fontSize: 7 },
    head: [f.map((x) => x.l)],
    body: (D[m.k] || []).map((r) => f.map((x) => r[x.k] ?? "")),
  });
  d.save(m.label + ".pdf");
}
async function saveFile(name, blob) {
  if (window.showSaveFilePicker) {
    try {
      const h = await window.showSaveFilePicker({
        suggestedName: name,
        types: [{ accept: { "application/json": [".json"] } }],
      });
      const w = await h.createWritable();
      await w.write(blob);
      await w.close();
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
}
export async function backupJson() {
  const data = {
    version: 1,
    date: new Date().toISOString(),
    tables: {},
    lists: await db.lists.toArray(),
    settings: (await db.meta.get("settings"))?.v || {},
  };
  for (const m of MODS) data.tables[m.k] = await db[m.k].toArray();
  await saveFile(
    `farm-backup-${data.date.slice(0, 10)}.json`,
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  await saveSettings({ lastBackup: data.date });
}
export const restoreJson = (text) => restoreData(JSON.parse(text));
export async function restoreData(d) {
  if (!d.tables) throw new Error("Not a farm backup file");
  const was = apiState.applying;
  if (apiOn) apiState.applying = true; // the whole backup is sent to the API in one go below
  for (const m of MODS) {
    await db[m.k].clear();
    if (d.tables[m.k]?.length) await db[m.k].bulkPut(d.tables[m.k]);
  }
  await db.lists.clear();
  await db.lists.bulkPut(d.lists || []);
  await db.meta.put({ k: "settings", v: d.settings || {} });
  apiState.applying = was;
  if (apiOn) await http("POST", "/restore", d);
}
export const newId = (m) => (m.pre ? m.pre + uid("").slice(-6) : uid("R-"));

// Hasan
