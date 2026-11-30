# Farm API — how the whole system works now

Every admin page and the public website talk to one REST API (`server/api.js`).
Data lives in `data/` as plain JSON files: `farm-data.json` (all records, lists, settings), `users.json` (accounts), `authlog.json` (login report), `public-data.json` (website), `team.json` (portal logins, kept in step), `api-secret.txt` (signing key — keep private).

## Run it
* **Development:** `npm run dev` → site `http://localhost:5173`-style address printed in the terminal, admin at `/#/admin`, API list at `/api/docs`.
* **Production / online:** `npm run build` then `npm start` (port 3000, or `PORT=8080 npm start`). Put it behind HTTPS (Caddy / Nginx). Back up the `data/` folder.
* **Existing accounts keep working:** on first start the accounts in `data/team.json` are imported with the same passwords.
* **Lost access?** `npm run create-admin -- myname MyPassword123 super`

## Roles (checked on the server)
| Role | Can do |
|---|---|
| **Super Admin** | everything: settings, dropdown lists, create / change / delete accounts (Super Admin, Admin, User), backup & restore, login report |
| **Admin** | view, add, edit and **delete** records; publish the website data |
| **User** | view, add and edit records only (no delete, no settings) |
There is always at least one Super Admin; you cannot delete yourself.

## Main endpoints (`Authorization: Bearer <token>`)
`POST /api/auth/login` · `GET /api/snapshot` · `GET|POST /api/tables/:module` · `PUT|DELETE /api/tables/:module/:rid` · `PUT /api/lists/:key` · `PUT /api/settings` · `GET|POST /api/users` · `PUT|DELETE /api/users/:u` · `GET|DELETE /api/authlog` · `GET /api/backup` · `POST /api/restore` · `GET /api/public` · `POST /api/public/submit` (website order/inquiry forms) · `GET /api/events` (live updates). Modules: goats, cattle, animals, breeding, health, vaccination, weights, tasks, milk, sales, purchases, expenses, … (full list at `/api/docs`).

## How the browser uses it
1. Sign in → the browser downloads everything with `GET /api/snapshot`.
2. Every save / delete on any page (and the automatic page-to-page sync) is sent to the API in order; the server checks the role and stores it.
3. When somebody else saves, the server pushes a live event and every open admin refreshes by itself.
4. The public website reads `GET /api/public`; order and inquiry forms post to `/api/public/submit`.
If the API is not running (for example the old Netlify-only hosting), the app falls back to the previous browser-only mode.
