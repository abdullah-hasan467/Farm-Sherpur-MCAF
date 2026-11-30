// Keeps the pages in step with each other. Every rule runs AFTER a record is saved (or deleted) on one page and
// updates the matching record on another page, so nothing has to be typed twice.
//   Weight & Growth  → animal weight (latest weighing)            [and back: a new weight typed on an animal adds a weight record]
//   Health & Treatment → animal health status (latest treatment)
//   Breeding & Reproduction → Goat / Cattle mating, buck, pregnancy status, kidding / calving   [and back: a mating typed on a goat adds a breeding record]
// Old values that get replaced are kept in the Animal History Log (see historyCore.trackChanges).
import { same, num, today } from "./calc";
import { trackChanges } from "./historyCore";

const MODS_A = ["goats", "cattle", "animals"];
const find = (T, tag) => {
  if (!tag) return null;
  for (const m of MODS_A) {
    const r = (T[m] || []).find((x) => same(x.tag, tag) || same(x.id, tag));
    if (r) return { m, r };
  }
  return null;
};
const newer = (a, b) => (a.date || "") >= (b.date || "");
const latest = (rows, ok) => rows.filter(ok).sort((x, y) => String(y.date || "").localeCompare(String(x.date || "")))[0];

async function patchAnimal(api, T, hit, patch, notes, why) {
  const after = { ...hit.r, ...patch };
  if (Object.keys(patch).every((k) => String(after[k] ?? "") === String(hit.r[k] ?? ""))) return;
  await api.put(hit.m, after);
  try {
    await trackChanges(api, T, hit.m, hit.r, after);
  } catch {}
  notes.push(`${hit.r.tag || hit.r.id}: ${why}`);
}

// rows of a module with `rec` merged in (T still holds the state from before the save)
const withRec = (T, k, rec, gone) => [...(T[k] || []).filter((x) => x.rid !== rec.rid), ...(gone ? [] : [rec])];

export async function syncAfterSave(api, T, modKey, rec, before) {
  const notes = [];
  try {
    if (modKey === "weights") {
      const tag = rec.tag || rec.animalId,
        hit = find(T, tag),
        L = latest(withRec(T, "weights", rec), (w) => same(w.tag || w.animalId, tag) && w.weight !== "" && w.weight != null);
      if (hit && L) await patchAnimal(api, T, hit, { weight: num(L.weight) }, notes, `weight updated to ${num(L.weight)} kg`);
    }
    if (modKey === "health") {
      const tag = rec.tag || rec.animalId,
        hit = find(T, tag),
        L = latest(withRec(T, "health", rec), (h) => same(h.tag || h.animalId, tag) && h.status);
      if (hit && L) await patchAnimal(api, T, hit, { health: L.status }, notes, `health status set to ${L.status}`);
    }
    if (modKey === "breeding" && rec.female) {
      const hit = find(T, rec.female);
      if (hit) {
        const g = hit.r,
          patch = {};
        if (rec.date && (!g.mating || rec.date >= g.mating) && (hit.m === "goats" || hit.m === "cattle")) {
          patch.mating = rec.date;
          if (rec.male) patch[hit.m === "goats" ? "buck" : "bull"] = rec.male;
          if (hit.m === "goats" && g.actual && rec.date > g.actual && !rec.actual) {
            patch.actual = "";
            patch.kids = "";
            patch.mk = "";
            patch.fk = "";
          }
          if (hit.m === "cattle") patch.expCalve = rec.expected || "";
        }
        if (rec.conf && (!["goats", "cattle"].includes(hit.m) || !g.mating || !rec.date || rec.date >= g.mating)) {
          patch.breeding = rec.conf;
          if (hit.m === "goats") patch.status = rec.conf;
        }
        if (rec.actual) {
          if (hit.m === "goats") {
            patch.actual = rec.actual;
            if (rec.offspring !== "" && rec.offspring != null) patch.kids = num(rec.offspring);
          }
          if (hit.m === "cattle") patch.calved = rec.actual;
        }
        if (Object.keys(patch).length) await patchAnimal(api, T, hit, patch, notes, "breeding details updated");
      }
    }
    // an animal's own record → other pages
    if (MODS_A.includes(modKey) && before) {
      const tag = rec.tag || rec.id;
      // weight typed on the animal → a Weight & Growth record
      if (rec.weight !== "" && rec.weight != null && num(rec.weight) !== num(before.weight)) {
        const have = (T.weights || []).some((w) => same(w.tag || w.animalId, tag) && w.date === today() && num(w.weight) === num(rec.weight));
        if (!have) {
          const id = "WT-" + Date.now().toString(36).toUpperCase().slice(-6);
          await api.put("weights", { id, rid: id, animalId: rec.id || tag, tag, date: today(), weight: num(rec.weight), notes: "Added automatically from the animal record" });
          notes.push(`Weight & Growth: ${num(rec.weight)} kg recorded for ${tag}`);
        }
      }
    }
    if ((modKey === "goats" || modKey === "cattle") && rec.mating) {
      const tag = rec.tag || rec.id,
        mine = (T.breeding || []).filter((b) => same(b.female, rec.id) || same(b.female, tag)),
        ex = mine.find((b) => b.date === rec.mating);
      if (!ex) {
        const id = "BR-" + Date.now().toString(36).toUpperCase().slice(-6);
        await api.put("breeding", { id, rid: id, female: rec.id || tag, male: rec.buck || rec.bull || "", date: rec.mating, method: "", conf: rec.status || rec.breeding || "", confDate: "", expected: rec.expCalve || "", actual: rec.actual || rec.calved || "", offspring: rec.kids ?? "", result: "", notes: "Added automatically from " + (modKey === "goats" ? "Goat" : "Cattle") + " Management" });
        notes.push(`Breeding & Reproduction: mating ${rec.mating} recorded for ${tag}`);
      } else if (((rec.status || rec.breeding) && ex.conf !== (rec.status || rec.breeding)) || ((rec.actual || rec.calved) && ex.actual !== (rec.actual || rec.calved))) {
        await api.put("breeding", { ...ex, conf: rec.status || rec.breeding || ex.conf, actual: rec.actual || rec.calved || ex.actual, offspring: rec.kids ?? ex.offspring, male: ex.male || rec.buck || rec.bull || "" });
        notes.push(`Breeding & Reproduction: record for ${tag} updated`);
      }
    }
  } catch (e) {
    console.warn("sync", e);
  }
  return notes;
}

// after a record is deleted: recalculate what depended on it
export async function syncAfterDelete(api, T, modKey, rec) {
  const notes = [];
  try {
    const tag = rec.tag || rec.animalId,
      hit = find(T, tag);
    if (modKey === "weights" && hit) {
      const L = latest(withRec(T, "weights", rec, true), (w) => same(w.tag || w.animalId, tag) && w.weight !== "" && w.weight != null);
      if (L) await patchAnimal(api, T, hit, { weight: num(L.weight) }, notes, `weight back to ${num(L.weight)} kg`);
    }
    if (modKey === "health" && hit) {
      const L = latest(withRec(T, "health", rec, true), (h) => same(h.tag || h.animalId, tag) && h.status);
      if (L) await patchAnimal(api, T, hit, { health: L.status }, notes, `health status back to ${L.status}`);
    }
  } catch (e) {
    console.warn("sync", e);
  }
  return notes;
}
