import { useEffect, useState } from "react";
import { Camera, KeyRound, Trash2, UserPlus } from "lucide-react";
import { http, refreshMe, ROLE_LABEL } from "./apiMode";
import { shrinkSquare } from "./activity";
import { toast } from "./toast";
import Avatar from "./Avatar";

// Accounts on the API server — Super Admin only (the server checks this too)
export default function TeamApi() {
  const [users, setUsers] = useState([]),
    [f, setF] = useState({ u: "", pw: "", role: "admin" }),
    [err, setErr] = useState("");
  const me = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("sess"))?.u;
    } catch {
      return "";
    }
  })();
  const load = () => http("GET", "/users").then(setUsers).catch((e) => setErr(e.message));
  useEffect(() => {
    load();
  }, []);
  const run = async (fn, ok) => {
    setErr("");
    try {
      await fn();
      if (ok) toast(ok);
      await load();
      refreshMe().catch(() => {});
    } catch (e) {
      setErr(e.message);
    }
  };
  return (
    <div className="team-api">
      <h4>Accounts</h4>
      <p className="hint">
        <b>Super Admin</b> — everything, including settings, backup and accounts. <b>Admin</b> — view, add, edit and delete records and publish the website. <b>User</b> — view, add and edit records only (cannot delete).
        Only a Super Admin can create, change or delete accounts.
      </p>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {["User", "Role", "Picture", "Password", ""].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((x) => (
              <tr key={x.u}>
                <td>
                  <span className="who">
                    <Avatar name={x.u} photo={x.photo} />
                    <b>{x.u}</b> {x.u === me && <small className="mut">(you)</small>}
                  </span>
                </td>
                <td>
                  <select value={x.role} onChange={(e) => run(() => http("PUT", "/users/" + encodeURIComponent(x.u), { role: e.target.value }), "Role changed")}>
                    {Object.entries(ROLE_LABEL).map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <label className="btn ghost">
                    <Camera size={14} /> {x.photo ? "Change" : "Add"}
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={async (e) => {
                        const file = e.target.files[0];
                        e.target.value = "";
                        if (file) run(async () => http("PUT", "/users/" + encodeURIComponent(x.u), { photo: await shrinkSquare(file) }), "Picture saved");
                      }}
                    />
                  </label>{" "}
                  {x.photo && (
                    <button className="btn ghost" onClick={() => run(() => http("PUT", "/users/" + encodeURIComponent(x.u), { photo: "" }))}>
                      Remove
                    </button>
                  )}
                </td>
                <td>
                  <button
                    className="btn ghost"
                    onClick={() => {
                      const pw = prompt(`New password for ${x.u} (at least 8 characters)`);
                      if (pw) run(() => http("PUT", "/users/" + encodeURIComponent(x.u), { pw }), "Password changed");
                    }}
                  >
                    <KeyRound size={14} /> Reset
                  </button>
                </td>
                <td className="act">
                  {x.u !== me && (
                    <button
                      className="btn ghost"
                      onClick={() => confirm(`Delete the account “${x.u}”?`) && run(() => http("DELETE", "/users/" + encodeURIComponent(x.u)), "Account deleted")}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h4>Create a new account</h4>
      <form
        className="grid"
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await http("POST", "/users", f);
            setF({ u: "", pw: "", role: "admin" });
          }, "Account created");
        }}
      >
        <label>
          Username
          <input value={f.u} onChange={(e) => setF({ ...f, u: e.target.value })} autoComplete="off" />
        </label>
        <label>
          Password (min 8)
          <input type="password" value={f.pw} onChange={(e) => setF({ ...f, pw: e.target.value })} autoComplete="new-password" />
        </label>
        <label>
          Role
          <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            {Object.entries(ROLE_LABEL).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <button className="btn" style={{ alignSelf: "end" }}>
          <UserPlus size={15} /> Create account
        </button>
      </form>
      {err && <small className="err">{err}</small>}
    </div>
  );
}
