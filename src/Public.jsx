import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  Routes,
  Route,
  Link,
  NavLink,
  Outlet,
  useParams,
  useLocation,
} from "react-router-dom";

import {
  Sun,
  Moon,
  ShoppingCart,
  Menu,
  X,
  Phone,
  Mail,
  MapPin,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Megaphone,
  ArrowUp,
  Search,
} from "lucide-react";

import { publicData, db, uid } from "./db";
import { today } from "./calc";
import { isLocal, apiOn } from "./env";
import { fetchPublic } from "./apiMode";
import { toggleTheme } from "./ctx";
import { useInbox } from "./Inbox";
import { AdvicesPage, AdviceDetail } from "./Advices";

import cow from "./assets/cow.svg";
import goat from "./assets/goat.svg";
import milk from "./assets/milk.svg";
import beef from "./assets/beef.svg";
import mutton from "./assets/mutton.svg";
import fert from "./assets/fertilizer.svg";
import health from "./assets/health.svg";
import clean from "./assets/clean.svg";
import quality from "./assets/quality.svg";
import farm from "./assets/farm.svg";
import team from "./assets/team.svg";
import logoImg from "./assets/logo.svg";
import hero1 from "./assets/hero1.svg";
import hero2 from "./assets/hero2.svg";
import hero3 from "./assets/hero3.svg";
import person1 from "./assets/person1.svg";
import person2 from "./assets/person2.svg";
import person3 from "./assets/person3.svg";

const PC = createContext(),
  use = () => useContext(PC);

const has = (s, ...w) => w.some((x) => s.includes(x)),
  animalImg = (t) => (/goat|sheep/i.test(t || "") ? goat : cow);

const pic = (it) => {
  const t = ((it.title || "") + " " + (it.category || "")).toLowerCase();
  if (it.kind === "team")
    return [person1, person2, person3][
      [...String(it.id)].reduce((a, c) => a + c.charCodeAt(0), 0) % 3
    ];

  if (has(t, "milk", "dairy", "daily", "weekly", "monthly")) return milk;
  if (has(t, "beef")) return beef;
  if (has(t, "mutton", "meat")) return mutton;
  if (has(t, "fertili", "manure", "agro")) return fert;

  if (has(t, "health", "vaccin", "doctor")) return health;
  if (has(t, "hygiene", "clean")) return clean;
  if (has(t, "quality", "test")) return quality;
  if (has(t, "goat", "sheep")) return goat;
  if (has(t, "cattle", "cow", "livestock")) return cow;
  return farm;
};

const cut = (s, n = 110) => (s && s.length > n ? s.slice(0, n) + "…" : s || "");

async function submit(form, data) {
  if (apiOn) {
    const r = await fetch("/api/public/submit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ form, data }) });
    if (!r.ok) throw new Error("send");
    return (await r.json()).id;
  }
  if (isLocal) {
    const id = uid(form === "orders" ? "ORD-" : "Q-");

    if (form === "orders")
      await db.orders.put({
        rid: id,
        id,
        date: today(),
        status: "New",
        ...data,
      });
    else
      await db.inquiries.put({
        rid: id,
        id,
        date: today(),
        name: data.name || data.email || "",
        phone: data.phone || "",
        msg: `[${form}] ${data.subject ? data.subject + " — " : ""}${data.message || data.email || ""}`,
      });
    return id;
  }

  const r = await fetch("/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ "form-name": form, ...data }).toString(),
  });
  if (!r.ok) throw new Error("send");
  return "";
}

const Img = ({ it, cls }) => (
  <img className={cls} src={it.photos?.[0] || pic(it)} alt={it.title} />
);

function Count({ to }) {
  const [n, setN] = useState(0),
    ref = useRef();
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        io.disconnect();
        let s = null;
        const f = (t) => {
          s ??= t;
          const p = Math.min((t - s) / 1200, 1);
          setN(Math.round(to * p));
          p < 1 && requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      }
    });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [to]);
  return <span ref={ref}>{n.toLocaleString()}</span>;
}

function Lightbox({ img, onClose, children }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, []);

  return (
    <div className="lb" onClick={onClose}>
      <div className="lbox" onClick={(e) => e.stopPropagation()}>
        <button className="lbx" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>
        <img src={img || farm} alt="" />
        <div className="lbi">{children}</div>
      </div>
    </div>
  );
}

const Pill = ({ c }) =>
  c ? (
    <span className={"pill " + c.replace(/\W/g, "").toLowerCase()}>{c}</span>
  ) : null;

function Bar({ items }) {
  const [i, setI] = useState(0),
    [off, setOff] = useState(!!sessionStorage.barOff);

  useEffect(() => {
    if (items.length < 2) return;
    const t = setInterval(() => setI((x) => x + 1), 5000);
    return () => clearInterval(t);
  }, [items.length]);

  if (off || !items.length) return null;
  const a = items[i % items.length];

  return (
    <div className={"abar " + a.type}>
      <Megaphone size={15} />
      <span key={a.id} className="amsg">
        {a.text}
      </span>
      {items.length > 1 && (
        <em>
          {(i % items.length) + 1}/{items.length}
        </em>
      )}
      <button
        onClick={() => {
          sessionStorage.barOff = 1;
          setOff(true);
        }}
        aria-label="Close"
      >
        <X size={15} />
      </button>
    </div>
  );
}

