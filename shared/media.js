// Advices media rules — ONE definition shared by the React app, the Express API (hosted team portal) and the local file bridge.
// Photos / videos / attachments are stored as real files in public/advices/<advice id>/ and referenced by a relative path.
export const LIMITS = { photo: 12 * 1048576, video: 60 * 1048576, file: 15 * 1048576 }; // upload size limits in bytes
export const EXT = {
  photo: ["jpg", "jpeg", "png", "webp", "gif"],
  video: ["mp4", "webm", "m4v", "mov"],
  file: ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv", "rtf", "odt", "ods"],
};
export const PATH = /^advices\/[A-Za-z0-9_-]{1,60}\/[A-Za-z0-9._-]{1,120}$/;
export const DATA_IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
export const extOf = (n) => (String(n).split(".").pop() || "").toLowerCase();
export const safeName = (n) => {
  const e = extOf(n),
    b =
      String(n)
        .replace(/\.[^.]*$/, "")
        .normalize("NFKD")
        .replace(/[^A-Za-z0-9._-]+/g, "-")
        .replace(/\.{2,}/g, ".")
        .replace(/^[.\-]+|[.\-]+$/g, "")
        .slice(0, 60) || "file";
  return b + "." + e.replace(/[^a-z0-9]/g, "");
};
export const goodPath = (p) => typeof p === "string" && PATH.test(p) && !p.includes("..");
export const goodUrl = (u) => typeof u === "string" && u.length <= 600 && /^https?:\/\/[^\s<>"'`]+$/i.test(u);
export const goodData = (u) => typeof u === "string" && u.length < 900000 && DATA_IMG.test(u);
const KINDS = ["photo", "video", "link", "file"],
  s = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
// Whitelist + sanitise a media list (used when saving to the public data and for every change proposed from the hosted portal).
export function cleanMedia(list, max = 40) {
  if (!Array.isArray(list)) return [];
  const out = [];
  let inline = 0;
  for (const x of list.slice(0, max)) {
    if (!x || typeof x !== "object" || !KINDS.includes(x.k)) continue;
    const it = { id: s(x.id, 40) || "M" + out.length, k: x.k, u: "", t: "", n: s(x.n, 200), s: Number.isFinite(+x.s) ? +x.s : 0 };
    if (x.k === "link") {
      if (!goodUrl(x.u)) continue;
      it.u = x.u;
    } else if (goodPath(x.u)) it.u = x.u;
    else if (x.k === "photo" && goodData(x.u) && inline < 6) {
      it.u = x.u;
      inline++;
    } else continue;
    if (x.k === "photo") it.t = goodPath(x.t) ? x.t : goodData(x.t) && x.t === x.u ? x.t : "";
    out.push(it);
  }
  return out;
}
// Real file content must match the extension (stops e.g. a script renamed to .jpg or .pdf).
export function sniff(ext, b) {
  const at = (o, str) => b.length >= o + str.length && [...str].every((c, i) => b[o + i] === c.charCodeAt(0)),
    hex = (...a) => a.every((v, i) => b[i] === v);
  if (ext === "jpg" || ext === "jpeg") return hex(0xff, 0xd8);
  if (ext === "png") return hex(0x89, 0x50, 0x4e, 0x47);
  if (ext === "gif") return at(0, "GIF8");
  if (ext === "webp") return at(0, "RIFF") && at(8, "WEBP");
  if (ext === "mp4" || ext === "m4v" || ext === "mov") return at(4, "ftyp");
  if (ext === "webm") return hex(0x1a, 0x45, 0xdf, 0xa3);
  if (ext === "pdf") return at(0, "%PDF");
  if (["docx", "xlsx", "pptx", "odt", "ods"].includes(ext)) return hex(0x50, 0x4b);
  if (["doc", "xls", "ppt"].includes(ext)) return hex(0xd0, 0xcf, 0x11, 0xe0);
  if (ext === "rtf") return at(0, "{\\rtf");
  if (ext === "txt" || ext === "csv") return !b.subarray(0, 4096).includes(0);
  return false;
}
export const fmtSize = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : n >= 1024 ? Math.round(n / 1024) + " KB" : n ? n + " B" : "");
