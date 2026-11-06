import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  Search,
  Calendar,
  Download,
  X,
  ChevronLeft,
  ChevronRight,
  TriangleAlert,
  User,
  Pill,
  Stethoscope,
  Paperclip,
  Images,
  Film,
  FileText,
  ExternalLink,
  ArrowLeft,
} from "lucide-react";
import { goodPath, goodUrl, goodData, extOf, fmtSize } from "../shared/media";
import healthImg from "./assets/health.svg";
import farmImg from "./assets/farm.svg";

// ───────────────────────── Public "Advices" section ─────────────────────────
// Everything on these pages comes from d.advices (published posts only — see publicData() in db.jsx).
export const HEALTH_CAT = "Medicine & Health";
export const DISCLAIMER =
  "This information is shared for general educational purposes only. It is not a verified medical prescription, diagnosis or treatment plan. Please consult a qualified doctor, veterinarian or other healthcare professional before taking any medicine or following any treatment suggestion, and never delay or ignore professional advice because of something you read here.";
const PER = 9;

export const isHealth = (a) =>
  !!a && (a.cat === HEALTH_CAT || !!(a.medicines || a.symptoms || a.condition));
// Only relative file paths created by the site, inline images, or http(s) links are ever used as src / href.
export const mUrl = (u) =>
  goodPath(u) ? encodeURI(u) : goodData(u) || goodUrl(u) ? u : "";
export const mediaOf = (a) => {
  const m = Array.isArray(a?.media) ? a.media : [];
  return {
    photos: m.filter((x) => x.k === "photo" && mUrl(x.u)),
    videos: m.filter((x) => (x.k === "video" || x.k === "link") && mUrl(x.u)),
    files: m.filter((x) => x.k === "file" && mUrl(x.u)),
  };
};
export const parts = (s) =>
  String(s || "")
    .split(/[\n,;،]+/)
    .map((x) => x.trim())
    .filter(Boolean);
export const dateText = (d) => {
  if (!d) return "";
  const x = new Date(d + "T00:00:00");
  return isNaN(x)
    ? d
    : x.toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
};
const cut = (s, n = 140) => {
  s = String(s || "")
    .replace(/\s+/g, " ")
    .trim();
  return s.length > n ? s.slice(0, n).trimEnd() + "…" : s;
};
const idOf = (s, re) => {
  const m = re.exec(s);
  return m ? m[1] : "";
};
// Turns a pasted video address into something we can safely play / embed.
export function embedOf(u) {
  try {
    const x = new URL(u),
      h = x.hostname.replace(/^www\./, "");
    const yt = (id) =>
      /^[\w-]{6,20}$/.test(id || "")
        ? {
            t: "iframe",
            src: "https://www.youtube-nocookie.com/embed/" + id,
          }
        : null;
    if (h === "youtu.be") {
      const r = yt(x.pathname.slice(1).split("/")[0]);
      if (r) return r;
    }
    if (h.endsWith("youtube.com")) {
      const r = yt(
        x.searchParams.get("v") ||
          idOf(x.pathname, /^\/(?:embed|shorts|live)\/([\w-]+)/),
      );
      if (r) return r;
    }
    if (h === "vimeo.com" || h === "player.vimeo.com") {
      const id = idOf(x.pathname, /(\d{6,})/);
      if (id)
        return { t: "iframe", src: "https://player.vimeo.com/video/" + id };
    }
    if (/\.(mp4|webm|m4v|ogv)$/i.test(x.pathname))
      return { t: "video", src: u };
  } catch {}
  return { t: "link", src: u };
}

// Plain text → safe formatted content (no HTML is ever injected).
//   blank line = new paragraph · "- item" = bullet list · "1. item" = numbered list · "## Heading" · **bold**
export function RichText({ text }) {
  const inline = (s) =>
    s
      .split(/(\*\*[^*]+\*\*)/g)
      .map((p, i) =>
        /^\*\*[^*]+\*\*$/.test(p) ? (
          <strong key={i}>{p.slice(2, -2)}</strong>
        ) : (
          p
        ),
      );
  const blocks = String(text || "")
    .replace(/\r/g, "")
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  const LI = /^\s*([-•*]|\d+[.)])\s+/;
  return (
    <>
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => LI.test(l))) {
          const ListTag = /^\s*\d+[.)]/.test(lines[0]) ? "ol" : "ul";
          return (
            <ListTag key={i} className="adv-list">
              {lines.map((l, j) => (
                <li key={j}>{inline(l.replace(LI, ""))}</li>
              ))}
            </ListTag>
          );
        }
        if (lines.length === 1 && /^#{1,3}\s+/.test(b))
          return <h3 key={i}>{inline(b.replace(/^#{1,3}\s+/, ""))}</h3>;
        return (
          <p key={i}>
            {lines.map((l, j) => (
              <span key={j}>
                {j > 0 && <br />}
                {inline(l)}
              </span>
            ))}
          </p>
        );
      })}
    </>
  );
}