function OrderForm({ items, compact }) {
  const { d, cart } = use(),
    total = items?.reduce((s, i) => s + i.price * i.qty, 0) || 0,
    [f, setF] = useState({
      name: "",
      phone: "",
      product: "Beef",
      qty: "",
      unit: "Kg",
      amount: "",
      delivery: "Courier",
      address: "",
      notes: "",
      website: "",
    }),
    [st, setSt] = useState(null),
    [busy, setBusy] = useState(false);

  const i = (k) => ({
    value: f[k],
    onChange: (e) => setF({ ...f, [k]: e.target.value }),
  });

  const go = async (e) => {
    e.preventDefault();
    if (f.website) return;
    setBusy(true);
    const { website, ...x } = f;

    const data = items
      ? {
          ...x,
          product: "Cart order",
          qty: items.reduce((s, i) => s + i.qty, 0),
          unit: "Item",
          amount: total || x.amount,
          notes:
            items.map((i) => `${i.qty} × ${i.title}`).join("; ") +
            (x.notes ? ". " + x.notes : ""),
        }
      : x;

    try {
      const id = await submit("orders", data);
      setSt({ ok: 1, id });
      items && cart.clear();
    } catch {
      setSt({ err: 1 });
    }
    setBusy(false);
  };

  if (st?.ok)
    return (
      <div className="card okbox">
        <h3>✅ Request received</h3>
        <p>
          {st.id && (
            <>
              Your order ID is <b>{st.id}</b>.{" "}
            </>
          )}
          Our team will contact you on <b>{f.phone}</b> to confirm price and
          delivery.
        </p>
        <button className="btn" onClick={() => setSt(null)}>
          New request
        </button>
      </div>
    );

  return (
    <form className={"card bform" + (compact ? " compact" : "")} onSubmit={go}>
      <h3>
        {items
          ? "Checkout — delivery details"
          : "Book an animal or request meat & milk"}
      </h3>
      <div className="g2">
        <input placeholder="Your name *" required {...i("name")} />
        <input placeholder="Phone *" required {...i("phone")} />
      </div>
      {!items && (
        <>
          <div className="g3">
            <select {...i("product")}>
              {[
                "Beef",
                "Mutton",
                "Goat Meat",
                "Fresh Milk",
                "Live Cattle",
                "Live Goat",
                "Other",
              ].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              step="any"
              placeholder="Quantity"
              {...i("qty")}
            />
            <select {...i("unit")}>
              {["Kg", "Litre", "Piece"].map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </div>
          <input
            type="number"
            min="0"
            placeholder={`Amount you wish to spend (${d.cur || "৳"}) — optional`}
            {...i("amount")}
          />
        </>
      )}
      {items && (
        <p className="sm">
          Order total:{" "}
          <b>{total ? d.cur + total.toLocaleString() : "to be confirmed"}</b>
        </p>
      )}
      <select {...i("delivery")}>
        <option>Courier</option>
        <option>Pickup from farm</option>
      </select>
      {f.delivery === "Courier" && (
        <textarea
          rows={2}
          required
          placeholder="Full courier address (house, road, area, district) *"
          {...i("address")}
        />
      )}
      <textarea
        rows={2}
        placeholder="Extra information (cut type, date needed, special request)"
        {...i("notes")}
      />
      <input style={{ display: "none" }} tabIndex={-1} {...i("website")} />
      {st?.err && (
        <small className="err">
          Could not send. Please try again or call us.
        </small>
      )}
      <button className="btn big" disabled={busy}>
        {busy ? "Sending…" : items ? "Place order" : "Send request"}
      </button>
      <small>
        No online payment — our team confirms price and delivery with you.
      </small>
    </form>
  );
}

function Showcase({ animals, grid }) {
  const [kind, setKind] = useState("All"),
    [cond, setCond] = useState("All"),
    [box, setBox] = useState(null),
    [pi, setPi] = useState(0);

  const kinds = ["All", ...new Set(animals.map((a) => a.type))],
    conds = [
      "All",
      ...new Set(animals.map((a) => a.condition).filter(Boolean)),
    ];

  const list = animals.filter(
      (a) =>
        (kind === "All" || a.type === kind) &&
        (cond === "All" || a.condition === cond),
    ),
    run = !grid && list.length >= 5,
    items = run ? [...list, ...list] : list;

  const card = (a, i) => (
    <div className="acard" key={a.tag + i}>
      <div
        className="aimg"
        onClick={() => {
          setBox(a);
          setPi(0);
        }}
      >
        <img
          src={a.photos[0] || animalImg(a.type)}
          alt={a.tag}
          loading="lazy"
        />
        <span className="tagb">{a.tag}</span>
      </div>
      <div className="ainfo">
        <b>
          {a.type} · {a.breed}
        </b>
        <small>{[a.gender, a.age].filter(Boolean).join(" · ")}</small>
        <Pill c={a.condition} />
      </div>
    </div>
  );

  return (
    <div>
      <div className="chips">
        {kinds.map((k) => (
          <button
            key={k}
            className={k === kind ? "on" : ""}
            onClick={() => setKind(k)}
          >
            {k}
          </button>
        ))}
        {conds.length > 2 && <span className="sep" />}
        {conds.length > 2 &&
          conds.map((k) => (
            <button
              key={k}
              className={k === cond ? "on" : ""}
              onClick={() => setCond(k)}
            >
              {k}
            </button>
          ))}
      </div>
      {list.length ? (
        <div className={run ? "marq" : ""}>
          <div
            className={"track" + (run ? " run" : "")}
            style={{ "--d": list.length * 4 + "s" }}
          >
            {items.map(card)}
          </div>
        </div>
      ) : (
        <p className="empty">No animals match this filter.</p>
      )}
      {box && (
        <Lightbox
          img={box.photos[pi] || animalImg(box.type)}
          onClose={() => setBox(null)}
        >
          {box.photos.length > 1 && (
            <span className="lbn">
              <button
                onClick={() =>
                  setPi((pi + box.photos.length - 1) % box.photos.length)
                }
              >
                <ChevronLeft size={18} />
              </button>
              <button onClick={() => setPi((pi + 1) % box.photos.length)}>
                <ChevronRight size={18} />
              </button>
            </span>
          )}
          <b>
            {box.type} · {box.breed}
          </b>
          <span>
            Tag {box.tag} · {[box.gender, box.age].filter(Boolean).join(" · ")}
          </span>
          <Pill c={box.condition} />
        </Lightbox>
      )}
    </div>
  );
}

const Head = ({ t, s }) => (
  <div className="sh rv">
    <h2>{t}</h2>
    {s && <p>{s}</p>}
  </div>
);

function Cards({ items, base, cta = "View details" }) {
  return (
    <div className="grid3">
      {items.map((it) => (
        <Link key={it.id} to={`/${base}/${it.id}`} className="card pc rv">
          <Img it={it} cls="pimg" />
          <div className="pb">
            <small>{(it.category || it.tagline || "").trim()}</small>
            <h4>{it.title}</h4>
            <p>{cut(it.text)}</p>
            <span className="more">{cta} →</span>
          </div>
        </Link>
      ))}
    </div>
  );
}

function Qty({ v, set }) {
  return (
    <div className="qtyb">
      <button
        type="button"
        onClick={() => set(Math.max(1, v - 1))}
        aria-label="Less"
      >
        −
      </button>
      <span>{v}</span>
      <button type="button" onClick={() => set(v + 1)} aria-label="More">
        +
      </button>
    </div>
  );
}

function AddBtn({ p, q = 1 }) {
  const { cart } = use(),
    [ok, setOk] = useState(false);
  return (
    <button
      className={"btn addc" + (ok ? " done" : "")}
      onClick={() => {
        cart.add(p, q);
        setOk(true);
        setTimeout(() => setOk(false), 1300);
      }}
    >
      <ShoppingCart size={15} />
      {ok ? "Added ✓" : "Add to cart"}
    </button>
  );
}

function ProductCard({ p }) {
  const { d } = use();
  return (
    <div className="card pc prod rv">
      <Link to={`/product/${p.id}`} className="pwrap">
        <Img it={p} cls="pimg" />
        {p.category && <span className="cat">{p.category}</span>}
      </Link>
       
      <div className="pb">
        <h4>
          <Link to={`/product/${p.id}`}>{p.title}</Link>
        </h4>
        <p>{cut(p.text, 80)}</p>
        <div className="pfoot">
          <div className="pp">
            <b>
              {p.price
                ? `${d.cur}${p.price.toLocaleString()}`
                : "Price on request"}
            </b>
            <small>{p.tagline}</small>
          </div>
          <AddBtn p={p} />
        </div>
      </div>
    </div>
  );
}

// Change these six paths to select your own local images from the public folder.
// Example: public/images/why/healthy-livestock.jpg -> /images/why/healthy-livestock.jpg
const WhyImages = [
  "/images/why/Milk.jpeg",
  "/images/why/Mlok.png",
  "/images/why/Team.jpeg",
  "/images/why/Sustanable.jpeg",
  "/images/why/Mutton.webp",
  "/images/why/Service.jpeg",
];

const Why = [
  [
    health,
    "Healthy Livestock",
    "Animals are monitored and cared for every day.",
  ],
  [
    quality,
    "Quality Products",
    "Milk and meat prepared with attention to hygiene.",
  ],
  [team, "Experienced Team", "A dedicated team behind every order."],
  [
    fert,
    "Sustainable Farming",
    "Responsible practices for the land and the herd.",
  ],
  [milk, "Fresh Production", "Delivered fresh by courier to your address."],
  [beef, "Honest Service", "Clear prices, confirmed before delivery."],
];

function Faq({ items }) {
  const [o, setO] = useState(0);
  return (
    <div className="faq">
      {items.map((f, i) => (
        <div key={f.id} className={"fq" + (o === i + 1 ? " open" : "")}>
          <button onClick={() => setO(o === i + 1 ? 0 : i + 1)}>
            {f.title}
            <ChevronDown size={18} />
          </button>
          <div>
            <p>{f.text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function Newsletter() {
  const { d } = use(),
    im = d.images?.news,
    [e, setE] = useState(""),
    [m, setM] = useState("");

  return (
    <section
      className="news"
      style={
        im
          ? {
              backgroundImage: `linear-gradient(rgba(18,61,39,.85),rgba(18,61,39,.8)),url(${im})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : undefined
      }
    >
      <div className="rv">
        <h2>Stay updated with our farm</h2>
        <p>Offers, fresh stock and farm news.</p>
        <form
          onSubmit={async (ev) => {
            ev.preventDefault();
            if (!/^\S+@\S+\.\S+$/.test(e))
              return setM("Please enter a valid email");
            try {
              await submit("newsletter", { email: e });
              setM("✅ Subscribed — thank you!");
              setE("");
            } catch {
              setM("Could not subscribe, try again");
            }
          }}
        >
          <input
            placeholder="Your email address"
            value={e}
            onChange={(x) => setE(x.target.value)}
          />
          <button className="btn">Subscribe</button>
        </form>
        {m && <small>{m}</small>}
      </div>
    </section>
  );
}

const by = (d, k) =>
  (d.content || [])
    .filter((c) => c.kind === k)
    .sort((a, b) => (a.sort || 0) - (b.sort || 0));

const Stats = ({ d }) => {
  const c = d.counts || {},
    tot = Object.values(c).reduce((a, b) => a + b, 0),
    S = [
      ["Animals on the farm", tot],
      ...Object.entries(c).map(([k, v]) => [k + "s", v]),
      ["Litres milk this month", Math.round(d.milkMonth || 0)],
    ].filter((x) => x[1] > 0);

  return S.length ? (
    <section className="stats2">
      <div className="wrap">
        {S.map(([l, v]) => (
          <div key={l} className="rv">
            <b>
              <Count to={v} />
            </b>
            <span>{l}</span>
          </div>
        ))}
      </div>
    </section>
  ) : null;
};

function Hero() {
  const { d } = use(),
    [i, setI] = useState(0),
    S = [
      [
        "Pure Quality, Healthy Livestock, Sustainable Farming.",
        "Fresh milk, quality beef and mutton, and healthy animals from " +
          d.farm.name +
          ".",
      ],
      [
        "Book your animal or request meat today.",
        "Tell us what you need — we confirm the price and deliver by courier.",
      ],
      [
        "Fresh milk, delivered.",
        "Daily, weekly or monthly — request your milk supply.",
      ],
    ];

  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % 3), 6000);
    return () => clearInterval(t);
  }, []);

  return (
    <section
      className="hero2"
      id="top"
      style={{
        backgroundImage: `linear-gradient(120deg,rgba(18,61,39,.86),rgba(31,107,67,.5)),url(${d.images?.["hero" + (i + 1)] || [hero1, hero2, hero3][i]})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      <div className="wrap hgrid">
        <div className="htext">
          <span className="tag">Cattle · Goat · Dairy · Meat</span>
          <h1 key={i} className="fade">
            {S[i][0]}
          </h1>
          <p key={"p" + i} className="fade">
            {S[i][1]}
          </p>
          {d.farm.location && (
            <span className="loc">
              <MapPin size={15} /> {d.farm.location}
            </span>
          )}
          <div className="cta">
            <Link className="btn big gold" to="/livestock">
              Explore Our Farm
            </Link>
            <Link className="btn big ghostw" to="/shop">
              Discover Products
            </Link>
          </div>
          <div className="dots">
            {S.map((_, k) => (
              <button
                key={k}
                className={k === i ? "on" : ""}
                onClick={() => setI(k)}
                aria-label={"Slide " + (k + 1)}
              />
            ))}
          </div>
        </div>
        <OrderForm compact />
      </div>
    </section>
  );
}

function Home() {
  const { d } = use(),
    sv = by(d, "service"),
    pr = by(d, "product"),
    tm = by(d, "team"),
    ts = by(d, "testimonial"),
    pl = by(d, "plan"),
    bl = by(d, "blog"),
    fq = by(d, "faq"),
    gl = by(d, "gallery");

  return (
    <>
      <Hero /> 
      <section className="wrap two">
        <div className="aboutimg rv">
          <img className="dimg" src={d.images?.about || farm} alt="" />
        </div>
        <div className="rv">
          <small className="eyebrow">About us</small>
          <h2>{d.farm.name}</h2>
          <p>
            {d.farm.about ||
              "A livestock and dairy farm focused on healthy animals, quality products and honest service."}
          </p>
          {d.farm.established && (
            <p>
              <b>Established:</b> {d.farm.established}
            </p>
          )}
          <Link className="btn" to="/about">
            Learn more
          </Link>
        </div>
      </section>
       
      {sv.length > 0 && (
        <section className="alt">
          <div className="wrap">
            <Head t="Our services" s="What we do every day" />
            <Cards items={sv.slice(0, 6)} base="service" />
          </div>
        </section>
      )}
       
      {pr.length > 0 && (
        <section>
          <div className="wrap">
            <Head t="Our products" s="Order meat, milk and livestock" />
            <div className="grid3">
              {pr.slice(0, 6).map((p) => (
                <ProductCard key={p.id} p={p} />
              ))}
            </div>
          </div>
        </section>
      )}
       
      {d.animals && (
        <section className="alt" id="livestock">
          <div className="wrap">
            <Head
              t="Our livestock"
              s="Meet the animals — filter by kind and condition"
            />
            <Showcase animals={d.animals} />
          </div>
        </section>
      )}
       
      <section>
        <div className="wrap">
          <Head t="Why choose us" />
          <div className="grid3">
            {Why.map(([im, t, x], i) => (
              <div key={t} className="card why rv">
                <img
                  className="whyimg"
                  src={WhyImages[i] || im}
                  alt={t}
                  loading="lazy"
                />
                <h4>{t}</h4>
                <p>{x}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
       <Stats d={d} /> 
      {tm.length > 0 && (
        <section>
          <div className="wrap">
            <Head t="Our team" />
            <Cards items={tm} base="team" cta="Profile" />
          </div>
        </section>
      )}
       
      {gl.length > 0 && (
        <section className="alt">
          <div className="wrap">
            <Head t="Gallery" />
            <GalleryGrid items={gl.slice(0, 8)} />
          </div>
        </section>
      )}
       
      {ts.length > 0 && (
        <section>
          <div className="wrap">
            <Head t="What customers say" />
            <div className="grid3">
              {ts.map((t) => (
                <div key={t.id} className="card why rv">
                  <p>“{t.text}”</p>
                  <b>{t.title}</b>
                  <small>
                    {t.tagline} {"★".repeat(t.rating || 0)}
                  </small>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
       
      {pl.length > 0 && (
        <section className="alt">
          <div className="wrap">
            <Head t="Milk subscriptions" />
            <div className="grid3">
              {pl.map((p) => (
                <div key={p.id} className="card plan rv">
                  <h4>{p.title}</h4>
                  <div className="price">
                    {p.price
                      ? d.cur + p.price.toLocaleString()
                      : "Ask for price"}
                    <small> {p.tagline}</small>
                  </div>
                  <ul>
                    {(p.text || "")
                      .split("\n")
                      .filter(Boolean)
                      .map((x) => (
                        <li key={x}>✓ {x}</li>
                      ))}
                  </ul>
                  <Link className="btn" to="/contact">
                    Subscribe
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
       
      {bl.length > 0 && (
        <section>
          <div className="wrap">
            <Head t="Latest from the farm" />
            <Cards items={bl.slice(0, 3)} base="blog" cta="Read more" />
          </div>
        </section>
      )}
       
      {fq.length > 0 && (
        <section className="alt">
          <div className="wrap narrow">
            <Head t="Frequently asked questions" />
            <Faq items={fq} />
          </div>
        </section>
      )}
       <Newsletter />
    </>
  );
}

function GalleryGrid({ items }) {
  const [box, setBox] = useState(null);
  return (
    <>
      <div className="gal">
        {items.map((g) => (
          <button key={g.id} className="gi rv" onClick={() => setBox(g)}>
            <Img it={g} />
            <span>{g.title}</span>
          </button>
        ))}
      </div>
      {box && (
        <Lightbox
          img={box.photos?.[0] || pic(box)}
          onClose={() => setBox(null)}
        >
          <b>{box.title}</b>
          <span>{box.category}</span>
        </Lightbox>
      )}
    </>
  );
}

const Page = ({ t, children, crumb }) => {
  const { d } = use(),
    im = d.images?.banner;
  return (
    <>
      <div
        className="pbanner"
        style={
          im
            ? {
                backgroundImage: `linear-gradient(rgba(18,61,39,.8),rgba(18,61,39,.7)),url(${im})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }
            : undefined
        }
      >
        <h1>{t}</h1>
        <small>
          <Link to="/">Home</Link> / {crumb || t}
        </small>
      </div>
      <div className="wrap pg">{children}</div>
    </>
  );
};

function Detail({ kind, base }) {
  const { d } = use(),
    { id } = useParams(),
    all = by(d, kind),
    it = all.find((x) => x.id === id);

  if (!it)
    return (
      <Page t="Not found">
        <p>
          This page is not available. <Link to="/">Back home</Link>
        </p>
      </Page>
    );

  return (
    <Page t={it.title} crumb={base}>
      <div className="two">
        <div>
          <img
            className="dimg"
            src={it.photos?.[0] || pic(it)}
            alt={it.title}
          />
        </div>
        <div>
          <small className="eyebrow">{it.category || it.tagline}</small>
          {it.price > 0 && (
            <h3>
              {d.cur}
              {it.price.toLocaleString()} <small>{it.tagline}</small>
            </h3>
          )}
          {(it.text || "").split("\n").map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          <div className="cta">
            {kind === "product" ? (
              <AddQty p={it} />
            ) : (
              <Link className="btn" to="/contact">
                Contact us
              </Link>
            )}
            <Link className="btn ghost" to="/">
              Book / request
            </Link>
          </div>
        </div>
      </div>
      {all.length > 1 && (
        <>
          <Head t="Related" />
          <Cards
            items={all.filter((x) => x.id !== id).slice(0, 3)}
            base={base}
          />
        </>
      )}
    </Page>
  );
}

function AddQty({ p }) {
  const [q, setQ] = useState(1);
  return (
    <div className="buyrow">
      <Qty v={q} set={setQ} />
      <AddBtn p={p} q={q} />
    </div>
  );
}

function Shop() {
  const { d } = use(),
    all = by(d, "product"),
    [q, setQ] = useState(""),
    [c, setC] = useState("All"),
    [s, setS] = useState("name"),
    cats = ["All", ...new Set(all.map((p) => p.category).filter(Boolean))];

  const list = all
    .filter(
      (p) =>
        (c === "All" || p.category === c) &&
        p.title.toLowerCase().includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      s === "name"
        ? a.title.localeCompare(b.title)
        : s === "low"
          ? a.price - b.price
          : b.price - a.price,
    );

  return (
    <Page t="Shop">
      <div className="row tools">
        <div className="search">
          <Search size={15} />
          <input
            placeholder="Search products"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select value={c} onChange={(e) => setC(e.target.value)}>
          {cats.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select value={s} onChange={(e) => setS(e.target.value)}>
          <option value="name">Name</option>
          <option value="low">Price: low → high</option>
          <option value="high">Price: high → low</option>
        </select>
      </div>
      <div className="grid3">
        {list.map((p) => (
          <ProductCard key={p.id} p={p} />
        ))}
      </div>
      {!list.length && <p className="empty">No products found.</p>}
    </Page>
  );
}

function Cart() {
  const { cart, d } = use(),
    tot = cart.items.reduce((s, i) => s + i.price * i.qty, 0);

  return (
    <Page t="Your cart">
      {cart.items.length ? (
        <div className="two">
          <div className="card">
            <table>
              <tbody>
                {cart.items.map((i) => (
                  <tr key={i.id}>
                    <td>{i.title}</td>
                    <td>{i.price ? d.cur + i.price : "on request"}</td>
                    <td>
                      <Qty v={i.qty} set={(q) => cart.set(i.id, q)} />
                    </td>
                    <td>
                      <button
                        className="ic"
                        onClick={() => cart.del(i.id)}
                        aria-label="Remove"
                      >
                        <X size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="tot">
              Subtotal:{" "}
              <b>{tot ? d.cur + tot.toLocaleString() : "to be confirmed"}</b>
            </p>
            <Link className="btn ghost" to="/shop">
              Continue shopping
            </Link>
          </div>
          <OrderForm items={cart.items} />
        </div>
      ) : (
        <div className="empty">
          <p>Your cart is empty.</p>
          <Link className="btn" to="/shop">
            Browse products
          </Link>
        </div>
      )}
    </Page>
  );
}

function Gallery() {
  const { d } = use(),
    g = by(d, "gallery"),
    an = (d.animals || [])
      .filter((a) => a.photos[0])
      .map((a) => ({
        id: a.tag,
        title: `${a.type} ${a.tag}`,
        category: "Livestock",
        photos: a.photos,
      })),
    all = [...g, ...an],
    cats = ["All", ...new Set(all.map((x) => x.category).filter(Boolean))],
    [c, setC] = useState("All");

  return (
    <Page t="Gallery">
      <div className="chips">
        {cats.map((k) => (
          <button
            key={k}
            className={k === c ? "on" : ""}
            onClick={() => setC(k)}
          >
            {k}
          </button>
        ))}
      </div>
      {all.length ? (
        <GalleryGrid
          items={all.filter((x) => c === "All" || x.category === c)}
        />
      ) : (
        <p className="empty">Photos coming soon.</p>
      )}
    </Page>
  );
}

function Contact() {
  const { d } = use(),
    ct = d.contact,
    [f, setF] = useState({
      name: "",
      email: "",
      phone: "",
      subject: "",
      message: "",
    }),
    [m, setM] = useState(""),
    i = (k) => ({
      value: f[k],
      onChange: (e) => setF({ ...f, [k]: e.target.value }),
    });

  return (
    <Page t="Contact us">
      <div className="two">
        <div>
          <h3>Get in touch</h3>
          {d.farm.location && (
            <p>
              <MapPin size={15} /> {d.farm.location}
            </p>
          )}
          {ct?.phone && (
            <p>
              <Phone size={15} /> {ct.phone}
            </p>
          )}
          {ct?.email && (
            <p>
              <Mail size={15} /> {ct.email}
            </p>
          )}
          {d.farm.hours && <p>Hours: {d.farm.hours}</p>}
          {d.farm.location && (
            <iframe
              title="map"
              className="map"
              loading="lazy"
              src={`https://www.google.com/maps?q=${encodeURIComponent(d.farm.location + ", Bangladesh")}&output=embed`}
            />
          )}
        </div>
        <form
          className="card bform"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await submit("contact", f);
              setM("✅ Message sent — thank you!");
              setF({
                name: "",
                email: "",
                phone: "",
                subject: "",
                message: "",
              });
            } catch {
              setM("Could not send. Please try again.");
            }
          }}
        >
          <h3>Send a message</h3>
          <input placeholder="Full name" required {...i("name")} />
          <input type="email" placeholder="Email" required {...i("email")} />
          <input placeholder="Phone" {...i("phone")} />
          <input placeholder="Subject" {...i("subject")} />
          <textarea rows={4} required placeholder="Message" {...i("message")} />
          <button className="btn big">Send message</button>
          {m && <small>{m}</small>}
        </form>
      </div>
    </Page>
  );
}

function Layout() {
  const { d, cart } = use(),
    inbox = useInbox().length,
    [open, setOpen] = useState(false),
    loc = useLocation(),
    [top, setTop] = useState(false),
    ct = d.contact;

  useEffect(() => {
    scrollTo(0, 0);
    setOpen(false);
  }, [loc.pathname]);

  useEffect(() => {
    const h = document.documentElement,
      f = () => {
        setTop(scrollY > 500);
        h.classList.toggle("scrolled", scrollY > 24);
        const m = h.scrollHeight - innerHeight;
        h.style.setProperty("--sp", m > 0 ? Math.min(1, scrollY / m).toFixed(3) : 0);
      };
    f();
    addEventListener("scroll", f, { passive: true });
    return () => {
      removeEventListener("scroll", f);
      h.classList.remove("scrolled");
    };
  }, []);

  useEffect(() => {
    const io = new IntersectionObserver(
      (es) =>
        es.forEach(
          (e) =>
            e.isIntersecting &&
            (e.target.classList.add("in"), io.unobserve(e.target)),
        ),
      { threshold: 0.1 },
    );
    const t = setTimeout(() => {
      // every card / heading / image block below the hero fades up as it scrolls into view (staggered)
      document
        .querySelectorAll(
          ".site main section:not(.hero2) :is(h2, .sub, .eyebrow, .card, .pc, .grid3 > *, .g4 > *, .two > *, .stat, .tm, figure, .gal > *, .foot2 > *)",
        )
        .forEach((n, i) => {
          if (n.classList.contains("rv") || n.classList.contains("in") || n.closest(".rv")) return;
          n.classList.add("rv");
          n.style.setProperty("--d", (i % 6) * 70 + "ms");
        });
      document.querySelectorAll(".rv:not(.in)").forEach((n) => io.observe(n));
    }, 60);
    return () => {
      clearTimeout(t);
      io.disconnect();
    };
  });

  const dark = document.documentElement.classList.contains("dark"),
    NAV = [
      ["Home", "/"],
      [
        "About",
        "/about",
        [
          ["About us", "/about"],
          ["Our team", "/team"],
        ],
      ],
      ["Services", "/services"],
      ["Livestock", "/livestock"],
      ["Gallery", "/gallery"],
      [
        "Shop",
        "/shop",
        [
          ["Shop", "/shop"],
          ["Cart", "/cart"],
        ],
      ],
      ["Projects", "/projects"],
      ["Blog", "/blog"],
      ["Advices", "/advices"],
    ];

  return (
    <div className="site">
      <Bar items={d.announcements || []} />
      {ct && (
        <div className="topbar">
          <div className="wrap">
            {ct.phone && (
              <span>
                <Phone size={13} /> {ct.phone}
              </span>
            )}
            {ct.email && (
              <span>
                <Mail size={13} /> {ct.email}
              </span>
            )}
          </div>
        </div>
      )}
      <header className="hdr">
        <div className="wrap hrow">
          <Link to="/" className="logo2">
            <img src={d.farm.logo || logoImg} alt="" />
            <b className="lname">{d.farm.name}</b>
          </Link>
             
          <nav className={open ? "open" : ""}>
            {NAV.map(([l, to, sub]) => (
              <div key={l} className="ni">
                <NavLink to={to} end={to === "/"}>
                  {l}
                  {sub && <ChevronDown size={13} />}
                </NavLink>
                {sub && (
                  <div className="dd">
                    {sub.map(([a, b]) => (
                      <Link key={a} to={b}>
                        {a}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <Link className="btn sm mob" to="/contact">
              Contact us
            </Link>
          </nav>
             
          <div className="tools2">
            <button onClick={toggleTheme} aria-label="Day / night">
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <Link to="/cart" className="cartb" aria-label="Cart">
              <ShoppingCart size={18} />
              {cart.count > 0 && <em>{cart.count}</em>}
            </Link>
            <Link className="btn sm gold" to="/admin">
              {isLocal ? "Admin" : "Admin login"}
              {inbox > 0 && ` (${inbox})`}
            </Link>
            <Link className="btn sm hide" to="/contact">
              Contact us
            </Link>
            <button
              className="burger"
              onClick={() => setOpen(!open)}
              aria-label="Menu"
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="foot">
        <div className="wrap fgrid">
          <div>
            <b className="fl">
              <img src={d.farm.logo || logoImg} alt="" /> {d.farm.name}
            </b>
            <p>{cut(d.farm.desc, 140)}</p>
          </div>
          <div>
            <h4>Quick links</h4>
            {[
              ["Home", "/"],
              ["About", "/about"],
              ["Services", "/services"],
              ["Products", "/shop"],
              ["Gallery", "/gallery"],
              ["Contact", "/contact"],
            ].map(([a, b]) => (
              <Link key={a} to={b}>
                {a}
              </Link>
            ))}
          </div>
             
          <div>
            <h4>Our services</h4>
            {by(d, "service")
              .slice(0, 5)
              .map((s) => (
                <Link key={s.id} to={"/service/" + s.id}>
                  {s.title}
                </Link>
              ))}
          </div>
          <div>
            <h4>Contact</h4>
            {d.farm.location && (
              <p>
                <MapPin size={14} /> {d.farm.location}
              </p>
            )}
            {ct?.phone && (
              <p>
                <Phone size={14} /> {ct.phone}
              </p>
            )}
            {ct?.email && (
              <p>
                <Mail size={14} /> {ct.email}
              </p>
            )}
            {d.farm.hours && <p>Hours: {d.farm.hours}</p>}
          </div>
        </div>
           
        <div className="fbot">
          © {new Date().getFullYear()} {d.farm.name}{" "}
          <>
            · <Link to="/admin">{isLocal ? "Admin" : "Admin login"}</Link>
          </>
        </div>
      </footer>
      {top && (
        <button
          className="totop"
          onClick={() => scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Back to top"
        >
          <ArrowUp size={18} />
        </button>
      )}
    </div>
  );
}

export default function Public() {
  const [d, setD] = useState(null),
    [items, setItems] = useState(() => {
      try {
        return JSON.parse(localStorage.cart) || [];
      } catch {
        return [];
      }
    });

  useEffect(() => {
    (apiOn ? fetchPublic() : isLocal ? publicData() : fetch("./public-data.json").then((r) => r.json()))
      .then(setD)
      .catch(() =>
        setD({ farm: { name: "Mahbuba Cattle & Agro Farm" }, content: [] }),
      );
  }, []);

  useEffect(() => {
    localStorage.cart = JSON.stringify(items);
  }, [items]);

  const cart = useMemo(
    () => ({
      items,
      count: items.reduce((s, i) => s + i.qty, 0),
      add: (p, q = 1) =>
        setItems((x) =>
          x.some((i) => i.id === p.id)
            ? x.map((i) => (i.id === p.id ? { ...i, qty: i.qty + q } : i))
            : [...x, { id: p.id, title: p.title, price: p.price || 0, qty: q }],
        ),
      set: (id, q) =>
        setItems((x) => x.map((i) => (i.id === id ? { ...i, qty: q } : i))),
      del: (id) => setItems((x) => x.filter((i) => i.id !== id)),
      clear: () => setItems([]),
    }),
    [items],
  );

  if (!d)
    return (
      <div className="spin">
        <i />
      </div>
    );

  const sv = by(d, "service"),
    tm = by(d, "team"),
    pj = by(d, "project"),
    bl = by(d, "blog");

  return (
    <PC.Provider value={{ d, cart }}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route
            path="about"
            element={
              <Page t="About us">
                <div className="two">
                  <img className="dimg" src={d.images?.about || farm} alt="" />
                  <div>
                    <h3>{d.farm.name}</h3>
                    <p>
                      {d.farm.about ||
                        "A livestock and dairy farm focused on healthy animals, quality products and honest service."}
                    </p>
                    {d.farm.established && (
                      <p>
                        <b>Established:</b> {d.farm.established}
                      </p>
                    )}
                  </div>
                </div>
                <Stats d={d} />
                {tm.length > 0 && (
                  <>
                    <Head t="Our team" />
                    <Cards items={tm} base="team" cta="Profile" />
                  </>
                )}
              </Page>
            }
          />
          <Route
            path="services"
            element={
              <Page t="Services">
                <Cards items={sv} base="service" />
              </Page>
            }
          />
          <Route
            path="service/:id"
            element={<Detail kind="service" base="service" />}
          />
          <Route
            path="team"
            element={
              <Page t="Our team">
                <Cards items={tm} base="team" cta="Profile" />
              </Page>
            }
          />
          <Route path="team/:id" element={<Detail kind="team" base="team" />} />
          <Route
            path="livestock"
            element={
              <Page t="Livestock">
                {d.animals ? (
                  <Showcase animals={d.animals} grid />
                ) : (
                  <p className="empty">Livestock list is not public.</p>
                )}
              </Page>
            }
          />
            <Route path="gallery" element={<Gallery />} />
          <Route path="shop" element={<Shop />} />
          <Route
            path="product/:id"
            element={<Detail kind="product" base="product" />}
          />
          <Route path="cart" element={<Cart />} />
          <Route
            path="projects"
            element={
              <Page t="Projects">
                {pj.length ? (
                  <Cards items={pj} base="project" />
                ) : (
                  <p className="empty">Projects coming soon.</p>
                )}
              </Page>
            }
          />
          <Route
            path="project/:id"
            element={<Detail kind="project" base="project" />}
          />
          <Route
            path="blog"
            element={
              <Page t="Blog">
                {bl.length ? (
                  <Cards items={bl} base="blog" cta="Read more" />
                ) : (
                  <p className="empty">No articles yet.</p>
                )}
              </Page>
            }
          />
          <Route path="blog/:id" element={<Detail kind="blog" base="blog" />} />
          <Route path="advices" element={<AdvicesPage d={d} Page={Page} />} />
          <Route
            path="advices/:id"
            element={<AdviceDetail d={d} Page={Page} />}
          />
            <Route path="contact" element={<Contact />} />
        </Route>
      </Routes>
    </PC.Provider>
  );
}

// Hasan
