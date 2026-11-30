import React, { useState, useMemo, useEffect } from "react";
import { useForm } from "react-hook-form";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  FileSpreadsheet,
  FileText,
  X,
  Languages,
  Settings2,
  History as HistIcon,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "./toast";
import { openSettings } from "./uiBus";
import { roleNow } from "./apiMode";
import { useApp } from "./ctx";
import { DERIVE, num, allAnimals, today, checkRec } from "./calc";
import { bn } from "../shared/bn";
import { mod as getMod } from "../shared/modules";
import { exportXlsx, exportPdf, newId } from "./io";
import { trackChanges, archiveAnimal } from "./historyCore";
import { syncAfterSave, syncAfterDelete } from "./syncRules";
const ANIMAL_MODS = ["goats", "cattle", "animals"];
const GOOD = [
    "Paid",
    "Up To Date",
    "Healthy",
    "Stock OK",
    "Producing",
    "Recovered",
    "Delivered",
    "Done",
  ],
  BAD = ["Overdue", "Due", "Reorder Now", "Deceased", "Died", "Critical", "Urgent"],
  WARN = ["Due Soon", "Low Stock", "Partial", "Under Treatment", "Due Today", "In Progress", "High"];
export const Badge = ({ v }) =>
  GOOD.includes(v) ? (
    <span className="b g">{v}</span>
  ) : BAD.includes(v) ? (
    <span className="b r">{v}</span>
  ) : WARN.includes(v) ? (
    <span className="b y">{v}</span>
  ) : (
    v
  );
