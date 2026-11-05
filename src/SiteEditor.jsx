import { SLOTS } from "../shared/slots";
import { useApp } from "./ctx";
import { uid } from "./db";
const resize = (file, max) =>
  new Promise((res) => {
    const r = new FileReader();
    r.onload = () => {
      const i = new Image();
      i.onload = () => {
        const s = Math.min(1, max / i.width),
          c = document.createElement("canvas");
        c.width = i.width * s;
        c.height = i.height * s;
        c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", 0.78));
      };
      i.src = r.result;
    };
    r.readAsDataURL(file);
  });
// Pick a picture from your computer for every image slot of the public website; "Remove" returns to the default look.
export function SiteImages({ images, onChange }) {
  return (
    <div className="card form">
      <h4>Public website images</h4>
      <p className="hint">
        Choose a file from your computer. It is resized automatically and shown
        on the public site. Photos of products, services, team and gallery are
        edited in Website Content; animal photos in Animal Management; the logo
        in Settings.
      </p>
      <div className="grid">
        {SLOTS.map(([k, l, mx]) => (
          <label key={k}>
            {l}
            <div className="slot">
              {images[k] ? (
                <img src={images[k]} alt="" />
              ) : (
                <span>Default look</span>
              )}
            </div>
            <input
              type="file"
              accept="image/*"
              onChange={async (e) =>
                e.target.files[0] &&
                onChange({
                  ...images,
                  [k]: await resize(e.target.files[0], mx),
                })
              }
            />
            {images[k] && (
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => {
                  const n = { ...images };
                  delete n[k];
                  onChange(n);
                }}
              >
                Remove
              </button>
            )}
          </label>
        ))}
      </div>
    </div>
  );
}
export function SitePage() {
  const { S, api } = useApp(),
    L = S.announcements || [],
    set = (l) => api.setSite({ announcements: l }),
    up = (id, v) => set(L.map((a) => (a.id === id ? { ...a, ...v } : a)));
  return (
    <div>
      <h2>Announcements & website images</h2>
      <p className="hint">
        Your edits are saved as drafts. Press “Review & send” to submit them to
        the Super Admin.
      </p>
      <SiteImages
        images={S.images || {}}
        onChange={(im) => api.setSite({ images: im })}
      />
      <div className="card form">
        <h4>Announcement bar</h4>
        {L.map((a) => (
          <div className="row tools" key={a.id}>
            <input
              style={{ flex: 1, minWidth: 200 }}
              value={a.text}
              onChange={(e) => up(a.id, { text: e.target.value })}
            />
            <select
              value={a.type}
              onChange={(e) => up(a.id, { type: e.target.value })}
            >
              <option value="info">Info</option>
              <option value="success">Good news</option>
              <option value="warn">Notice</option>
            </select>
            <input
              type="date"
              value={a.until || ""}
              onChange={(e) => up(a.id, { until: e.target.value })}
            />
            <label style={{ flexDirection: "row", alignItems: "center" }}>
              <input
                type="checkbox"
                checked={!!a.active}
                onChange={(e) => up(a.id, { active: e.target.checked })}
              />
              Live
            </label>
            <button
              className="btn ghost"
              onClick={() => set(L.filter((x) => x.id !== a.id))}
            >
              Delete
            </button>
          </div>
        ))}
        <button
          className="btn ghost"
          onClick={() =>
            set([
              ...L,
              {
                id: uid("A-"),
                text: "",
                type: "info",
                active: true,
                until: "",
              },
            ])
          }
        >
          + Add announcement
        </button>
      </div>
    </div>
  );
}

// Hasan
