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
- **Security hardening, 3D dashboard, Theme & Colours (Super Admin), alpona sign-in page** — see `SECURITY.md` and `UI-AND-FEATURES-UPGRADE.md`.
- **API-based system + roles + cattle pregnancy + full calendar + public-site polish** (see `API.md` and `UI-AND-FEATURES-UPGRADE.md`). Run with `npm run dev`; online with `npm run build` then `npm start`.
- **UI & Features upgrade** (see `UI-AND-FEATURES-UPGRADE.md`): new smooth admin layout, Ctrl+K search, quick add, Farm Calendar, Breeding Planner, Tasks, Weight & Growth, family tree, Today panel.
- **History & Reports (PDF)** (see `HISTORY-REPORTS-FEATURE.md`): per-animal history (purchase, every mating date and count, pregnancy, kidding/calving, miscarriage dates, treatments, vaccinations) with PDF download/view; report builder for any section or the whole project; previous values are kept automatically on edit and delete.
- **Advices — public advice & knowledge-sharing section** (see `ADVICES-FEATURE.md`): new *Advices* menu item with searchable/filterable advice cards and detail pages (photo gallery, videos, attachments, medical disclaimer), and an *Advices* manager in Admin (create, edit, publish, unpublish, delete; Medicine & Health fields; multi-photo / video / attachment uploads saved as files in `public/advices/`).
- **Finance section — fully coordinated and traceable** (details in `FINANCE-SYNC-CHANGES.md`)
  - **Daily Money Usage = cash book.** Every row that is not a bill payment appears in **Expenses** automatically (Source column, id `EXD-<TX id>`) with its category and expense type (Operating / Capital). Edit or delete it in Daily Money Usage — nothing is typed twice and nothing is counted twice.
  - **Purchases / Expenses = bills.** *Paid at Entry* + every Daily row that picks **Pays Bill** gives Total Paid, Due and Payment Status automatically. Overpaying a bill is blocked.
  - **Suppliers** combine Purchases, Expenses and Daily Money Usage payees; **Payables**, Notifications and the Dashboard follow the same numbers.
  - **Farm Investment ↔ Farm Members** are linked by *Investor Name*; each member's Total Investment and Share % are calculated.
  - **Livestock Purchase** rows with an animal tag show as that animal's purchase cost (Cattle / Goat Management + Financial Reports → Animal Cost).
  - **Financial Reports** gained Expenses (by category / type / source), Animal Cost, Investors and **Checks** (audit that shows anything untraceable); Cash Flow shows money by payment method.
  - Data fixes: category *Buy Goat* → *Livestock Purchase*, three uncategorised Daily rows completed, Supplier list cleaned, member *Investor Names* added.
- **Dashboard** — Livestock Distribution is grouped by animal type (Cattle, Goat, Sheep…). Hover a slice/bar to see cows, buffalo, deer…, male/female counts and the Male : Female ratio. New "Male : Female Ratio" card.
- **Cattle Management / Goat Management** — now carry the full animal profile (Animal ID, Tag, Type, Breed, Gender, DOB, Weight, Color, Purchase date/cost, Current value, Dam/Sire, Shed, Pen, Health, Breeding, Notes, Supervision, Photos, Public…) plus their own breeding fields.
- **Animal Management** — view-only. Data comes from Cattle + Goat Management (no Add / Edit; Delete removes the source record).
- **Settings & Images** — new *Side bar text colour* and *All text colour* pickers (with Default reset).
