import Dexie from "dexie";
import { db, publicData } from "./db";
import { MODS } from "../shared/modules";
import { restoreData } from "./io";
import { isLocal } from "./env";
const API = "/__farm/";
let ready = false,
  timer;
const put = (f, d) =>
  fetch(API + f, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(d),
  }).then((r) => {
    if (!r.ok) throw new Error(r.status);
  });
const say = (s) =>
  window.dispatchEvent(new CustomEvent("farm-sync", { detail: s }));
async function snap(d) {
  const sn = {
    tables: d.tables,
    lists: d.lists,
    settings: { ...d.settings, logo: "" },
  };
  let b = JSON.stringify(sn);
  if (b.length > 5e6) {
    for (const k of Object.keys(sn.tables))
      if (k !== "content")
        sn.tables[k] = sn.tables[k].map((r) =>
          r.photos ? { ...r, photos: [] } : r,
        );
    b = JSON.stringify(sn);
  }
  fetch(API + "snapshot", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: b,
  }).catch(() => {});
}
async function whole() {
  const d = {
    version: 1,
    rev: new Date().toISOString(),
    tables: {},
    lists: await db.lists.toArray(),
    settings: (await db.meta.get("settings"))?.v || {},
  };
  for (const m of MODS) d.tables[m.k] = await db[m.k].toArray();
  return d;
}
async function push() {
  const d = await whole();
  await put("db", d);
  localStorage.farmRev = d.rev;
  await put("public", await publicData());
  await put(
    "team",
    (await db.users.toArray()).map(({ u, role, salt, h }) => ({
      u,
      role,
      salt,
      h,
    })),
  );
  snap(d);
  say("saved");
}
// Project file (data/farm-data.json) is the source of truth on localhost: loaded at start, rewritten after every change.
export async function initSync() {
  if (!isLocal) return;
  try {
    const r = await fetch(API + "db");
    if (r.status === 200) {
      const d = await r.json(),
        has = (await Promise.all(MODS.map((m) => db[m.k].count()))).some(
          Boolean,
        );
      if (
        !has ||
        localStorage.farmRev === d.rev ||
        confirm(
          "The project file (VS Code) differs from the data stored in this browser.\n\nOK = load the project file\nCancel = keep browser data and overwrite the project file",
        )
      ) {
        await restoreData(d);
        localStorage.farmRev = d.rev;
        await put("public", await publicData());
        snap(d);
      } else await push();
    } else await push();
    ready = true;
    say("saved");
  } catch {
    say("error");
  }
  Dexie.on("storagemutated", () => {
    if (!ready) return;
    say("saving");
    clearTimeout(timer);
    timer = setTimeout(() => push().catch(() => say("error")), 600);
  });
}

//  Hasan
