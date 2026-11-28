import { useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle, Info } from "lucide-react";
// toast("Saved") from anywhere; <Toaster/> is mounted once in the admin shell
const L = new Set();
let n = 0;
export const toast = (msg, kind = "ok") => {
  const t = { id: ++n, msg, kind };
  L.forEach((f) => f({ add: t }));
  setTimeout(() => L.forEach((f) => f({ rm: t.id })), kind === "err" ? 5000 : 2800);
};
export function Toaster() {
  const [list, setList] = useState([]);
  useEffect(() => {
    const f = (e) =>
      setList((l) => (e.add ? [...l, e.add].slice(-4) : l.filter((x) => x.id !== e.rm)));
    L.add(f);
    return () => L.delete(f);
  }, []);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={"tst " + t.kind}>
          {t.kind === "err" ? <AlertTriangle size={16} /> : t.kind === "info" ? <Info size={16} /> : <CheckCircle2 size={16} />}
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}
