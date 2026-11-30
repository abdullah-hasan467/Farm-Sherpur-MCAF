import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, CornerDownLeft, PawPrint, Plus } from "lucide-react";
import { useApp } from "./ctx";
import { allAnimals } from "./calc";
import { navFor, MOD_ICON } from "./nav";
import { roleNow } from "./apiMode";
import { MODS } from "../shared/modules";

export const openPalette = () => window.dispatchEvent(new Event("open-palette"));
const NO_ADD = ["animals", "events", "inquiries", "orders", "content", "advices"];

// Ctrl+K (or "/") search: jump to any page, start a new record, or open an animal's history
export default function Palette() {
  const { D, remote } = useApp(),
    go = useNavigate(),
    [open, setOpen] = useState(false),
    [q, setQ] = useState(""),
    [i, setI] = useState(0),
    inp = useRef(null);
  useEffect(() => {
    const o = () => {
        setQ("");
        setI(0);
        setOpen(true);
      },
      k = (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
          e.preventDefault();
          o();
        } else if (
          e.key === "/" &&
          !/input|textarea|select/i.test(document.activeElement?.tagName || "") &&
          !document.activeElement?.isContentEditable
        ) {
          e.preventDefault();
          o();
        }
      };
    window.addEventListener("open-palette", o);
    window.addEventListener("keydown", k);
    return () => {
      window.removeEventListener("open-palette", o);
      window.removeEventListener("keydown", k);
    };
  }, []);
  useEffect(() => {
    if (open) setTimeout(() => inp.current?.focus(), 30);
  }, [open]);
  const index = useMemo(
    () => [
      ...navFor(remote, roleNow()).flatMap((s) =>
        s.items.map((x) => ({ g: "Pages", label: x.label, sub: s.title, to: x.to, icon: x.icon })),
      ),
      ...MODS.filter((m) => !NO_ADD.includes(m.k)).map((m) => ({
        g: "Quick actions",
        label: "Add " + m.label,
        sub: "New record",
        to: `/admin/m/${m.k}?new=1`,
        icon: MOD_ICON[m.k] || Plus,
      })),
      ...allAnimals(D).map((a) => ({
        g: "Animals",
        label: String(a.tag || a.id || ""),
        sub: [a.type, a.breed, a.gender, a.health].filter(Boolean).join(" · "),
        to: "/admin/history/" + encodeURIComponent(a.tag || a.id || ""),
        icon: PawPrint,
      })),
    ],
    [D, remote],
  );
  const res = useMemo(() => {
    const t = q.trim().toLowerCase().split(/\s+/).filter(Boolean),
      cap = { Pages: 6, "Quick actions": 5, Animals: 8 };
    const hit = index
      .map((x) => {
        const h = (x.label + " " + x.sub).toLowerCase();
        return t.every((w) => h.includes(w))
          ? { ...x, s: x.label.toLowerCase().startsWith(t[0] || "") ? 0 : 1 }
          : null;
      })
      .filter(Boolean);
    const pick = (g) => hit.filter((x) => x.g === g).sort((a, b) => a.s - b.s).slice(0, t.length ? cap[g] : g === "Animals" ? 0 : 5);
    return ["Pages", "Quick actions", "Animals"].flatMap(pick);
  }, [q, index]);
  if (!open) return null;
  const pickRow = (r) => {
    if (!r) return;
    setOpen(false);
    go(r.to);
  };
  const key = (e) => {
    if (e.key === "Escape") setOpen(false);
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setI((x) => Math.min(x + 1, res.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setI((x) => Math.max(x - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      pickRow(res[i]);
    }
  };
  let last = "";
  return (
    <div className="pal-back" onMouseDown={() => setOpen(false)}>
      <div className="pal" role="dialog" aria-label="Search" onMouseDown={(e) => e.stopPropagation()}>
        <div className="pal-in">
          <Search size={18} />
          <input
            ref={inp}
            value={q}
            placeholder="Search pages, animals, or type “add sale”…"
            onChange={(e) => {
              setQ(e.target.value);
              setI(0);
            }}
            onKeyDown={key}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="pal-list">
          {res.map((r, n) => {
            const head = r.g !== last ? ((last = r.g), <div className="pal-g">{r.g}</div>) : null,
              Ic = r.icon;
            return (
              <div key={r.g + r.to + n}>
                {head}
                <button
                  className={"pal-i" + (n === i ? " on" : "")}
                  onMouseEnter={() => setI(n)}
                  onClick={() => pickRow(r)}
                >
                  <span className="pal-ic">{Ic && <Ic size={16} />}</span>
                  <span className="pal-t">
                    <b>{r.label}</b>
                    <small>{r.sub}</small>
                  </span>
                  {n === i && <CornerDownLeft size={14} />}
                </button>
              </div>
            );
          })}
          {!res.length && <p className="empty">Nothing found for “{q}”.</p>}
        </div>
        <div className="pal-foot">
          <span><kbd>↑</kbd> <kbd>↓</kbd> move</span>
          <span><kbd>Enter</kbd> open</span>
          <span><kbd>Ctrl</kbd> <kbd>K</kbd> or <kbd>/</kbd> to search anywhere</span>
        </div>
      </div>
    </div>
  );
}