// ───────────────────────────── search & filters ─────────────────────────────
const norm = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const WEIGHT = {
  title: 6,
  tags: 5,
  medicines: 5,
  symptoms: 4,
  condition: 4,
  cat: 3,
  summary: 2,
  notes: 1,
  author: 1,
  body: 1,
};
const SCOPES = {
  all: Object.keys(WEIGHT),
  title: ["title"],
  tags: ["tags"],
  medicines: ["medicines"],
  symptoms: ["symptoms", "condition"],
  cat: ["cat"],
};
const HIT = {
  tags: "Keywords",
  medicines: "Medicine",
  symptoms: "Symptoms",
  condition: "Health topic",
};
// Every word typed must be found (in any searched field); results are ranked by where the words were found.
export function searchAdvices(list, q, scope = "all") {
  const toks = norm(q).split(/\s+/).filter(Boolean),
    keys = SCOPES[scope] || SCOPES.all;
  if (!toks.length) return list.map((a) => ({ a, score: 0, hits: [] }));
  const out = [];
  for (const a of list) {
    const hay = keys.map((k) => [k, norm(a[k])]);
    let score = 0;
    const hits = new Set();
    let ok = true;
    for (const t of toks) {
      const f = hay.filter(([, v]) => v.includes(t));
      if (!f.length) {
        ok = false;
        break;
      }
      score += Math.max(...f.map(([k]) => WEIGHT[k]));
      f.forEach(([k]) => HIT[k] && hits.add(HIT[k]));
    }
    if (ok) out.push({ a, score, hits: [...hits] });
  }
  return out.sort(
    (x, y) =>
      y.score - x.score || (y.a.pubDate || "").localeCompare(x.a.pubDate || ""),
  );
}
const ymd = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function inWhen(a, when, from, to) {
  const d = a.pubDate || "";
  if (when === "any" || !when) return true;
  if (when === "custom") return (!from || d >= from) && (!to || d <= to);
  const days = { w7: 7, m30: 30, y1: 365 }[when];
  return !days || d >= ymd(new Date(Date.now() - days * 864e5));
}

// ──────────────────────────────── cards ────────────────────────────────
export function AdviceCard({ a, hits = [] }) {
  const m = mediaOf(a),
    cover = m.photos[0],
    src = cover ? mUrl(cover.t || cover.u) : isHealth(a) ? healthImg : farmImg;
  return (
    <Link to={"/advices/" + a.id} className="card pc adv-card">
      <div className="adv-thumb">
        <img
          className="pimg"
          src={src}
          alt={cover?.n || a.title}
          loading="lazy"
          decoding="async"
        />
        {a.cat && <span className="adv-cat">{a.cat}</span>}
      </div>
      <div className="pb">
        <small className="adv-date">
          <Calendar size={12} /> {dateText(a.pubDate) || "—"}
          {a.author && (
            <>
              {" "}
              · <User size={12} /> {a.author}
            </>
          )}
        </small>
        <h4>{a.title}</h4>
        <p>{cut(a.summary || a.body)}</p>
        {hits.length > 0 && (
          <div className="adv-hits">
            {hits.map((h) => (
              <span key={h}>Matches {h.toLowerCase()}</span>
            ))}
          </div>
        )}
        <div className="adv-icons">
          {m.photos.length > 0 && (
            <span>
              <Images size={13} /> {m.photos.length}
            </span>
          )}
          {m.videos.length > 0 && (
            <span>
              <Film size={13} /> {m.videos.length}
            </span>
          )}
          {m.files.length > 0 && (
            <span>
              <Paperclip size={13} /> {m.files.length}
            </span>
          )}
          {isHealth(a) && <span className="adv-info">Informational only</span>}
        </div>
        <span className="more">Read advice →</span>
      </div>
    </Link>
  );
}

