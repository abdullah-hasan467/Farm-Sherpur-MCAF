# Mahbuba Cattle & Agro Farm — Farm Management System

**Stack:** React (all UI in `.jsx`) · Express.js API · Dexie/IndexedDB · Recharts · Vite · Netlify (hosting + serverless Express).

## Project structure
    src/        React app (every file .jsx): Public.jsx (website), Admin.jsx (portal), Crud.jsx (generic table/forms),
                Pages.jsx (dashboard & reports), Settings.jsx, SiteEditor.jsx (image manager), remote.jsx (hosted data + drafts), Inbox.jsx (merge popup)
    server/     app.js = Express API (login, data, propose, proposals, resolve, snapshot) · dev.js = local Express + Vite server
    netlify/functions/api.js   runs the same Express app on Netlify · scripts/pack-netlify.mjs builds the drag-and-drop zip
    shared/     modules.js (all data models), slots.js (editable image slots) used by both React and Express
    data/       farm-data.json (private database), public-data.json (what visitors may see), team.json (login hashes)

## Run on your computer (Windows 11)
    npm install
    npm run dev          → http://localhost:5173   (public site)   and   http://localhost:5173/#/admin
Every change you make is saved into `data/` — VS Code → Source Control shows it; commit and push to publish.
Keep the repository PRIVATE (it contains your records).

## Accounts (passwords stored only as hashes)
Hasan2780 / Hasan550145 = Super Admin · Sarwar2100, Hossain888 = Admin. Add/remove admins: Settings → Team (then push `data/team.json`).

## Changing public images (Super Admin, local)
Admin → Settings & Images → "Public website images": choose a file from your drive for each slot (home banner ×3, about photo,
page banner, newsletter background). Product/service/team/blog/gallery photos: Admin → Website → Website Content. Animal photos: Animal Management. Logo: Settings.

## Put the site on Netlify (static — no server, no variables)
1. `npm run pack` (or use the ready-made `mahbuba-farm-netlify.zip`).
2. Netlify → Add new site → **Deploy manually** → drag the zip (or the `deploy` folder) onto the box.
3. Open your site → **Admin login** → sign in with your fixed username/password. The whole farm ERP opens (dashboard, finance reports,
   every table, Data & Backup downloads). Nothing else to set up.
How it works: your database is AES-encrypted inside `vault.json`; only a correct username + password can unlock it in the browser.
SECURITY: because the encrypted file is public, anyone could try guessing passwords offline — use long passwords (12+ characters / a passphrase).
Changes by Sarwar/Hossain: edits are drafts → "Review & send". If the optional server function is available they arrive automatically;
otherwise a changes file downloads — send it to Hasan, who opens Admin → Pending changes → **Import changes file**, previews before/after, and merges.
Update the live site later: change data locally, run `npm run pack`, drag the new zip onto Netlify.
Forms (orders/contact/newsletter) on the live site arrive in Netlify → Forms.

## Build
    npm run build   → dist/ (Netlify runs this automatically)      npm run preview

## Latest changes
- **Dashboard** — Livestock Distribution is grouped by animal type (Cattle, Goat, Sheep…). Hover a slice/bar to see cows, buffalo, deer…, male/female counts and the Male : Female ratio. New "Male : Female Ratio" card.
- **Cattle Management / Goat Management** — now carry the full animal profile (Animal ID, Tag, Type, Breed, Gender, DOB, Weight, Color, Purchase date/cost, Current value, Dam/Sire, Shed, Pen, Health, Breeding, Notes, Supervision, Photos, Public…) plus their own breeding fields.
- **Animal Management** — view-only. Data comes from Cattle + Goat Management (no Add / Edit; Delete removes the source record).
- **Settings & Images** — new *Side bar text colour* and *All text colour* pickers (with Default reset).
