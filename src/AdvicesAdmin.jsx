import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  X,
  ExternalLink,
  Film,
  Paperclip,
  Images,
  Link2,
  TriangleAlert,
  FileText,
  Save,
  Send,
} from "lucide-react";
import { useApp } from "./ctx";
import { isLocal, hostLocal } from "./env";
import { newId } from "./io";
import { today } from "./calc";
import { mod } from "../shared/modules";
import { LIMITS, EXT, extOf, goodUrl, goodPath, fmtSize } from "../shared/media";
import { HEALTH_CAT, AdviceArticle, embedOf, mUrl, dateText } from "./Advices";

// ─────────────── Advices manager (create · edit · publish · unpublish · delete) ───────────────
// Works in both admin modes: on this computer files are saved into ./public/advices/<id>/ through the local file bridge;
// on the hosted team portal the post is saved as a draft change (photos inline, video links) for the Super Admin to approve.
const MOD = mod("advices"),
  BR = "/__farm/",
  mid = () => "M" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
  baseOf = (n) => String(n).replace(/\.[^.]*$/, ""),
  mb = (n) => n / 1048576;
const FIELDS = {
  title: "",
  cat: "",
  summary: "",
  body: "",
  author: "",
  tags: "",
  medicines: "",
  symptoms: "",
  condition: "",
  notes: "",
  pubDate: "",
  live: false,
  upd: "",
};
const blank = () => ({ ...FIELDS, id: newId(MOD), media: [] });
const loadImg = (file) =>
  new Promise((res, rej) => {
    const u = URL.createObjectURL(file),
      i = new Image();
    i.onload = () => (URL.revokeObjectURL(u), res(i));
    i.onerror = () => (URL.revokeObjectURL(u), rej(new Error(`“${file.name}” could not be read as an image.`)));
    i.src = u;
  });
// Photos are resized + re-encoded in the browser before they are stored (fast pages, small files).
async function optimize(file, max, q) {
  const img = await loadImg(file),
    s = Math.min(1, max / Math.max(img.width, img.height)),
    c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * s));
  c.height = Math.max(1, Math.round(img.height * s));
  const x = c.getContext("2d");
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error("Image conversion failed"))), "image/jpeg", q),
  );
}
const toData = (blob) =>
  new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(new Error("Could not read the image"));
    r.readAsDataURL(blob);
  });
const upload = (dir, kind, blob, name, onP) =>
  new Promise((res, rej) => {
    const x = new XMLHttpRequest();
    x.open("POST", `${BR}media?kind=${kind}&dir=${encodeURIComponent(dir)}&name=${encodeURIComponent(name)}`);
    x.setRequestHeader("content-type", "application/octet-stream");
    x.upload.onprogress = (e) => e.lengthComputable && onP && onP(Math.round((e.loaded / e.total) * 100));
    x.onload = () => {
      let j = {};
      try {
        j = JSON.parse(x.responseText);
      } catch {}
      x.status >= 200 && x.status < 300 ? res(j) : rej(new Error(j.error || `Upload failed (${x.status})`));
    };
    x.onerror = () => rej(new Error("Upload failed — make sure the site is running with “npm run dev”."));
    x.send(blob);
  });
const dropFiles = (paths) => {
  const p = [...new Set(paths)].filter(goodPath);
  return p.length
    ? fetch(BR + "media-delete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ paths: p }),
      }).catch(() => {})
    : Promise.resolve();
};
const missing = (r) =>
  [!r.title?.trim() && "title", !r.cat?.trim() && "category", !r.summary?.trim() && "short description", !r.body?.trim() && "full content"].filter(Boolean);
const count = (r, k) => (r.media || []).filter((m) => (k === "video" ? m.k === "video" || m.k === "link" : m.k === k)).length;

