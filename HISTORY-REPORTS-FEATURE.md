# History & Reports (PDF) — what was added

## Where to find it
* **Sidebar → History & Reports** (new).
  * **Animal History** tab: every animal with times mated, last mating, kidding/calving and miscarriage counts. Buttons: **History** (view on screen), **PDF** (download).
  * **Download Reports** tab: pick a period (All time / month / year / custom) and an animal type, then download **any single section**, **several sections as one PDF**, or the **whole project**. Each section also has a **View** button (opens the PDF in a new tab).
* **Goat / Cattle / Animal Management**: a new history icon on every row opens that animal's history.
* **Livestock → Animal History Log** (new table): every saved event (editable, searchable, Excel/backup included).

## What one animal's history shows (screen + PDF)
Profile and photo, current status (health, breeding, pregnancy/expected date, vaccination), summary (times mated, mating dates, kidding/calving, young born, **miscarriage dates**, treatments, vaccinations, total cost), breeding table (each mating → outcome), miscarriage and kidding tables, complete timeline (birth, purchase, matings, pregnancy, kidding, miscarriage, treatment, vaccination, sale, death), health and vaccination tables, cost summary, notes.
Buttons **Add mating / Add miscarriage / Add kidding-calving / Add other event** save an event with its exact date.

## Nothing is lost
* Editing a goat/cattle record: if the mating / kidding / calving / weaning date moves to a **later** date (or is cleared), the old one is saved first. An **earlier** date is treated as a typing correction (the auto-saved entry is moved, not duplicated). Status and health changes are logged with the day they happened; setting *Miscarriage* logs a miscarriage dated that day (edit the date in History if it was earlier).
* Deleting an animal: its whole history is copied into the Animal History Log first; it stays visible under **Removed animals — history kept**.
* Records in Breeding & Reproduction, Health, Vaccination, Sales and Daily Money Usage are matched by tag and included automatically.

## PDF notes
* A4, farm header, status colours, totals, page numbers, generated date/time.
* Bangla text cannot be drawn by the built-in PDF fonts and prints as "[Bangla text]"; it is kept everywhere else.

## Files
New: `src/History.jsx`, `src/historyCore.js`, `src/reportPdf.js`.
Changed: `shared/modules.js` (Animal History Log table + list), `src/db.jsx` (database v4), `src/Admin.jsx` (menu + routes), `src/Crud.jsx` (history icon, auto-save on edit, archive on delete), `src/styles.css` (end of file), `README.md`.

## First start
`npm install` then `npm run dev`. Existing data is kept (browser database upgrades to v4 automatically).
