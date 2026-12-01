# Security

## What the system does for you
* **Accounts & roles are enforced on the server** (Super Admin / Admin / User). The browser cannot grant itself more rights.
* **Passwords** are never stored — only salted PBKDF2-SHA256 hashes (210 000 rounds). Rules: 8+ characters, letters and numbers, not the username, not a common password. Everyone can change their own password (account menu → Change password).
* **Sign-in protection:** 8 wrong attempts from one address, or 12 for one username from anywhere, locks sign-in for a few minutes.
* **Sessions:** 8-hour tokens that the server can end instantly — signing out, resetting a password, changing a role or deleting an account ends the affected sessions. The admin also signs out by itself after 30 minutes without activity.
* **Live-update stream** uses a one-time 30-second ticket, so the sign-in token never appears in a web address or server log.
* **Forged cross-site requests are refused** (Origin check), requests are rate-limited, uploads and every field are size-limited and cleaned against the module definitions.
* **Security headers** on the API and (production) the website: Content-Security-Policy, nosniff, frame protection, referrer and permissions policies, HSTS over HTTPS. API answers are never cached.
* **Audit trail:** Login / Logout Report records logins, logouts, failed logins and every account change (created, role changed, password reset, deleted, backup restored) with time, device and address.
* **Private files:** `users.json`, `farm-data.json`, `api-secret.txt` … are written readable only by the server user.
* Colours, settings, dropdown lists, backup/restore and accounts can only be changed by a **Super Admin**.

## Before you put it on the internet
1. Run behind **HTTPS** (Caddy, Nginx or your host's proxy) and keep `npm start` on a private port. Set `PORT`/`DATA_DIR` as needed.
2. Change every password that was used on test computers; create a new Super Admin with `npm run create-admin -- name StrongPass123 super`, then delete old accounts.
3. Never publish the `data/` folder or `data/api-secret.txt`; keep `data/` in private backups (daily copy is enough). The repository `.gitignore` already hides the secret.
4. Keep Node.js and `npm audit fix` up to date; only give Super Admin to people you trust.
5. If you use a different domain for the website and the API, list the website address in `ALLOWED_ORIGINS` (comma separated).

## Known limits (be aware)
* Sessions and sign-in counters live in the server's memory: restarting the server signs everybody out (safe, but inconvenient).
* One server process, JSON files — ideal for one farm, not for thousands of simultaneous users.
* The 30-minute inactivity sign-out works in the browser tab that is open.