export function Editor({ init, onClose, onSaved }) {
  const { api, lists, remote } = useApp(),
    [r, setR] = useState(init),
    [err, setErr] = useState(""),
    [work, setWork] = useState(null),
    [saving, setSaving] = useState(false),
    [adding, setAdding] = useState(false),
    [newCat, setNewCat] = useState(""),
    [link, setLink] = useState(""),
    [prev, setPrev] = useState(false),
    [drag, setDrag] = useState(false),
    fresh = useRef([]),
    gone = useRef([]),
    first = useRef(JSON.stringify(init)),
    up = isLocal && hostLocal, // real file uploads need the local file bridge
    wasLive = !!init.live,
    set = (k, v) => setR((x) => ({ ...x, [k]: v })),
    setMedia = (fn) => setR((x) => ({ ...x, media: fn(x.media || []) })),
    M = r.media || [],
    cats = [...new Set([...(lists.adviceCat || []), r.cat].filter(Boolean))],
    showHealth = r.cat === HEALTH_CAT || r.medicines || r.symptoms || r.condition || r.notes;
  const bad = (m) => setErr(m);
  const okFile = (kind, f) => {
    const ext = extOf(f.name),
      nm = { photo: "photo", video: "video", file: "attachment" }[kind];
    if (!EXT[kind].includes(ext)) return bad(`“${f.name}”: .${ext} is not allowed for a ${nm}. Allowed: ${EXT[kind].join(", ")}`), false;
    if (f.size > LIMITS[kind]) return bad(`“${f.name}” is ${mb(f.size).toFixed(1)} MB — the limit for a ${nm} is ${mb(LIMITS[kind])} MB.${kind === "video" ? " For bigger videos add a YouTube / Vimeo link instead." : ""}`), false;
    if (!f.size) return bad(`“${f.name}” is empty.`), false;
    return true;
  };
  async function makePhoto(f, id = mid()) {
    const b = baseOf(f.name).slice(0, 40) || "photo";
    if (!up) {
      let q = 0.72,
        d = await toData(await optimize(f, 1100, q));
      while (d.length > 600000 && q > 0.35) {
        q -= 0.1;
        d = await toData(await optimize(f, 1000, q));
      }
      if (d.length >= 900000) throw new Error(`“${f.name}” is too detailed to send from the team portal. Use a smaller photo.`);
      return { id, k: "photo", u: d, t: d, n: "", s: 0 };
    }
    const [main, thumb] = await Promise.all([optimize(f, 1600, 0.82), optimize(f, 520, 0.74)]),
      a = await upload(r.id, "photo", main, b + ".jpg");
    fresh.current.push(a.path);
    const t = await upload(r.id, "photo", thumb, b + "-thumb.jpg");
    fresh.current.push(t.path);
    return { id, k: "photo", u: a.path, t: t.path, n: "", s: a.size };
  }
  async function addPhotos(files) {
    setErr("");
    for (const f of [...files]) {
      if (!okFile("photo", f)) continue;
      if (!up && count(r, "photo") >= 6) {
        bad("From the team portal a post can have up to 6 photos.");
        break;
      }
      setWork({ msg: `Optimising ${f.name}…` });
      try {
        const it = await makePhoto(f);
        setMedia((m) => [...m, it]);
      } catch (e) {
        bad(e.message);
      }
    }
    setWork(null);
  }
  async function replacePhoto(it, f) {
    setErr("");
    if (!f || !okFile("photo", f)) return;
    setWork({ msg: `Replacing with ${f.name}…` });
    try {
      const nw = await makePhoto(f, it.id);
      gone.current.push(it.u, it.t);
      setMedia((m) => m.map((x) => (x.id === it.id ? { ...nw, n: x.n } : x)));
    } catch (e) {
      bad(e.message);
    }
    setWork(null);
  }
  async function addFiles(files, kind, replace) {
    setErr("");
    for (const f of [...files]) {
      if (!okFile(kind, f)) continue;
      setWork({ msg: `Uploading ${f.name}…`, pct: 0 });
      try {
        const a = await upload(r.id, kind, f, f.name, (pct) => setWork({ msg: `Uploading ${f.name}…`, pct }));
        fresh.current.push(a.path);
        if (replace) {
          gone.current.push(replace.u);
          setMedia((m) => m.map((x) => (x.id === replace.id ? { ...x, u: a.path, s: a.size, n: kind === "file" ? f.name : x.n } : x)));
        } else setMedia((m) => [...m, { id: mid(), k: kind, u: a.path, t: "", n: kind === "file" ? f.name : "", s: a.size }]);
      } catch (e) {
        bad(e.message);
      }
      if (replace) break;
    }
    setWork(null);
  }
  const addLink = () => {
    const u = link.trim();
    if (!goodUrl(u)) return bad("Enter the full video address, starting with https://");
    setErr("");
    setMedia((m) => [...m, { id: mid(), k: "link", u, t: "", n: "", s: 0 }]);
    setLink("");
  };
  const del = (it) => {
    if (goodPath(it.u)) gone.current.push(it.u, it.t);
    setMedia((m) => m.filter((x) => x.id !== it.id));
  };
  const move = (id, d) =>
    setMedia((m) => {
      const i = m.findIndex((x) => x.id === id);
      let j = i + d;
      while (j >= 0 && j < m.length && m[j].k !== m[i].k) j += d;
      if (j < 0 || j >= m.length) return m;
      const c = [...m];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });
  const cap = (id, v) => setMedia((m) => m.map((x) => (x.id === id ? { ...x, n: v.slice(0, 200) } : x)));
  const addCat = () => {
    const n = newCat.trim().slice(0, 40);
    if (!n) return;
    const ex = cats.find((c) => c.toLowerCase() === n.toLowerCase());
    if (!ex && api.setList) api.setList("adviceCat", [...(lists.adviceCat || []), n]);
    set("cat", ex || n);
    setNewCat("");
    setAdding(false);
  };
  async function save(publish) {
    setErr("");
    if (!r.title.trim()) return bad("Please enter a title.");
    if (publish) {
      const m = missing(r);
      if (m.length) return bad(`To publish, please fill in: ${m.join(", ")}.`);
    }
    if (M.some((x) => x.k === "link" && !goodUrl(x.u))) return bad("One of the video links is not a valid https:// address.");
    setSaving(true);
    try {
      const rec = {
        ...r,
        title: r.title.trim(),
        cat: r.cat.trim(),
        summary: r.summary.trim(),
        body: r.body.trim(),
        live: publish,
        pubDate: publish ? r.pubDate || today() : r.pubDate,
        upd: new Date().toISOString(),
        rid: r.id,
      };
      await api.put("advices", rec);
      if (up) {
        const used = new Set((rec.media || []).flatMap((x) => [x.u, x.t]));
        await dropFiles([...gone.current, ...fresh.current].filter((p) => !used.has(p)));
      }
      onSaved(rec, publish);
    } catch (e) {
      bad("Could not save: " + (e?.message || e));
    } finally {
      setSaving(false);
    }
  }
  const cancel = async () => {
    if (JSON.stringify(r) !== first.current && !confirm("Discard your changes?")) return;
    if (up) await dropFiles(fresh.current);
    onClose();
  };
  const L = (t, ch, wide, hint) => (
    <label className={wide ? "wide" : ""}>
      {t}
      {ch}
      {hint && <small className="hint">{hint}</small>}
    </label>
  );
  const photos = M.filter((x) => x.k === "photo"),
    vids = M.filter((x) => x.k === "video" || x.k === "link"),
    files = M.filter((x) => x.k === "file");
  return (
    <div className="adv-ed">
      <div className="row">
        <h2>{init.title ? "Edit advice" : "New advice"}</h2>
        <button className="btn ghost" onClick={cancel}>
          <ArrowLeft size={15} /> Back to list
        </button>
      </div>
      {err && (
        <div className="adv-msg err" role="alert">
          <TriangleAlert size={16} /> {err}
          <button className="ic" onClick={() => setErr("")} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      )}
      <div className="card form">
        <h4>Basic information</h4>
        <div className="grid adv-fields">
          {L(
            "Advice title *",
            <input value={r.title} maxLength={200} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Home care for mild fever in goats" />,
            true,
          )}
          {L(
            "Category *",
            <select
              value={adding ? "__new" : r.cat}
              onChange={(e) => (e.target.value === "__new" ? setAdding(true) : (setAdding(false), set("cat", e.target.value)))}
            >
              <option value="">Select a category…</option>
              {cats.map((c) => (
                <option key={c}>{c}</option>
              ))}
              <option value="__new">➕ Add new category…</option>
            </select>,
          )}
          {L("Author / contributor name", <input value={r.author} maxLength={120} onChange={(e) => set("author", e.target.value)} placeholder="Optional" />)}
          {adding && (
            <div className="wide adv-newcat">
              <input
                autoFocus
                value={newCat}
                maxLength={40}
                placeholder="New category name"
                onChange={(e) => setNewCat(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addCat())}
              />
              <button type="button" className="btn sm" onClick={addCat}>
                Add category
              </button>
              <button type="button" className="btn ghost sm" onClick={() => setAdding(false)}>
                Cancel
              </button>
              {remote && <small className="hint">Team portal: the new category is saved with this post (the Super Admin can add it to the list in Settings).</small>}
            </div>
          )}
          {L(
            "Short description * (shown on the advice card)",
            <textarea rows={3} maxLength={600} value={r.summary} onChange={(e) => set("summary", e.target.value)} />,
            true,
            `${r.summary.length}/600 — one or two sentences work best`,
          )}
          {L(
            "Full detailed content *",
            <textarea rows={12} value={r.body} maxLength={20000} onChange={(e) => set("body", e.target.value)} />,
            true,
            "Leave a blank line between paragraphs · “- ” starts a bullet · “1. ” a numbered list · “## ” a heading · **bold**",
          )}
          {L("Keywords (comma separated)", <input value={r.tags} maxLength={300} onChange={(e) => set("tags", e.target.value)} placeholder="fever, goat, home care" />, false, "Helps visitors find this advice")}
          {L("Publication date", <input type="date" max={today()} value={r.pubDate} onChange={(e) => set("pubDate", e.target.value)} />, false, "Leave empty to use today's date when you publish")}
        </div>
      </div>
      {showHealth && (
        <div className="card form adv-healthbox">
          <h4>Medicine &amp; Health details</h4>
          <p className="hint">
            Shown to visitors as information only. A medical disclaimer (“not a verified prescription — consult a qualified healthcare professional”) is added automatically.
          </p>
          <div className="grid adv-fields">
            {L("Medicine name(s)", <textarea rows={2} maxLength={600} value={r.medicines} onChange={(e) => set("medicines", e.target.value)} />, false, "Separate with commas")}
            {L("Symptoms", <textarea rows={2} maxLength={1200} value={r.symptoms} onChange={(e) => set("symptoms", e.target.value)} />, false, "Separate with commas or new lines")}
            {L("Medical condition / health topic", <input value={r.condition} maxLength={300} onChange={(e) => set("condition", e.target.value)} />)}
            {L("Additional notes / recommendations", <textarea rows={3} maxLength={3000} value={r.notes} onChange={(e) => set("notes", e.target.value)} />, true)}
          </div>
        </div>
      )}
      <div className="card form">
        <h4>
          <Images size={16} /> Photos <small className="hint">({photos.length}) — the first photo is the cover</small>
        </h4>
        <div
          className={"adv-drop" + (drag ? " on" : "")}
          onDragOver={(e) => (e.preventDefault(), setDrag(true))}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => (e.preventDefault(), setDrag(false), addPhotos(e.dataTransfer.files))}
        >
          <label className="btn sm">
            <Plus size={14} /> Add photos
            <input type="file" hidden multiple accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => (addPhotos(e.target.files), (e.target.value = ""))} />
          </label>
          <small className="hint">
            or drop images here · JPG, PNG, WEBP, GIF up to {mb(LIMITS.photo)} MB each — automatically resized for fast loading{!up ? " (team portal: up to 6 photos)" : ""}
          </small>
        </div>
        <div className="adv-mgrid">
          {photos.map((p, i) => (
            <div className="adv-mi" key={p.id}>
              <img src={mUrl(p.t || p.u)} alt="" loading="lazy" />
              {i === 0 && <em>Cover</em>}
              <input placeholder="Caption (optional)" value={p.n} onChange={(e) => cap(p.id, e.target.value)} maxLength={200} />
              <div className="adv-mb">
                <button type="button" className="ic" title="Move earlier" onClick={() => move(p.id, -1)}>
                  <ArrowLeft size={15} />
                </button>
                <button type="button" className="ic" title="Move later" onClick={() => move(p.id, 1)}>
                  <ArrowRight size={15} />
                </button>
                <label className="ic" title="Replace this photo">
                  <RefreshCw size={15} />
                  <input type="file" hidden accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => (replacePhoto(p, e.target.files[0]), (e.target.value = ""))} />
                </label>
                <button type="button" className="ic" title="Remove" onClick={() => del(p)}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="card form">
        <h4>
          <Film size={16} /> Videos <small className="hint">({vids.length}) — upload a file or add a YouTube / Vimeo / direct link</small>
        </h4>
        <div className="adv-add">
          {up ? (
            <label className="btn sm">
              <Plus size={14} /> Upload video
              <input type="file" hidden multiple accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.m4v,.mov" onChange={(e) => (addFiles(e.target.files, "video"), (e.target.value = ""))} />
            </label>
          ) : (
            <small className="hint">Video uploads are available in the local Super Admin app — from the team portal add a video link.</small>
          )}
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addLink())} />
          <button type="button" className="btn ghost sm" onClick={addLink}>
            <Link2 size={14} /> Add link
          </button>
        </div>
        {up && (
          <small className="hint">
            MP4 / WEBM / MOV up to {mb(LIMITS.video)} MB. For larger videos use a link.
          </small>
        )}
        <div className="adv-vlist">
          {vids.map((v) => {
            const e = v.k === "video" ? { t: "video", src: mUrl(v.u) } : embedOf(v.u);
            return (
              <div className="adv-vi" key={v.id}>
                <div className="adv-vprev">
                  {e.t === "iframe" ? (
                    <iframe src={e.src} title="Video preview" loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
                  ) : e.t === "video" ? (
                    <video controls preload="metadata" src={e.src} />
                  ) : (
                    <a href={e.src} target="_blank" rel="noopener noreferrer">
                      <ExternalLink size={14} /> Open link
                    </a>
                  )}
                </div>
                <div className="adv-vinfo">
                  <input placeholder="Title (optional)" value={v.n} onChange={(e2) => cap(v.id, e2.target.value)} maxLength={200} />
                  {v.k === "link" ? (
                    <input value={v.u} onChange={(e2) => setMedia((m) => m.map((x) => (x.id === v.id ? { ...x, u: e2.target.value } : x)))} aria-label="Video address" />
                  ) : (
                    <small className="hint">
                      Uploaded file · {fmtSize(v.s)}
                    </small>
                  )}
                  <div className="adv-mb">
                    <button type="button" className="ic" title="Move up" onClick={() => move(v.id, -1)}>
                      <ArrowLeft size={15} />
                    </button>
                    <button type="button" className="ic" title="Move down" onClick={() => move(v.id, 1)}>
                      <ArrowRight size={15} />
                    </button>
                    {v.k === "video" && up && (
                      <label className="ic" title="Replace this video">
                        <RefreshCw size={15} />
                        <input type="file" hidden accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.m4v,.mov" onChange={(e2) => (e2.target.files[0] && addFiles([e2.target.files[0]], "video", v), (e2.target.value = ""))} />
                      </label>
                    )}
                    <button type="button" className="ic" title="Remove" onClick={() => del(v)}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="card form">
        <h4>
          <Paperclip size={16} /> Supporting documents &amp; attachments <small className="hint">({files.length})</small>
        </h4>
        {up ? (
          <>
            <label className="btn sm">
              <Plus size={14} /> Add attachments
              <input type="file" hidden multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.rtf,.odt,.ods" onChange={(e) => (addFiles(e.target.files, "file"), (e.target.value = ""))} />
            </label>
            <small className="hint">
              {" "}
              PDF, Word, Excel, PowerPoint, TXT, CSV, RTF, ODT/ODS up to {mb(LIMITS.file)} MB each.
            </small>
          </>
        ) : (
          <small className="hint">Attachments can be added in the local Super Admin app.</small>
        )}
        <ul className="adv-flist">
          {files.map((f) => (
            <li key={f.id}>
              <FileText size={18} />
              <input value={f.n} onChange={(e) => cap(f.id, e.target.value)} aria-label="Attachment name" maxLength={200} />
              <small className="hint">
                {extOf(f.u).toUpperCase()} {fmtSize(f.s)}
              </small>
              {up && (
                <label className="ic" title="Replace this file">
                  <RefreshCw size={15} />
                  <input type="file" hidden accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.rtf,.odt,.ods" onChange={(e) => (e.target.files[0] && addFiles([e.target.files[0]], "file", f), (e.target.value = ""))} />
                </label>
              )}
              <button type="button" className="ic" title="Remove" onClick={() => del(f)}>
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      </div>
      {work && (
        <div className="adv-work" role="status">
          <i className="adv-spin" /> {work.msg}
          {work.pct != null && (
            <span className="adv-bar2">
              <b style={{ width: work.pct + "%" }} />
            </span>
          )}
        </div>
      )}
      <div className="adv-actions">
        <button className="btn ghost" onClick={() => setPrev(true)} disabled={!!work}>
          <Eye size={15} /> Preview
        </button>
        <button className="btn ghost" onClick={() => save(false)} disabled={saving || !!work}>
          <Save size={15} /> {wasLive ? "Unpublish & save as draft" : "Save draft"}
        </button>
        <button className="btn" onClick={() => save(true)} disabled={saving || !!work}>
          <Send size={15} /> {saving ? "Saving…" : wasLive ? "Save & keep published" : "Publish"}
        </button>
      </div>
      {prev && (
        <div className="modal adv-prevmodal" onClick={() => setPrev(false)}>
          <div className="card adv-prevbox site" onClick={(e) => e.stopPropagation()}>
            <div className="row">
              <b>Preview — exactly as visitors will see it</b>
              <button className="btn ghost sm" onClick={() => setPrev(false)}>
                Close preview
              </button>
            </div>
            <h1 className="adv-ptitle">{r.title || "Untitled advice"}</h1>
            <AdviceArticle a={{ ...r, pubDate: r.pubDate || today(), upd: r.upd }} />
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdvicesAdmin() {
  const { T, api, remote, drafts } = useApp(),
    [edit, setEdit] = useState(null),
    [msg, setMsg] = useState(null),
    [q, setQ] = useState(""),
    [st, setSt] = useState("all"),
    [busy, setBusy] = useState(""),
    rows = useMemo(
      () =>
        (T.advices || [])
          .filter(
            (a) =>
              (st === "all" || (st === "live") === !!a.live) &&
              (!q.trim() || [a.title, a.cat, a.author, a.tags, a.medicines, a.symptoms].join(" ").toLowerCase().includes(q.trim().toLowerCase())),
          )
          .sort((a, b) => (b.upd || "").localeCompare(a.upd || "")),
      [T.advices, q, st],
    );
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 7000);
    return () => clearTimeout(t);
  }, [msg]);
  const ok = (s) => setMsg({ t: "ok", s }),
    no = (s) => setMsg({ t: "err", s });
  const toggle = async (a) => {
    if (!a.live) {
      const m = missing(a);
      if (m.length) return no(`Open “${a.title || "this advice"}” and fill in: ${m.join(", ")} before publishing.`);
    }
    setBusy(a.id);
    try {
      await api.put("advices", { ...a, live: !a.live, pubDate: !a.live ? a.pubDate || today() : a.pubDate, upd: new Date().toISOString(), rid: a.id });
      ok(a.live ? `“${a.title}” is unpublished — hidden from visitors.` : `“${a.title}” is published${remote ? " as a draft change — send it for approval in Review & send." : " and now visible on the public Advices page."}`);
    } catch (e) {
      no("Could not update: " + (e?.message || e));
    }
    setBusy("");
  };
  const remove = async (a) => {
    if (!confirm(`Delete “${a.title || a.id}” permanently?\n\nIts photos, videos and attachments will be removed too. This cannot be undone.`)) return;
    setBusy(a.id);
    try {
      await api.del("advices", a);
      if (isLocal && !remote) await fetch(BR + "media-purge", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ dir: a.id }) }).catch(() => {});
      ok(`“${a.title || a.id}” was deleted${remote ? " (draft change — send it for approval in Review & send)." : "."}`);
    } catch (e) {
      no("Could not delete: " + (e?.message || e));
    }
    setBusy("");
  };
  if (edit)
    return (
      <Editor
        key={edit.id}
        init={edit}
        onClose={() => setEdit(null)}
        onSaved={(rec, pub) => {
          setEdit(null);
          ok(
            remote
              ? `Saved as a draft change — open “Review & send” to submit it for approval${pub ? " (it will be published once approved)" : ""}.`
              : pub
                ? `“${rec.title}” is published — it is now live on the public Advices page.`
                : `“${rec.title}” was saved as a draft and is hidden from visitors.`,
          );
        }}
      />
    );
  return (
    <div>
      <div className="row">
        <h2>Advices</h2>
        <div className="row">
          <Link className="btn ghost" to="/advices" target="_blank">
            <ExternalLink size={15} /> Open public Advices page
          </Link>
          <button className="btn" onClick={() => setEdit(blank())}>
            <Plus size={15} /> New advice
          </button>
        </div>
      </div>
      <p className="hint">
        Publish helpful information, recommendations and experiences for visitors. Published posts appear on the public{" "}
        <b>Advices</b> page; drafts and unpublished posts stay hidden.
        {remote ? " You are on the team portal: your changes are saved as drafts — use “Review & send” to submit them for approval." : ""}
      </p>
      {msg && (
        <div className={"adv-msg " + msg.t} role="status">
          {msg.s}
          <button className="ic" onClick={() => setMsg(null)} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      )}
      <div className="row tools">
        <div className="search">
          <input placeholder="Search advices" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select value={st} onChange={(e) => setSt(e.target.value)}>
          <option value="all">All ({(T.advices || []).length})</option>
          <option value="live">Published ({(T.advices || []).filter((a) => a.live).length})</option>
          <option value="draft">Drafts ({(T.advices || []).filter((a) => !a.live).length})</option>
        </select>
      </div>
      <div className="card scroll">
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Category</th>
              <th>Status</th>
              <th>Date</th>
              <th>Media</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.rid || a.id}>
                <td>
                  <b>{a.title || "(untitled)"}</b>
                  {a.author && <small className="hint"> · {a.author}</small>}
                </td>
                <td>{a.cat || "—"}</td>
                <td>
                  <span className={"adv-st " + (a.live ? "live" : "draft")}>{a.live ? "Published" : "Draft"}</span>
                  {remote && drafts?.["advices:" + (a.rid || a.id)] && <small className="hint"> · unsent change</small>}
                </td>
                <td>{a.pubDate ? dateText(a.pubDate) : "—"}</td>
                <td>
                  <small>
                    {count(a, "photo")} photo · {count(a, "video")} video · {count(a, "file")} file
                  </small>
                </td>
                <td className="act">
                  <button className="ic" title="Edit" onClick={() => setEdit({ ...FIELDS, ...a, media: Array.isArray(a.media) ? a.media : [] })}>
                    <Pencil size={15} />
                  </button>
                  <button className="ic" title={a.live ? "Unpublish" : "Publish"} disabled={busy === a.id} onClick={() => toggle(a)}>
                    {a.live ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                  <button className="ic" title="Delete" disabled={busy === a.id} onClick={() => remove(a)}>
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td className="empty" colSpan={6}>
                  {(T.advices || []).length ? "No advice matches your search." : "No advice yet — click “New advice” to publish the first one."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
