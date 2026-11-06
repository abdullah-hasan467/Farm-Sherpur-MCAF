# Advices — public advice & knowledge-sharing section

A new, independent module. Nothing else on the site was redesigned or removed: the only edits to existing files are one menu item, two routes, one admin menu link/route, the data-layer hooks listed below, and additive CSS.

## For visitors  (`/#/advices`)
* **Advices** item in the main menu → card grid (cover photo, category, date, title, short description, media counts).
* **Search** (title · keywords · medicine name · symptoms · category — every word typed must match; results are ranked; a small "Matches medicine / symptoms" tag shows why a card matched) and a **Search in** selector to limit it to one field.
* **Category chips** (with counts; new categories appear automatically), **publication-date filter** (7 days / 30 days / 12 months / custom range).
* **Load more** pagination (9 at a time) and a clear **"No matching advice found"** message.
* Search/filter state lives in the address bar, so a filtered view can be shared or bookmarked.
* **Details page** (`/#/advices/<id>`): title, category, published/updated date, author, summary, full content, **Health information** panel (medicine names, symptoms, condition, additional notes), photo **gallery with full-screen viewer** (keyboard, swipe), **embedded YouTube/Vimeo or playable uploaded videos**, downloadable **attachments**, keywords, related advice. Mobile-friendly.
* Health posts always show a **medical disclaimer** ("informational, not a verified prescription — consult a qualified healthcare professional").

## For administrators  (Admin → **Advices**)
* List with search, Published/Draft filter, **Publish / Unpublish, Edit, Delete** (delete also removes the post's files).
* Editor fields: title, category (**➕ Add new category…** saves it to the *Advice Category* list, also editable in Settings), short description, full content, author, keywords, publication date.
* Choosing **Medicine & Health** reveals: medicine name(s), symptoms, medical condition/health topic, additional notes.
* **Photos**: many at once (button or drag & drop), automatic resize + thumbnail, caption, reorder, **replace**, remove, first photo = cover.
* **Videos**: upload files (MP4/WEBM/MOV, 60 MB) and/or add YouTube/Vimeo/direct links, each with live preview.
* **Attachments**: PDF, Word, Excel, PowerPoint, TXT, CSV, RTF, ODT/ODS (15 MB each) with replace/remove.
* **Preview** shows the post exactly as visitors will see it. Progress bars, success/error messages and validation throughout.
* Unpublished posts and drafts are never written to the public data; deleted posts disappear immediately.

## Where things are stored
* Post text + media list → new `advices` table (same Dexie database, included in backups, `data/farm-data.json`, Excel-free like Website Content).
* Photos/videos/attachments → **real files** in `public/advices/<advice id>/` (written through the local file bridge in `server/dev.js`), referenced by relative path, copied into the build by `npm run build` / `npm run pack`.
* Published posts → `publicData()` → `data/public-data.json` (`advices`, whitelisted fields only).

## Going live
* On your computer (`npm run dev`) everything is immediate.
* For the hosted site, publish as you do for all other content: `npm run pack` → drag the zip onto Netlify. Keep videos modest (or use links) so the zip stays small.
* **Team portal (hosted admin)**: team members can write posts, add up to 6 photos and video links; file/video uploads need the local Super Admin app. Their changes are drafts that go through the existing *Review & send → Inbox* approval, so existing permissions are unchanged.

## Security
* Only the logged-in admin (localhost Super Admin or team login) can create/edit/publish/delete; the file bridge keeps its existing loopback-only guard.
* Uploads are checked by extension **and file signature**, size-limited, renamed to safe names, written only inside `public/advices/<id>/`; delete/purge paths are validated. Hosted-portal proposals are re-sanitised server-side (`shared/media.js`, `server/app.js`).
* Visitor-facing content is rendered as text (no HTML injection); only site-relative file paths and http(s) links are ever used as `src`/`href`.

## Files
Added: `src/Advices.jsx`, `src/AdvicesAdmin.jsx`, `shared/media.js`, this file.
Edited (additive): `shared/modules.js` (module + category list), `src/db.jsx` (table v3, `publicData`), `src/io.jsx` (Excel/PDF export ignores the media field), `src/Public.jsx` (menu item, 2 routes), `src/Admin.jsx` (menu link, route), `server/dev.js` (upload/delete routes), `server/app.js` (media sanitiser), `src/public.css`, `src/styles.css` (new `.adv-*` rules only), `README.md`.
