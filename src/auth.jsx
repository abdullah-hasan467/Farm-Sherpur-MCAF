import { db } from "./db";
import { SEEDS } from "./seed";
const enc = new TextEncoder(),
  b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))),
  ub = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function hash(pw, salt) {
  const k = await crypto.subtle.importKey(
    "raw",
    enc.encode(pw),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return b64(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" },
      k,
      256,
    ),
  );
}
export async function ensureSeed() {
  for (const s of SEEDS) {
    const r = await db.users.get(s.u);
    if (!r) await db.users.put(s);
    else if (r.role !== s.role) await db.users.put({ ...r, role: s.role });
  }
}
export async function login(u, pw) {
  const r = await db.users.get(u);
  if (!r || (await hash(pw, ub(r.salt))) !== r.h) return false;
  sessionStorage.setItem(
    "sess",
    JSON.stringify({ u, role: r.role, exp: Date.now() + 8 * 36e5 }),
  );
  return true;
}
export const session = () => {
  try {
    const s = JSON.parse(sessionStorage.getItem("sess"));
    return s && s.exp > Date.now() ? s : null;
  } catch {
    return null;
  }
};
export const logout = () => sessionStorage.removeItem("sess");
async function setPw(r, pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  await db.users.put({ ...r, salt: b64(salt), h: await hash(pw, salt) });
}
export async function changePw(u, old, nw) {
  const r = await db.users.get(u);
  if (!r || (await hash(old, ub(r.salt))) !== r.h) return false;
  await setPw(r, nw);
  return true;
}
export async function resetPw(u, code, nw) {
  const r = await db.users.get(u);
  if (!r || (await hash(code.trim().toUpperCase(), ub(r.rs))) !== r.rh)
    return false;
  await setPw(r, nw);
  return true;
}
const mint = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) =>
    x.toString(16).padStart(2, "0"),
  )
    .join("")
    .toUpperCase()
    .match(/.{4}/g)
    .join("-");
// Team management (super admin only in the UI). Returns the one-time recovery code, or null if the username exists.
export async function addAdmin(u, pw) {
  if (await db.users.get(u)) return null;
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    rs = crypto.getRandomValues(new Uint8Array(16)),
    code = mint();
  await db.users.put({
    u,
    role: "admin",
    salt: b64(salt),
    h: await hash(pw, salt),
    rs: b64(rs),
    rh: await hash(code, rs),
  });
  return code;
}
export const removeUser = async (u) => {
  const r = await db.users.get(u);
  if (r && r.role !== "super") await db.users.delete(u);
};

// Hasan