// ───────────────────────────── list page ─────────────────────────────
export function AdvicesPage({ d, Page }) {
  const all = d.advices || [],
    [sp, setSp] = useSearchParams(),
    [shown, setShown] = useState(PER),
    q = sp.get("q") || "",
    cat = sp.get("cat") || "",
    when = sp.get("when") || "any",
    from = sp.get("from") || "",
    to = sp.get("to") || "",
    scope = sp.get("in") || "all";
  const set = (patch) => {
    const n = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(patch)) v ? n.set(k, v) : n.delete(k);
    setSp(n, { replace: true });
    setShown(PER);
  };
  const cats = useMemo(() => {
    const c = {};
    all.forEach((a) => a.cat && (c[a.cat] = (c[a.cat] || 0) + 1));
    return Object.entries(c).sort(
      (x, y) =>
        (x[0] === HEALTH_CAT ? -1 : y[0] === HEALTH_CAT ? 1 : 0) ||
        x[0].localeCompare(y[0]),
    );
  }, [all]);
  const res = useMemo(
    () =>
      searchAdvices(
        all.filter((a) => (!cat || a.cat === cat) && inWhen(a, when, from, to)),
        q,
        scope,
      ),
    [all, q, cat, when, from, to, scope],
  );
  const active = q || cat || when !== "any" || scope !== "all";
  return (
    <Page t="Advices">
      <p className="adv-intro">
        Helpful information, recommendations and experiences shared by our team
        — health tips, food and nutrition, lifestyle, education and more.
      </p>
      <div className="adv-bar">
        <div className="adv-search">
          <Search size={16} />
          <input
            type="search"
            aria-label="Search advices"
            placeholder="Search title, keyword, medicine or symptom…"
            value={q}
            onChange={(e) => set({ q: e.target.value })}
          />
        </div>
        <select
          aria-label="Search in"
          value={scope}
          onChange={(e) =>
            set({ in: e.target.value === "all" ? "" : e.target.value })
          }
        >
          <option value="all">Search everywhere</option>
          <option value="title">Title only</option>
          <option value="tags">Keywords only</option>
          <option value="medicines">Medicine name</option>
          <option value="symptoms">Symptoms</option>
          <option value="cat">Category</option>
        </select>
        <select
          aria-label="Publication date"
          value={when}
          onChange={(e) =>
            set({
              when: e.target.value === "any" ? "" : e.target.value,
              from: "",
              to: "",
            })
          }
        >
          <option value="any">Any date</option>
          <option value="w7">Last 7 days</option>
          <option value="m30">Last 30 days</option>
          <option value="y1">Last 12 months</option>
          <option value="custom">Custom range…</option>
        </select>
        {when === "custom" && (
          <>
            <input
              type="date"
              aria-label="From date"
              value={from}
              max={to || undefined}
              onChange={(e) => set({ from: e.target.value })}
            />
            <input
              type="date"
              aria-label="To date"
              value={to}
              min={from || undefined}
              onChange={(e) => set({ to: e.target.value })}
            />
          </>
        )}
        {active && (
          <button
            className="btn ghost sm"
            onClick={() => {
              setSp({}, { replace: true });
              setShown(PER);
            }}
          >
            Clear
          </button>
        )}
      </div>
      {cats.length > 0 && (
        <div className="chips adv-chips">
          <button className={!cat ? "on" : ""} onClick={() => set({ cat: "" })}>
            All ({all.length})
          </button>
          {cats.map(([k, n]) => (
            <button
              key={k}
              className={cat === k ? "on" : ""}
              onClick={() => set({ cat: k })}
            >
              {k} ({n})
            </button>
          ))}
        </div>
      )}
      {all.length > 0 && (
        <p className="adv-count" role="status">
          {res.length === 0
            ? "No advice found"
            : `${res.length} advice${res.length === 1 ? "" : "s"} ${active ? "found" : "published"}`}
        </p>
      )}
      {res.length > 0 && (
        <div className="grid3 adv-grid">
          {res.slice(0, shown).map(({ a, hits }) => (
            <AdviceCard key={a.id} a={a} hits={q ? hits : []} />
          ))}
        </div>
      )}
      {res.length > shown && (
        <div className="adv-more">
          <button className="btn" onClick={() => setShown(shown + PER)}>
            Load more ({res.length - shown} more)
          </button>
        </div>
      )}
      {!res.length && (
        <div className="adv-empty">
          {all.length ? (
            <>
              <p>
                <b>No matching advice found.</b>
              </p>
              <p>
                Try different words, another category or date range, or clear
                the filters.
              </p>
              <button
                className="btn ghost"
                onClick={() => {
                  setSp({}, { replace: true });
                  setShown(PER);
                }}
              >
                Clear search &amp; filters
              </button>
            </>
          ) : (
            <p>No advice has been published yet. Please check back soon.</p>
          )}
        </div>
      )}
      {all.some(isHealth) && (
        <p className="adv-foot">
          <TriangleAlert size={14} /> Health-related advice is informational
          only — it is not a medical prescription. Always consult a qualified
          healthcare professional.
        </p>
      )}
    </Page>
  );
}

