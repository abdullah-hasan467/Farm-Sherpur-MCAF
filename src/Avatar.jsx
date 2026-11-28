// round user picture; falls back to the first letter of the name
export default function Avatar({ name, photo, big }) {
  const c = "avatar" + (big ? " big" : "");
  return photo ? (
    <img className={c + " img"} src={photo} alt={name || ""} />
  ) : (
    <span className={c}>{String(name || "A").trim()[0]?.toUpperCase() || "A"}</span>
  );
}
