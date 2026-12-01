import Dexie from "dexie";
import { MODS } from "../shared/modules";
import { num, today, mdiff, allAnimals } from "./calc";
import { cleanMedia } from "../shared/media";
export const db = new Dexie("mcaf-erp");
const T0 = Object.fromEntries(
  MODS.filter((m) => !["orders", "content", "advices"].includes(m.k)).map((m) => [
    m.k,
    "rid",
  ]),
);
db.version(1).stores({ meta: "k", users: "u", lists: "k", ...T0 });
db.version(2).stores({
  meta: "k",
  users: "u",
  lists: "k",
  ...Object.fromEntries(
    MODS.filter((m) => m.k !== "advices").map((m) => [m.k, "rid"]),
  ),
});
// v3: adds the Advices table (existing data is kept)
db.version(3).stores({
  meta: "k",
  users: "u",
  lists: "k",
  ...Object.fromEntries(MODS.map((m) => [m.k, "rid"])),
});
// v4: adds the Animal History Log table (every mating, miscarriage, kidding… is kept; existing data is kept)
db.version(4).stores({
  meta: "k",
  users: "u",
  lists: "k",
  ...Object.fromEntries(MODS.map((m) => [m.k, "rid"])),
});
export const DEF = {
  name: "MAHBUBA CATTLE AND AGRO FARM",
  location: "Shonnashir Chor",
  contact: "",
  email: "",
  title: "Mahbuba Cattle & Agro Farm",
  desc: "Cattle, goat and dairy farm.",
  about: "",
  products: "Live cattle\nGoats\nFresh milk",
  established: "",
  currency: "৳",
  primary: "#1f6b43",
  accent: "#c9a227",
  dark: false,
  logo: "",
  lastBackup: "",
  announcements: [],
  images: {},
  font: "Poppins",
  headFont: "Poppins",
  fontScale: 100,
  themeSame: true,
  themeAdmin: {},
  themeSite: {},
  textColor: "",
  sideText: "",
  hours: "",
  pub: { counts: 1, animals: 1, milk: 1, products: 1, about: 1, contact: 0 },
};
export const uid = (p) =>
  (p || "ID-") +
  Date.now().toString(36).toUpperCase() +
  Math.random().toString(36).slice(2, 5).toUpperCase();
export const saveSettings = async (patch) => {
  const c = (await db.meta.get("settings"))?.v || {};
  await db.meta.put({ k: "settings", v: { ...c, ...patch } });
};
// Public data-access layer: ONLY whitelisted, admin-approved fields ever leave this function.
const ageText = (dob) => {
  if (!dob) return "";
  const m = mdiff(dob, today());
  return m < 12
    ? `${m} mo`
    : `${Math.floor(m / 12)} yr${m % 12 ? ` ${m % 12} mo` : ""}`;
};
export async function publicData() {
  const S = { ...DEF, ...((await db.meta.get("settings"))?.v || {}) },
    p = { ...DEF.pub, ...(S.pub || {}) };
  const goats = await db.goats.toArray(),
    br = await db.breeding.toArray(),
    A = allAnimals({
      animals: await db.animals.toArray(),
      goats,
      cattle: await db.cattle.toArray(),
    }).filter((a) => !["Deceased", "Died"].includes(a.health));
  const preg = (a) =>
    a.breeding === "Pregnant" ||
    goats.some(
      (g) => g.tag === a.tag && g.status === "Pregnant" && !g.actual,
    ) ||
    br.some((b) => b.female === a.id && b.conf === "Pregnant" && !b.actual);
  const cond = (a) =>
    preg(a)
      ? "Pregnant"
      : ["Healthy", "Recovered"].includes(a.health)
        ? "Healthy"
        : a.health
          ? "Under care"
          : "";
  const out = {
    cur: S.currency,
    images: S.images || {},
    theme: {
      primary: S.primary,
      accent: S.accent,
      font: S.font,
      headFont: S.headFont,
      fontScale: S.fontScale,
      dark: S.dark,
      textColor: S.textColor || "",
      sideText: S.sideText || "",
      themeSite: S.themeSite || {},
    },
    farm: {
      hours: S.hours,
      name: S.name,
      location: S.location,
      desc: S.desc,
      logo: S.logo,
      established: S.established,
      about: p.about ? S.about : "",
    },
  };
  out.announcements = (S.announcements || [])
    .filter((a) => a.active && a.text && (!a.until || a.until >= today()))
    .map((a) => ({ id: a.id, text: a.text, type: a.type || "info" }));
  out.content = (await db.content.toArray())
    .filter((c) => c.live)
    .map(({ rid, ...c }) => c);
  // Advices: ONLY published posts, ONLY whitelisted fields, media re-validated (unpublished / deleted posts never leave this function)
  out.advices = (await db.advices.toArray())
    .filter((a) => a.live && a.title && (!a.pubDate || a.pubDate <= today()))
    .map((a) => ({
      id: a.id,
      title: a.title,
      cat: a.cat || "",
      summary: a.summary || "",
      body: a.body || "",
      author: a.author || "",
      tags: a.tags || "",
      medicines: a.medicines || "",
      symptoms: a.symptoms || "",
      condition: a.condition || "",
      notes: a.notes || "",
      pubDate: a.pubDate || "",
      upd: a.upd || "",
      media: cleanMedia(a.media),
    }))
    .sort(
      (a, b) =>
        (b.pubDate || "").localeCompare(a.pubDate || "") ||
        (b.upd || "").localeCompare(a.upd || ""),
    );
  if (p.counts) {
    const c = {};
    A.forEach((a) => (c[a.type] = (c[a.type] || 0) + 1));
    out.counts = c;
    out.breeds = [...new Set(A.map((a) => a.breed).filter(Boolean))];
  }
  if (p.animals)
    out.animals = A.filter((a) => a.pub).map((a) => ({
      tag: a.tag,
      type: a.type,
      breed: a.breed,
      gender: a.gender,
      age: ageText(a.dob),
      condition: cond(a),
      photos: (a.photos || []).slice(0, 3),
    }));
  if (p.milk) {
    const mo = today().slice(0, 7);
    out.milkMonth = (await db.milk.toArray())
      .filter((m) => (m.date || "").startsWith(mo))
      .reduce((s, m) => s + num(m.am) + num(m.pm), 0);
  }
  if (p.products) out.products = (S.products || "").split("\n").filter(Boolean);
  if (p.contact) out.contact = { phone: S.contact, email: S.email };
  return out;
}

//  Hasan
