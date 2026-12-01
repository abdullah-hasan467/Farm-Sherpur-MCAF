import { useState } from "react";
import { X, KeyRound } from "lucide-react";
import { http } from "./apiMode";
import { toast } from "./toast";

// every signed-in person can change their own password
export default function ChangePassword({ onClose }) {
  const [f, setF] = useState({ old: "", nw: "", again: "" }),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    if (f.nw !== f.again) return setErr("The two new passwords are different");
    setBusy(true);
    try {
      await http("POST", "/auth/password", { old: f.old, new: f.nw });
      toast("Password changed — other devices were signed out");
      onClose();
    } catch (x) {
      setErr(x.message);
    }
    setBusy(false);
  };
  return (
    <div className="modal" onMouseDown={onClose}>
      <form className="card form" style={{ maxWidth: 460 }} onSubmit={save} onMouseDown={(e) => e.stopPropagation()}>
        <div className="row">
          <h3>
            <KeyRound size={18} /> Change my password
          </h3>
          <button type="button" className="ic" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <label>
          Current password
          <input type="password" value={f.old} onChange={set("old")} autoComplete="current-password" autoFocus />
        </label>
        <label>
          New password
          <input type="password" value={f.nw} onChange={set("nw")} autoComplete="new-password" />
        </label>
        <label>
          New password again
          <input type="password" value={f.again} onChange={set("again")} autoComplete="new-password" />
        </label>
        <p className="hint">At least 8 characters with letters and numbers; not your username or a common password.</p>
        {err && <small className="err">{err}</small>}
        <div className="row end">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn" disabled={busy}>
            Save password
          </button>
        </div>
      </form>
    </div>
  );
}