export const fmt = (f, v, cur) =>
  v === "" || v == null ? (
    ""
  ) : f.t === "b" ? (
    v ? (
      "Yes"
    ) : (
      "No"
    )
  ) : f.t === "i" ? (
    `${(v || []).length} photo(s)`
  ) : f.m ? (
    `${cur}${num(v).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
  ) : typeof v === "number" ? (
    Math.round(v * 100) / 100
  ) : (
    <Badge v={v} />
  );
const FIN = ["sales", "purchases", "expenses", "daily", "investments"],
  TOT = [...FIN, "suppliers", "members"];
const HINT = {
  daily:
    "Daily Money Usage is the cash book — every taka paid out. Each row appears in Expenses automatically with its category and expense type. To pay a Purchase / Expense bill, pick it in “Pays Bill”: the bill’s Paid / Due and the supplier balance update. Rows marked “Bill payment (at entry)” come from the bill itself — edit them there.",
  expenses:
    "Spending entered in Daily Money Usage appears here automatically (see Source) with its category and type — edit or delete it there. Use “Add new” only for bills you will pay later; pay them from Daily Money Usage with “Pays Bill”.",
  purchases:
    "Add a purchase as a bill. “Paid at Entry” is money paid now; later payments are added in Daily Money Usage → “Pays Bill”. Payment Status, Due and the supplier balance follow automatically.",
  suppliers:
    "Totals combine Purchases, Expenses and Daily Money Usage rows whose Supplier/Payee matches the supplier name.",
  members:
    "Total Investment and Share % are calculated from Farm Investment — use the same Investor Name there.",
  investments:
    "The investor must match a Farm Member’s “Investor Name” (see Linked Member) so each member’s total and share stay in step.",
  sales:
    "Customer-wise dues are in Financial Reports → Receivables. Enter the amount received in “Paid”; Due and Payment Status follow automatically.",
};
const shrink = (f) =>
  new Promise((res) => {
    const r = new FileReader();
    r.onload = () => {
      const i = new Image();
      i.onload = () => {
        const s = Math.min(1, 700 / i.width),
          c = document.createElement("canvas");
        c.width = i.width * s;
        c.height = i.height * s;
        c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", 0.8));
      };
      i.src = r.result;
    };
    r.readAsDataURL(f);
  });
// Inline add / delete manager for a dropdown list (e.g. Cattle animal types: Cow, Buffalo, Deer, Others…)
export function ListManager({ list, label, items, onSave }) {
  const [v, setV] = useState(""),
    add = () => {
      const t = v.trim();
      if (!t) return;
      if (items.some((x) => x.toLowerCase() === t.toLowerCase())) {
        setV("");
        return;
      }
      onSave([...items, t]);
      setV("");
    },
    del = (x) => {
      if (
        confirm(
          `Delete “${x}” from the ${label} list? Records already using it keep their value.`,
        )
      )
        onSave(items.filter((i) => i !== x));
    };
  return (
    <div className="wide tmgr">
      <b>
        Manage {label} <span className="bnl">{bn(label)}</span>
      </b>
      <div className="chips">
        {items.map((x) => (
          <span className="chip" key={x}>
            {x}
            <button type="button" title="Delete" onClick={() => del(x)}>
              <X size={12} />
            </button>
          </span>
        ))}
        {!items.length && <small>No types yet — add one below.</small>}
      </div>
      <div className="row tools">
        <input
          placeholder={`New ${label.toLowerCase()} (e.g. Goat, Camel)`}
          value={v}
          onChange={(e) => setV(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="btn ghost" onClick={add}>
          <Plus size={14} /> Add
        </button>
      </div>
    </div>
  );
}
function Form({ mod, rec, onClose }) {
  const { T, D, lists, ctx, api } = useApp(),
    {
      register,
      handleSubmit,
      watch,
      setValue,
      setError,
      formState: { errors },
    } = useForm({ defaultValues: rec || {} });
  const [photos, setPhotos] = useState(rec?.photos || []),
    [showBn, setShowBn] = useState(() => localStorage.showBn === "1"),
    [mgr, setMgr] = useState(false),
    w = watch(),
    live = DERIVE[mod.k] ? DERIVE[mod.k](w, ctx) : w;
  const toggleBn = () =>
    setShowBn((x) => {
      localStorage.showBn = x ? "0" : "1";
      return !x;
    });
  const refRows = (ref) =>
    ref === "animals"
      ? allAnimals(D)
      : ref === "bills"
        ? [...D.purchases, ...D.expenses.filter((x) => !x._from)]
        : T[ref] || [];
  const extra = (f) =>
    f.list === "supplier"
      ? (T.suppliers || []).map((x) => x.name)
      : f.list === "customer"
        ? [
            ...(T.sales || []).map((x) => x.customer),
            ...(T.orders || []).map((x) => x.name),
          ]
        : f.list === "investor"
          ? (T.members || []).map((x) => x.alias || x.name)
          : [];
  const opts = (f) =>
    f.t === "s"
      ? [
          ...new Set([
            ...(lists[f.list] || []),
            ...extra(f).filter(Boolean),
            ...(w[f.k] ? [w[f.k]] : []),
          ]),
        ]
      : [...new Set(refRows(f.ref).map((r) => r[f.rk || mod2(f.ref).id]))];
  const mod2 = (k) =>
    ({ animals: { id: "id" }, feedInv: { id: "name" }, bills: { id: "id" } })[
      k
    ];
  const fill = (f, val) => {
    if (!f.fill) return;
    const src = refRows(f.ref).find(
      (r) => String(r[f.rk || mod2(f.ref).id]) === val,
    );
    if (src) f.fill.forEach(([t, s]) => setValue(t, src[s] ?? ""));
  };
  const save = async (d) => {
    const m = mod;
    if (m.id) {
      if (!d[m.id]) {
        d[m.id] = newId(m);
      }
      const clash = (T[m.k] || []).find(
        (r) => String(r[m.id]) === String(d[m.id]) && r.rid !== rec?.rid,
      );
      if (clash) return setError(m.id, { message: "This ID already exists" });
    }
    const er = checkRec(m, d, T, rec);
    if (er) return setError(er[0], { message: er[1] });
    const r = {};
    m.f.forEach((f) => {
      if (f.t === "c") return;
      let v = d[f.k];
      if (f.t === "n") v = v === "" || v == null ? "" : parseFloat(v);
      if (f.t === "i") v = photos;
      r[f.k] = v ?? "";
    });
    if (m.k === "goats" && !r.id) r.id = r.tag;
    r.rid = rec?.rid || (m.id ? String(r[m.id]) : newId({}));
    await api.put(m.k, r);
    // keep the values that were just overwritten (e.g. the previous mating date) in the Animal History Log
    try {
      await trackChanges(api, T, m.k, rec, r);
    } catch {}
    let also = [];
    try {
      also = await syncAfterSave(api, T, m.k, r, rec);
    } catch {}
    toast(`${m.label}: record ${rec ? "updated" : "added"}`);
    if (also.length) setTimeout(() => toast("Also updated → " + also.join(" · "), "info"), 350);
    onClose();
  };
  return (
    <div className="modal">
      <form className="card form mform" onSubmit={handleSubmit(save)}>
        <div className="row mh">
          <h3>
            {rec ? "Edit" : "Add"} — {mod.label}
          </h3>
          <span className="row tools">
            <button
              type="button"
              className={"btn ghost bnbtn" + (showBn ? " on" : "")}
              onClick={toggleBn}
              title="Show / hide Bangla labels"
            >
              <Languages size={15} /> {showBn ? "Hide বাংলা" : "বাংলা"}
            </button>
            <button type="button" className="ic" onClick={onClose}>
              <X size={18} />
            </button>
          </span>
        </div>
        <div className="mb">
        <div className="grid">
          {mod.f.map((f) => {
            const reg = register(f.k, {
              required:
                (f.k === mod.id && !mod.pre) || f.req ? "Required" : false,
              onChange: (e) => fill(f, e.target.value),
            });
            return (
              <React.Fragment key={f.k}>
                <label className={f.t === "a" || f.t === "i" ? "wide" : ""}>
                  {f.l}
                  {showBn && bn(f.l) && <span className="bn">{bn(f.l)}</span>}
                  {f.mg && api.setList && (
                    <button
                      type="button"
                      className="mgbtn"
                      onClick={() => setMgr((x) => !x)}
                    >
                      <Settings2 size={12} />{" "}
                      {mgr ? "Close manager" : "Add / delete types"}
                    </button>
                  )}
                  {f.t === "a" ? (
                    <textarea rows={2} {...reg} />
                  ) : f.t === "b" ? (
                    <input type="checkbox" {...reg} />
                  ) : f.t === "c" ? (
                    <input
                      readOnly
                      value={live[f.k] ?? ""}
                      placeholder="auto"
                    />
                  ) : f.t === "s" || f.t === "r" ? (
                    <select {...reg}>
                      <option value="">—</option>
                      {opts(f).map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  ) : f.t === "i" ? (
                    <>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={async (e) =>
                          setPhotos([
                            ...photos,
                            ...(await Promise.all(
                              [...e.target.files].map(shrink),
                            )),
                          ])
                        }
                      />
                      <span className="thumbs">
                        {photos.map((p, i) => (
                          <img
                            key={i}
                            src={p}
                            onClick={() =>
                              setPhotos(photos.filter((_, j) => j !== i))
                            }
                            title="Click to remove"
                          />
                        ))}
                      </span>
                    </>
                  ) : (
                    <input
                      type={
                        f.t === "n" ? "number" : f.t === "d" ? "date" : "text"
                      }
                      step="any"
                      min={f.t === "n" ? 0 : undefined}
                      max={f.max === "today" ? today() : undefined}
                      {...reg}
                    />
                  )}
                  {f.hint === "stock" && w[f.k] && (
                    <small>
                      Available:{" "}
                      {D.feedInv.find((x) => x.name === w[f.k])?.stock}{" "}
                      {D.feedInv.find((x) => x.name === w[f.k])?.unit}
                    </small>
                  )}
                  {f.hint === "bill" &&
                    w[f.k] &&
                    (() => {
                      const b = refRows("bills").find((x) => x.id === w[f.k]);
                      return b ? (
                        <small>
                          {b.supplier || b.item || b.desc} · total{" "}
                          {num(b.total)} · paid {num(b.ptotal)} · still due{" "}
                          {num(b.due)}
                        </small>
                      ) : null;
                    })()}
                  {errors[f.k] && (
                    <small className="err">{errors[f.k].message}</small>
                  )}
                </label>
                {f.mg && api.setList && mgr && (
                  <ListManager
                    list={f.list}
                    label={f.l}
                    items={lists[f.list] || []}
                    onSave={(v) => api.setList(f.list, v)}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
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
export default function Crud({ mod }) {
  const { D, T, S, api, ctx } = useApp(),
    isA = mod.k === "animals",
    all = useMemo(
      () =>
        isA
          ? allAnimals(D).map((a) => (a._from ? DERIVE.animals(a, ctx) : a))
          : D[mod.k] || [],
      [D, ctx, isA],
    ),
    DX = { ...D, [mod.k]: all },
    [q, setQ] = useState(""),
    [sort, setSort] = useState(
      FIN.includes(mod.k) ? { k: "date", d: -1 } : null,
    ),
    [page, setPage] = useState(0),
    [edit, setEdit] = useState(null),
    [fk, setFk] = useState(""),
    [fv, setFv] = useState(""),
    [sp, setSp] = useSearchParams();
  // "?new=1" (from Quick add / Ctrl+K) opens a blank form straight away
  useEffect(() => {
    if (sp.get("new") && !isA) {
      setEdit({});
      setSp({}, { replace: true });
    }
  }, [sp]);
  const imgF = mod.f.find((f) => f.t === "i"),
    sel = mod.f.filter((f) => f.t === "s"),
    cols = mod.f.filter((f) => !["a", "i"].includes(f.t));
  const rows = useMemo(() => {
    let r = all.filter(
      (x) =>
        (!q ||
          Object.values(x).some((v) =>
            String(v).toLowerCase().includes(q.toLowerCase()),
          )) &&
        (!fk || !fv || x[fk] === fv),
    );
    if (isA)
      r = [...r].sort(
        (a, b) =>
          String(a.type || "Unspecified").localeCompare(
            String(b.type || "Unspecified"),
          ) ||
          (sort
            ? (a[sort.k] > b[sort.k] ? 1 : -1) * sort.d
            : String(a.tag || a.id || "").localeCompare(
                String(b.tag || b.id || ""),
              )),
      );
    else if (sort)
      r = [...r].sort(
        (a, b) =>
          (a[sort.k] > b[sort.k] ? 1 : a[sort.k] < b[sort.k] ? -1 : 0) * sort.d,
      );
    return r;
  }, [all, q, sort, fk, fv, isA]);
  const N = 15,
    pg = rows.slice(page * N, page * N + N);
  const raw = (r) =>
    r._from
      ? { ...(T[r._from] || []).find((x) => x.rid === r._rid), __m: r._from }
      : r;
  const del = async (r) => {
    const v = r._from,
      isAn = ANIMAL_MODS.includes(v || mod.k);
    if (
      confirm(
        (v
          ? `This record comes from ${getMod(v).label}. Delete that source record permanently?`
          : "Delete this record permanently?") +
          (isAn
            ? "\n\nIts history (matings, kidding, miscarriages…) stays saved in History & Reports."
            : ""),
      )
    ) {
      if (isAn)
        try {
          await archiveAnimal(api, D, r);
        } catch {}
      await api.del(v || mod.k, v ? { ...raw(r) } : r);
      toast("Record deleted", "info");
      try {
        const also = await syncAfterDelete(api, T, mod.k, r);
        if (also.length) setTimeout(() => toast("Also updated → " + also.join(" · "), "info"), 350);
      } catch {}
    }
  };
  return (
    <div>
      <div className="row">
        <h2>
          {mod.label} <small>({all.length})</small>
        </h2>
        <span className="row tools">
          <button className="btn ghost" style={roleNow() === "super" ? undefined : { display: "none" }} onClick={() => openSettings("lists")} title="Fonts, text size, dropdown lists and team for this page">
            <Settings2 size={15} /> Page settings
          </button>
          {!isA && (
            <button className="btn" onClick={() => setEdit({})}>
              <Plus size={16} /> Add new
            </button>
          )}
        </span>
      </div>
      {isA && (
        <p className="hint">
          Every animal on the farm is listed here automatically from Cattle
          Management and Goat Management. This page is view-only — to add or
          edit an animal, open Cattle Management or Goat Management.
        </p>
      )}
      {HINT[mod.k] && <p className="hint">{HINT[mod.k]}</p>}
      <div className="row tools">
        <div className="search">
          <Search size={15} />
          <input
            placeholder="Search…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
          />
        </div>
        {!isA && (
          <>
            <select
              value={fk}
              onChange={(e) => {
                setFk(e.target.value);
                setFv("");
              }}
            >
              <option value="">Filter by…</option>
              {sel.map((f) => (
                <option key={f.k} value={f.k}>
                  {f.l}
                </option>
              ))}
            </select>
            {fk && (
              <select value={fv} onChange={(e) => setFv(e.target.value)}>
                <option value="">All</option>
                {[...new Set(all.map((r) => r[fk]).filter(Boolean))].map(
                  (o) => (
                    <option key={o}>{o}</option>
                  ),
                )}
              </select>
            )}
          </>
        )}
        <button
          className="btn ghost"
          onClick={() => exportXlsx(DX, [mod.k], mod.label + ".xlsx")}
        >
          <FileSpreadsheet size={15} /> Excel
        </button>
        <button className="btn ghost" onClick={() => exportPdf(mod, DX)}>
          <FileText size={15} /> PDF
        </button>
      </div>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              {imgF && <th>Photo</th>}
              {cols.map((f) => (
                <th
                  key={f.k}
                  onClick={() =>
                    setSort({ k: f.k, d: sort?.k === f.k ? -sort.d : 1 })
                  }
                >
                  {f.l}
                  {sort?.k === f.k ? (sort.d > 0 ? " ▲" : " ▼") : ""}
                </th>
              ))}
              {isA && (
                <th
                  onClick={() =>
                    setSort({ k: "_src", d: sort?.k === "_src" ? -sort.d : 1 })
                  }
                >
                  Source
                </th>
              )}
              <th />
            </tr>
          </thead>
          <tbody>
            {pg.map((r, i) => (
              <React.Fragment key={(r._from || "") + r.rid}>
                {isA &&
                  (i === 0 ||
                    (pg[i - 1].type || "Unspecified") !==
                      (r.type || "Unspecified")) && (
                    <tr className="animal-group">
                      <td colSpan={cols.length + (imgF ? 1 : 0) + 2}>
                        {r.type || "Unspecified"}{" "}
                        <span>
                          ·{" "}
                          {
                            rows.filter(
                              (x) =>
                                (x.type || "Unspecified") ===
                                (r.type || "Unspecified"),
                            ).length
                          }{" "}
                          animals in this type
                        </span>
                      </td>
                    </tr>
                  )}
                <tr>
                  {imgF && (
                    <td>
                      {r[imgF.k]?.[0] ? (
                        <img className="thumb" src={r[imgF.k][0]} alt="" />
                      ) : (
                        <span className="thumb none">no photo</span>
                      )}
                    </td>
                  )}
                  {cols.map((f) => (
                    <td key={f.k}>{fmt(f, r[f.k], S.currency)}</td>
                  ))}
                  {isA && <td>{r._src}</td>}
                  <td className="act">
                    {ANIMAL_MODS.includes(mod.k) && (
                      <Link
                        className="ic"
                        title="History & PDF report"
                        to={"/admin/history/" + encodeURIComponent(r.tag || r.id || "")}
                      >
                        <HistIcon size={15} />
                      </Link>
                    )}
                    {!isA && (
                      <button className="ic" onClick={() => setEdit(raw(r))}>
                        <Pencil size={15} />
                      </button>
                    )}
                    {!r._ro && (
                      <button className="ic" style={roleNow() === "user" ? { display: "none" } : undefined} onClick={() => del(r)}>
                        <Trash2 size={15} />
                      </button>
                    )}
                  </td>
                </tr>
              </React.Fragment>
            ))}
            {!pg.length && (
              <tr>
                <td colSpan={cols.length + 3} className="empty">
                  No records yet — click “Add new” or import your Excel workbook
                  in Data & Backup.
                </td>
              </tr>
            )}
          </tbody>
          {TOT.includes(mod.k) && rows.length > 0 && (
            <tfoot>
              <tr className="tot">
                {cols.map((f, i) => (
                  <td key={f.k}>
                    {f.m && !["ucost", "price"].includes(f.k)
                      ? fmt(
                          f,
                          rows.reduce((t, r) => t + num(r[f.k]), 0),
                          S.currency,
                        )
                      : i === 0
                        ? `Total · ${rows.length}`
                        : ""}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <div className="row end pager">
        <span>{rows.length} records</span>
        <button
          className="btn ghost"
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          Prev
        </button>
        <span>
          Page {page + 1}/{Math.max(1, Math.ceil(rows.length / N))}
        </span>
        <button
          className="btn ghost"
          disabled={(page + 1) * N >= rows.length}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </div>
      {edit && (
        <Form
          key={(edit.__m || "") + (edit.rid || "new")}
          mod={edit.__m ? getMod(edit.__m) : mod}
          rec={edit.rid ? edit : null}
          onClose={() => setEdit(null)}
        />
      )}
    </div>
  );
}

// Hasan