// ───────────────────────── gallery + full-screen viewer ─────────────────────────
function Viewer({ photos, start, onClose }) {
  const [i, setI] = useState(start),
    touch = useRef(null),
    n = photos.length,
    go = (s) => setI((x) => (x + s + n) % n);
  useEffect(() => {
    const k = (e) =>
      e.key === "Escape"
        ? onClose()
        : e.key === "ArrowLeft"
          ? go(-1)
          : e.key === "ArrowRight" && go(1);
    addEventListener("keydown", k);
    const o = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", k);
      document.body.style.overflow = o;
    };
  }, [n]);
  const p = photos[i];
  return (
    <div
      className="adv-viewer"
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
      onClick={onClose}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - (touch.current ?? 0);
        if (touch.current !== null && Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touch.current = null;
      }}
    >
      <button className="adv-vx" onClick={onClose} aria-label="Close">
        <X size={22} />
      </button>
      {n > 1 && (
        <button
          className="adv-vp"
          onClick={(e) => {
            e.stopPropagation();
            go(-1);
          }}
          aria-label="Previous photo"
        >
          <ChevronLeft size={26} />
        </button>
      )}
      <figure onClick={(e) => e.stopPropagation()}>
        <img src={mUrl(p.u)} alt={p.n || ""} />
        <figcaption>
          {p.n && <b>{p.n} · </b>}
          {i + 1} / {n}
        </figcaption>
      </figure>
      {n > 1 && (
        <button
          className="adv-vn"
          onClick={(e) => {
            e.stopPropagation();
            go(1);
          }}
          aria-label="Next photo"
        >
          <ChevronRight size={26} />
        </button>
      )}
    </div>
  );
}
export function PhotoGallery({ photos }) {
  const [at, setAt] = useState(-1);
  if (!photos.length) return null;
  return (
    <section className="adv-sec" aria-label="Photos">
      <h3>
        <Images size={18} /> Photos
      </h3>
      <div className="adv-gal">
        {photos.map((p, i) => (
          <button
            key={p.id + i}
            className="adv-gi"
            onClick={() => setAt(i)}
            aria-label={`Open photo ${i + 1}${p.n ? ": " + p.n : ""}`}
          >
            <img
              src={mUrl(p.t || p.u)}
              alt={p.n || ""}
              loading="lazy"
              decoding="async"
            />
            {p.n && <span>{p.n}</span>}
          </button>
        ))}
      </div>
      {at >= 0 && (
        <Viewer photos={photos} start={at} onClose={() => setAt(-1)} />
      )}
    </section>
  );
}
export function VideoPlayer({ v }) {
  const url = mUrl(v.u);
  const e = v.k === "video" ? { t: "video", src: url } : embedOf(url);
  return (
    <figure className="adv-video">
      {e.t === "iframe" ? (
        <div className="adv-frame">
          <iframe
            src={e.src}
            title={v.n || "Video"}
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      ) : e.t === "video" ? (
        <video controls preload="metadata" playsInline src={e.src}>
          Your browser cannot play this video.
        </video>
      ) : (
        <a
          className="btn ghost"
          href={e.src}
          target="_blank"
          rel="noopener noreferrer"
        >
          <ExternalLink size={15} /> Watch video
        </a>
      )}
      {v.n && <figcaption>{v.n}</figcaption>}
    </figure>
  );
}
export function FileList({ files }) {
  if (!files.length) return null;
  return (
    <section className="adv-sec" aria-label="Attachments">
      <h3>
        <Paperclip size={18} /> Attachments
      </h3>
      <ul className="adv-files">
        {files.map((f, i) => {
          const nm =
            f.n ||
            decodeURIComponent(String(f.u).split("/").pop()).replace(
              /^[a-z0-9]+-/,
              "",
            );
          return (
            <li key={f.id + i}>
              <a
                href={mUrl(f.u)}
                target="_blank"
                rel="noopener noreferrer"
                download
              >
                <FileText size={18} />
                <span>
                  <b>{nm}</b>
                  <small>
                    {extOf(f.u).toUpperCase()}
                    {f.s ? " · " + fmtSize(f.s) : ""}
                  </small>
                </span>
                <Download size={16} />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ───────────────────────────── full article ─────────────────────────────
// Used by the public details page AND by the admin "Preview" so both always look identical.
export function AdviceArticle({ a, related = [] }) {
  const m = mediaOf(a),
    health = isHealth(a),
    meds = parts(a.medicines),
    sym = parts(a.symptoms),
    updated = (a.upd || "").slice(0, 10);
  return (
    <article className="adv-article">
      <Link to="/advices" className="adv-back">
        <ArrowLeft size={15} /> All advices
      </Link>
      <div className="adv-meta">
        {a.cat && (
          <Link
            className="adv-cat inline"
            to={"/advices?cat=" + encodeURIComponent(a.cat)}
          >
            {a.cat}
          </Link>
        )}
        {a.pubDate && (
          <span>
            <Calendar size={14} /> Published {dateText(a.pubDate)}
          </span>
        )}
        {updated && updated > (a.pubDate || "") && (
          <span>Updated {dateText(updated)}</span>
        )}
        {a.author && (
          <span>
            <User size={14} /> By {a.author}
          </span>
        )}
      </div>
      {a.summary && <p className="adv-lead">{a.summary}</p>}
      {health && (
        <aside className="adv-disc" role="note">
          {/* <div className="adv-disc-head">
            <TriangleAlert size={20} />
            <b>Medical disclaimer</b>
          </div> */}
          <p>{DISCLAIMER}</p>
        </aside>
      )}
      {m.photos.length > 0 && (
        <img
          className="adv-hero"
          src={mUrl(m.photos[0].u)}
          alt={m.photos[0].n || a.title}
          decoding="async"
        />
      )}
      {health &&
        (a.condition || meds.length > 0 || sym.length > 0 || a.notes) && (
          <section className="adv-health">
            <h3>
              <Stethoscope size={18} /> Health information
            </h3>
            <dl>
              {a.condition && (
                <>
                  <dt>Medical condition / health topic</dt>
                  <dd>{a.condition}</dd>
                </>
              )}
              {meds.length > 0 && (
                <>
                  <dt>
                    <Pill size={14} /> Medicine name(s)
                  </dt>
                  <dd>
                    <span className="adv-chipset">
                      {meds.map((x, i) => (
                        <span key={i}>{x}</span>
                      ))}
                    </span>
                  </dd>
                </>
              )}
              {sym.length > 0 && (
                <>
                  <dt>Symptoms</dt>
                  <dd>
                    <ul className="adv-list">
                      {sym.map((x, i) => (
                        <li key={i}>{x}</li>
                      ))}
                    </ul>
                  </dd>
                </>
              )}
              {a.notes && (
                <>
                  <dt>Additional notes &amp; recommendations</dt>
                  <dd>
                    <RichText text={a.notes} />
                  </dd>
                </>
              )}
            </dl>
          </section>
        )}
      <div className="adv-body">
        <RichText text={a.body} />
      </div>
      <PhotoGallery photos={m.photos} />
      {m.videos.length > 0 && (
        <section className="adv-sec" aria-label="Videos">
          <h3>
            <Film size={18} /> Videos
          </h3>
          <div className="adv-videos">
            {m.videos.map((v, i) => (
              <VideoPlayer key={v.id + i} v={v} />
            ))}
          </div>
        </section>
      )}
      <FileList files={m.files} />
      {a.tags && (
        <div className="adv-tags">
          {parts(a.tags).map((t, i) => (
            <Link
              key={i}
              to={"/advices?q=" + encodeURIComponent(t) + "&in=tags"}
            >
              #{t}
            </Link>
          ))}
        </div>
      )}
      {related.length > 0 && (
        <section className="adv-sec">
          <h3>More advice</h3>
          <div className="grid3 adv-grid">
            {related.map((r) => (
              <AdviceCard key={r.id} a={r} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}

export function AdviceDetail({ d, Page }) {
  const { id } = useParams(),
    all = d.advices || [],
    a = all.find((x) => x.id === id);
  if (!a)
    return (
      <Page t="Advice not found" crumb="Advices">
        <p>
          This advice is not available — it may have been unpublished or
          removed. <Link to="/advices">Back to all advices</Link>
        </p>
      </Page>
    );
  const rel = all.filter((x) => x.id !== a.id && x.cat === a.cat).slice(0, 3);
  return (
    <Page t={a.title} crumb="Advices">
      <AdviceArticle a={a} related={rel} />
    </Page>
  );
}
