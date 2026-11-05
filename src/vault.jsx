// Browser side of the static vault: derive the key from username+password, unwrap the data key, decrypt the database.
const te = new TextEncoder(),
  ub = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
  b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
const aes = async (key, iv, ct) =>
  crypto.subtle.decrypt(
    { name: "AES-GCM", iv: ub(iv) },
    await crypto.subtle.importKey("raw", key, "AES-GCM", false, ["decrypt"]),
    ub(ct),
  );
async function derive(pw, salt) {
  const k = await crypto.subtle.importKey(
      "raw",
      te.encode(pw),
      "PBKDF2",
      false,
      ["deriveBits"],
    ),
    h = b64(
      await crypto.subtle.deriveBits(
        { name: "PBKDF2", salt: ub(salt), iterations: 210000, hash: "SHA-256" },
        k,
        256,
      ),
    );
  return crypto.subtle.digest("SHA-256", te.encode("vault:" + h));
}
export async function unlock(u, p) {
  const v = await (await fetch("./vault.json", { cache: "no-store" })).json(),
    e = v.users.find((x) => x.u === u);
  const wk = await derive(p, e ? e.salt : v.users[0].salt);
  if (!e) throw new Error("bad");
  return { K: b64(await aes(wk, e.iv, e.k)), role: e.role };
}
export async function openData(K) {
  const v = await (await fetch("./vault.json", { cache: "no-store" })).json();
  return JSON.parse(new TextDecoder().decode(await aes(ub(K), v.iv, v.ct)));
}

// Hasan
