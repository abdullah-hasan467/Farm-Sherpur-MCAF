// Create or reset an account without logging in:   npm run create-admin -- <username> <password> [super|admin|user]
import path from "node:path";
import { createStore, makeUser, ROLES } from "../server/api.js";
const [u, pw, role = "super"] = process.argv.slice(2);
if (!u || !pw || pw.length < 8 || !ROLES.includes(role)) {
  console.log("Usage: npm run create-admin -- <username> <password (8+ characters)> [super|admin|user]");
  process.exit(1);
}
const st = createStore(path.resolve(process.env.DATA_DIR || "data")),
  x = makeUser(u, pw, role),
  i = st.users.findIndex((a) => a.u === u);
i < 0 ? st.users.push(x) : (x.photo = st.users[i].photo, (st.users[i] = x));
st.saveUsers();
console.log(`${i < 0 ? "Created" : "Updated"} ${role}: ${u}`);
