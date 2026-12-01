# UI & Features Upgrade

## New look (admin only — the public website is unchanged)
* Social-app style layout: white top bar, soft grey background, rounded cards with gentle shadows, pill-shaped menu items with coloured icons.
* **Top bar:** search (Ctrl+K or "/"), **+ Quick add**, notifications bell with a dropdown, day/night switch, account menu (sync status, settings, backup, log out).
* **Sidebar** regrouped into Overview · Livestock · Production · Finance · Customers · Website · System. Sections fold smoothly, remember their state and open by themselves for the page you are on.
* **Mobile:** slide-in menu, bottom bar (Home · Animals · + · Calendar · Menu), larger touch targets.
* Smooth motion everywhere: page fade-in, hover lift on cards, button press feedback, animated modals and dropdowns, toast messages after Save / Delete, loading spinner. Respects "reduce motion". Print view hides menus.
* Your Settings colours still set the accent colour. (The old "sidebar text colour" setting no longer applies because the sidebar is now light/dark with the page.)

## New features
| Feature | Where |
|---|---|
| **Ctrl+K search** — jump to any page, open an animal, or start "Add sale / Add health record…" | everywhere |
| **Quick add** (+) and dashboard shortcuts | top bar, Dashboard |
| **Today at the farm** — tasks due, births in 14 days, vaccinations due, breeding actions | Dashboard |
| **Farm Calendar** — expected births, pregnancy checks, weaning, vaccinations, treatment follow-ups, tasks; filter by type | Overview |
| **Breeding Planner** — expected births, pregnancy checks due, ready to re-breed, weaning due, ready for first breeding (gestation: goat/sheep 150, cattle 283, buffalo 310, deer 235 days) | Livestock |
| **Tasks & To-Do** — priority, status, assignee, animal, category, automatic Overdue / Due Today / Due Soon; appears in notifications and calendar | Overview |
| **Weight & Growth** — weights per animal with gain and daily gain (g/day); chart + table in the animal's History and its PDF | Livestock |
| **Family** — dam, sire and offspring on each animal's History page | History |
| New PDF portions: Weight & growth, Tasks | History & Reports |

## Files
New: `src/admin.css`, `src/Layout.jsx`, `src/nav.js`, `src/Palette.jsx`, `src/toast.jsx`, `src/Planner.jsx`, `src/Calendar.jsx`, `src/Today.jsx`, `src/farmCore.js`.
Changed: `src/Admin.jsx` (new shell), `src/Crud.jsx` (toasts, `?new=1`), `src/Pages.jsx` (dashboard panel, task alerts), `src/History.jsx`, `src/historyCore.js`, `src/reportPdf.js`, `src/calc.jsx`, `src/ctx.jsx`, `shared/modules.js` (Weight & Growth, Tasks).

## Update 2 — full screen, login/logout report, user photos
* **Full-width screens:** pages use the whole window; add/edit forms open almost full screen with larger fields. New top-bar buttons: **Hide/Show menu** (wider workspace) and **Full screen** (browser full screen, also F11).
* **Login / Logout Report** (System menu, also in the account menu): every login, logout and failed login with the user's photo, role, date, time, device and session length; filters by user / action / date; today's counts; "signed in now"; **Download PDF**; Clear. It records from the moment you start using this version, on this computer.
* **User photos:** Settings → Team → "Add photo" for each administrator. The photo shows in the top bar, account menu and the report (a letter avatar is used when there is no photo).
New files: `src/ActivityLog.jsx`, `src/activity.js`, `src/Avatar.jsx`.

## Update 3 — fixes + settings on every page + page-to-page sync
**Fixed**
* **Account menu (Log out), notification bell and “+” quick-add did nothing** — new style names clashed with the public website's styles and hid the menus. Renamed; all three now open and work on desktop and phone. Login, logout, failed login and the report were re-tested in a real browser.
* **Add / Edit forms**: open full screen, header and Save/Cancel always visible, only the fields scroll, up to 5–6 columns so almost everything is visible at once. Phones: full-screen sheet.

**Settings on every page**
* ⚙ in the top bar and a **Page settings** button on every module page open one panel with: **Dropdown lists** for that page (e.g. Goat Management → type, breed, gender, shed, pen, health…; Finance → categories, payment methods…), **Fonts & text size** (+ colours, day/night), **Admins** (add / delete / photo, Super Admin), **More** (full Settings & Images, Data & Backup, Login/Logout Report). The full Settings page is unchanged.

**Pages stay in sync** (a toast says "Also updated → …")
* Weight & Growth → animal weight (latest weighing); typing a new weight on an animal adds a weight record.
* Health & Treatment → animal health status (latest treatment); deleting a record recalculates.
* Breeding & Reproduction → Goat/Cattle mating date, buck, pregnancy status, kidding/calving; a mating typed on a goat adds a Breeding record.
* Values that get replaced stay in the Animal History Log, and everything feeds History, Planner, Calendar, Today panel, reports and the public site as before.
New files: `src/PageSettings.jsx`, `src/syncRules.js`, `src/uiBus.js`.

## Update 4 — API-based system, roles, cattle pregnancy, full calendar, public site polish
* **API (see API.md):** login, roles, every record, lists, settings, accounts, login report, public website data and live updates all go through the REST API. `npm run dev` or `npm start`.
* **Roles:** Super Admin / Admin / User; only a Super Admin can change settings, lists, backup and accounts (Settings → Admins or ⚙ → Admins). Server-enforced.
* **Cattle pregnancy:** cattle now have Insemination/Mating Date and Bull/Semen ID; expected calving (283 days), pregnancy days and days remaining are calculated; cows show in Breeding Planner, History, Calendar and reminders. Mating, calving and status stay in sync with Breeding & Reproduction.
* **Calendar shows everything:** expected births/calvings, pregnancy checks, re-breeding, weaning, matings, kidding/calving, miscarriages, vaccinations (due and given), treatments and follow-ups, tasks, reminders/alerts, sales, payments pending, animals bought, investments, orders, inquiries — with filter chips by group.
* **Public website:** fixed the 22px side padding and the gap under the announcement bar, header no longer overflows (menu folds into ☰ below 1240px), consistent container/spacing, form fields no longer squeezed, scroll-reveal and hero entrance animations, scroll-progress line, hover lifts, phone/tablet/laptop/large-monitor rules. Respects “reduce motion”.

## Update 5 — security, 3D dashboard, theme colours, alpona sign-in
* **Security (see SECURITY.md):** server-side revocable sessions, sign-in lockouts, password policy + change-password dialog, one-time live-stream tickets, cross-site request protection, rate limits, security headers/CSP, 30-minute inactivity sign-out, audit trail of account changes.
* **Theme & Colours (Super Admin only):** System → Theme & Colours. Pick main colour, accent, page background, card background, body text, headlines, soft text and borders — for the admin panel and the public website together or separately — with presets, live preview and contrast warnings.
* **Dashboard:** greeting banner with live numbers and animated sky, 3D glossy icon tiles with depth and tilt on hover, counting-up numbers, layered shadows on every card.
* **Sign-in page:** slowly turning and drifting alpona (Bengali floral art) with running vine borders and rising grains, a larger 3D card that tilts with the mouse, floating logo and a pressable 3D button.
* **Fix:** changes to nested data (settings, photos) are now sent to the API exactly; the browser ignores the server's echo of its own saves.
