import { useState, useRef } from "react";
import { db, saveSettings, DEF } from "./db";
import { useApp } from "./ctx";
import { LISTS } from "../shared/modules";
import { FONTS } from "./fonts";
import { SiteImages } from "./SiteEditor";
import {
  parseWorkbook,
  applyImport,
  exportXlsx,
  backupJson,
  restoreJson,
} from "./io";
import { changePw, session, addAdmin, removeUser } from "./auth";
import { useLiveQuery } from "dexie-react-hooks";
import { uid } from "./db";
import Avatar from "./Avatar";
import TeamApi from "./TeamApi";
import { apiOn } from "./env";
import { shrinkSquare } from "./activity";
const pick = (f) =>
  new Promise((res) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.readAsDataURL(f);
  });
export function Team() {
  const us = useLiveQuery(() => db.users.toArray(), []) || [],
    [n, setN] = useState({ u: "", p: "" }),
    [code, setCode] = useState(""),
    [err, setErr] = useState("");
  return (
    <div className="card form">
      <h4>Team — administrators</h4>
      <p className="hint">
        Only the Super Admin can add or remove administrators.
      </p>
      <table>
        <tbody>
          {us.map((u) => (
            <tr key={u.u}>
              <td>
                <span className="who">
                  <Avatar name={u.u} photo={u.photo} />
                  <b>{u.u}</b>
                </span>
              </td>
              <td>
                <label className="btn ghost">
                  {u.photo ? "Change photo" : "Add photo"}
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files[0];
                      e.target.value = "";
                      if (f) await db.users.put({ ...u, photo: await shrinkSquare(f) });
                    }}
                  />
                </label>{" "}
                {u.photo && (
                  <button className="btn ghost" onClick={() => db.users.put({ ...u, photo: "" })}>
                    Remove photo
                  </button>
                )}
              </td>
              <td>
                <span className={"b " + (u.role === "super" ? "y" : "g")}>
                  {u.role === "super" ? "Super Admin" : "Admin"}
                </span>
              </td>
              <td className="act">
                {u.role !== "super" && (
                  <button
                    className="btn ghost"
                    onClick={() =>
                      confirm("Remove " + u.u + "?") && removeUser(u.u)
                    }
                  >
                    Remove
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="grid">
        <label>
          New admin username
          <input
            value={n.u}
            onChange={(e) => setN({ ...n, u: e.target.value })}
          />
        </label>
        <label>
          Password (min 8)
          <input
            type="password"
            value={n.p}
            onChange={(e) => setN({ ...n, p: e.target.value })}
          />
        </label>
      </div>
      {err && <small className="err">{err}</small>}
      <button
        className="btn"
        onClick={async () => {
          setErr("");
          setCode("");
          if (!n.u.trim() || n.p.length < 8)
            return setErr("Username and 8+ character password required");
          const c = await addAdmin(n.u.trim(), n.p);
          c
            ? (setCode(c), setN({ u: "", p: "" }))
            : setErr("That username already exists");
        }}
      >
        Add administrator
      </button>
      {code && (
        <p>
          Recovery code for this admin (shown once):{" "}
          <b className="code">{code}</b>
        </p>
      )}
    </div>
  );
}
export function Settings() {
  const { S, lists } = useApp(),
    [s, setS] = useState(S),
    [msg, setMsg] = useState(""),
    [pw, setPw] = useState({ o: "", n: "" }),
    [lk, setLk] = useState("animalType"),
    [txt, setTxt] = useState((lists.animalType || []).join("\n")),
    [newListValue, setNewListValue] = useState("");
  const set = (k, v) => setS({ ...s, [k]: v }),
    sp = (k, v) => setS({ ...s, pub: { ...s.pub, [k]: v } }),
    flash = (m) => {
      setMsg(m);
      setTimeout(() => setMsg(""), 3000);
    },
    setA = (id, v) =>
      set(
        "announcements",
        s.announcements.map((a) => (a.id === id ? { ...a, ...v } : a)),
      );
  const T = (k, l, t = "text") => (
    <label>
      {l}
      <input
        type={t}
        value={s[k] || ""}
        onChange={(e) => set(k, e.target.value)}
      />
    </label>
  );
  return (
    <div>
      <h2>Settings & Customization</h2>
      {msg && <div className="toast">{msg}</div>}
      <div className="card form">
        <h4>Farm identity</h4>
        <div className="grid">
          {T("name", "Farm name")}
          {T("title", "Website title")}
          {T("location", "Address / location")}
          {T("contact", "Contact phone")}
          {T("email", "Email", "email")}
          {T("established", "Established")}
          {T("currency", "Currency symbol")}
          {T("hours", "Opening hours (public)")}
          <label>
            Body font
            <select
              value={s.font}
              onChange={(e) => set("font", e.target.value)}
            >
              {FONTS.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <label>
            Heading font
            <select
              value={s.headFont}
              onChange={(e) => set("headFont", e.target.value)}
            >
              {FONTS.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <label>
            Default text size: {s.fontScale}%
            <input
              type="range"
              min="85"
              max="130"
              value={s.fontScale}
              onChange={(e) => set("fontScale", +e.target.value)}
            />
          </label>
          <label>
            Primary colour
            <input
              type="color"
              value={s.primary}
              onChange={(e) => set("primary", e.target.value)}
            />
          </label>
          <label>
            Accent colour
            <input
              type="color"
              value={s.accent}
              onChange={(e) => set("accent", e.target.value)}
            />
          </label>
          <label>
            Side bar text colour
            <span className="row tools" style={{ margin: 0 }}>
              <input
                type="color"
                value={s.sideText || "#e6f2ea"}
                onChange={(e) => set("sideText", e.target.value)}
              />
              <button
                type="button"
                className="btn ghost"
                style={{ margin: 0 }}
                onClick={() => set("sideText", "")}
              >
                Default
              </button>
            </span>
          </label>
          <label>
            All text colour
            <span className="row tools" style={{ margin: 0 }}>
              <input
                type="color"
                value={s.textColor || (s.dark ? "#e8eee9" : "#1d2a22")}
                onChange={(e) => set("textColor", e.target.value)}
              />
              <button
                type="button"
                className="btn ghost"
                style={{ margin: 0 }}
                onClick={() => set("textColor", "")}
              >
                Default
              </button>
            </span>
          </label>
          <label>
            Dark mode
            <input
              type="checkbox"
              checked={!!s.dark}
              onChange={(e) => set("dark", e.target.checked)}
            />
          </label>
          <label>
            Logo
            <input
              type="file"
              accept="image/*"
              onChange={async (e) =>
                e.target.files[0] && set("logo", await pick(e.target.files[0]))
              }
            />
          </label>
          <label className="wide">
            Website description
            <textarea
              rows={2}
              value={s.desc || ""}
              onChange={(e) => set("desc", e.target.value)}
            />
          </label>
          <label className="wide">
            About / farm history (public)
            <textarea
              rows={3}
              value={s.about || ""}
              onChange={(e) => set("about", e.target.value)}
            />
          </label>
          <label className="wide">
            Products (one per line)
            <textarea
              rows={3}
              value={s.products || ""}
              onChange={(e) => set("products", e.target.value)}
            />
          </label>
        </div>
        <h4>Public website visibility (guests see only what is ticked)</h4>
        <div className="grid">
          {[
            ["counts", "Animal counts & breeds"],
            ["animals", "Approved animal profiles"],
            ["milk", "This month’s milk litres"],
            ["products", "Products"],
            ["about", "About text"],
            ["contact", "Phone & email"],
          ].map(([k, l]) => (
            <label key={k}>
              {l}
              <input
                type="checkbox"
                checked={!!s.pub[k]}
                onChange={(e) => sp(k, e.target.checked ? 1 : 0)}
              />
            </label>
          ))}
        </div>
        <div className="row end">
          <button
            className="btn"
            onClick={async () => {
              await saveSettings(s);
              localStorage.removeItem("theme");
              localStorage.removeItem("fs");
              window.dispatchEvent(new Event("prefs"));
              flash("Settings saved");
            }}
          >
            Save settings
          </button>
        </div>
      </div>
      <SiteImages
        images={s.images || {}}
        onChange={async (im) => {
          setS((x) => ({ ...x, images: im }));
          await saveSettings({ images: im });
          flash("Image saved — now visible on the public site");
        }}
      />
      <div className="card form">
        <h4>Public announcements (scrolling bar on the website)</h4>
        {(s.announcements || []).map((a) => (
          <div className="row tools" key={a.id}>
            <input
              style={{ flex: 1, minWidth: 200 }}
              value={a.text}
              onChange={(e) => setA(a.id, { text: e.target.value })}
            />
            <select
              value={a.type}
              onChange={(e) => setA(a.id, { type: e.target.value })}
            >
              <option value="info">Info</option>
              <option value="success">Good news</option>
              <option value="warn">Notice</option>
            </select>
            <input
              type="date"
              title="Hide after"
              value={a.until || ""}
              onChange={(e) => setA(a.id, { until: e.target.value })}
            />
            <label style={{ flexDirection: "row", alignItems: "center" }}>
              <input
                type="checkbox"
                checked={!!a.active}
                onChange={(e) => setA(a.id, { active: e.target.checked })}
              />
              Live
            </label>
            <button
              className="btn ghost"
              onClick={() =>
                set(
                  "announcements",
                  s.announcements.filter((x) => x.id !== a.id),
                )
              }
            >
              Delete
            </button>
          </div>
        ))}
        <div className="row tools">
          <button
            className="btn ghost"
            onClick={() =>
              set("announcements", [
                ...(s.announcements || []),
                {
                  id: uid("A-"),
                  text: "",
                  type: "info",
                  active: true,
                  until: "",
                },
              ])
            }
          >
            + Add announcement
          </button>
          <button
            className="btn"
            onClick={async () => {
              await saveSettings({
                announcements: (s.announcements || []).filter((a) =>
                  a.text.trim(),
                ),
              });
              flash("Announcements saved");
            }}
          >
            Save announcements
          </button>
        </div>
      </div>
      {session()?.role === "super" && (apiOn ? <TeamApi /> : <Team />)}
      <div className="card form">
        <h4>Animal Types & Breed Manager</h4>
        <p className="hint">
          Add or maintain animal types and breeds here. New values immediately
          become available in Animal Management forms.
        </p>
        <div className="row tools">
          <select
            value={lk}
            onChange={(e) => {
              setLk(e.target.value);
              setTxt((lists[e.target.value] || []).join("\n"));
              setNewListValue("");
            }}
          >
            {LISTS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
          <button
            className="btn"
            onClick={async () => {
              await db.lists.put({
                k: lk,
                v: [
                  ...new Set(
                    txt
                      .split("\n")
                      .map((x) => x.trim())
                      .filter(Boolean),
                  ),
                ],
              });
              flash("List saved");
            }}
          >
            Save list
          </button>
        </div>
        {(lk === "breed" || lk === "animalType") && (
          <div className="row tools">
            <input
              style={{ maxWidth: 360 }}
              placeholder={
                lk === "breed" ? "New breed name" : "New animal type"
              }
              value={newListValue}
              onChange={(e) => setNewListValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const v = newListValue.trim();
                  if (v) {
                    setTxt((x) =>
                      [
                        ...new Set([
                          ...x
                            .split("\n")
                            .map((t) => t.trim())
                            .filter(Boolean),
                          v,
                        ]),
                      ].join("\n"),
                    );
                    setNewListValue("");
                  }
                }
              }}
            />
            <button
              className="btn ghost"
              onClick={() => {
                const v = newListValue.trim();
                if (v) {
                  setTxt((x) =>
                    [
                      ...new Set([
                        ...x
                          .split("\n")
                          .map((t) => t.trim())
                          .filter(Boolean),
                        v,
                      ]),
                    ].join("\n"),
                  );
                  setNewListValue("");
                }
              }}
            >
              + Add {lk === "breed" ? "breed" : "animal type"}
            </button>
          </div>
        )}
        <textarea
          rows={8}
          value={txt}
          onChange={(e) => setTxt(e.target.value)}
        />
        <small>
          One value per line. Save list to apply changes throughout the system.
          You can add unlimited custom breeds and animal types.
        </small>
      </div>
      <div className="card form">
        <h4>Change password</h4>
        <div className="grid">
          <label>
            Current
            <input
              type="password"
              value={pw.o}
              onChange={(e) => setPw({ ...pw, o: e.target.value })}
            />
          </label>
          <label>
            New (min 8 chars)
            <input
              type="password"
              value={pw.n}
              onChange={(e) => setPw({ ...pw, n: e.target.value })}
            />
          </label>
        </div>
        <button
          className="btn"
          onClick={async () =>
            flash(
              pw.n.length >= 8 && (await changePw(session().u, pw.o, pw.n))
                ? "Password changed"
                : "Check current password / length",
            )
          }
        >
          Update password
        </button>
      </div>
    </div>
  );
}
export function Data() {
  const { S, D } = useApp(),
    [pv, setPv] = useState(null),
    [busy, setBusy] = useState(""),
    f1 = useRef(),
    f2 = useRef();
  return (
    <div>
      <h2>Data & Backup</h2>
      <div className="card form">
        <h4>Import from Excel (Docs.xlsx)</h4>
        <p>
          Reads every sheet, keeps IDs and dates, skips blank/duplicate rows,
          and shows a review before saving anything.
        </p>
        <input
          ref={f1}
          type="file"
          accept=".xlsx,.xls"
          onChange={async (e) => {
            const f = e.target.files[0];
            if (!f) return;
            setBusy("Reading workbook…");
            try {
              setPv(await parseWorkbook(await f.arrayBuffer()));
            } catch (x) {
              alert("Import failed: " + x.message);
            }
            setBusy("");
          }}
        />
        {busy}
        {pv && (
          <>
            <table>
              <thead>
                <tr>
                  <th>Sheet</th>
                  <th>New</th>
                  <th>Duplicates</th>
                  <th>Skipped</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {pv.rep.map((r) => (
                  <tr key={r.m}>
                    <td>{r.m}</td>
                    <td>{r.n}</td>
                    <td>{r.dup}</td>
                    <td>{r.skip}</td>
                    <td>{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="row end">
              <button
                className="btn ghost"
                onClick={() => {
                  setPv(null);
                  f1.current.value = "";
                }}
              >
                Cancel
              </button>
              <button
                className="btn"
                onClick={async () => {
                  await applyImport(pv);
                  setPv(null);
                  f1.current.value = "";
                  alert("Import complete");
                }}
              >
                Confirm import
              </button>
            </div>
          </>
        )}
      </div>
      <div className="card form">
        <h4>Backup & restore</h4>
        <p>
          Last backup:{" "}
          <b>
            {S.lastBackup ? new Date(S.lastBackup).toLocaleString() : "never"}
          </b>
        </p>
        <div className="row tools">
          <button className="btn" onClick={backupJson}>
            Save JSON backup to computer
          </button>
          <button
            className="btn ghost"
            onClick={() => exportXlsx(D, null, "farm-data.xlsx")}
          >
            Download full Excel workbook
          </button>
          <button className="btn ghost" onClick={() => f2.current.click()}>
            Restore from JSON backup
          </button>
          <input
            ref={f2}
            hidden
            type="file"
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files[0];
              if (
                f &&
                confirm("Restore REPLACES all current data. Continue?")
              ) {
                try {
                  await restoreJson(await f.text());
                  alert("Restored");
                } catch (x) {
                  alert(x.message);
                }
              }
            }}
          />
        </div>
        <small>
          Your data lives in this browser’s IndexedDB on this computer. Save a
          JSON backup regularly — clearing browser data deletes it.
        </small>
      </div>
    </div>
  );
}

// Hasan
