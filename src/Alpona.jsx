import { useMemo } from "react";
// Alpona — traditional Bengali rice-paste floral art, drawn in SVG and slowly turning / drifting behind the sign-in card.
const R = (n) => Math.round(n * 100) / 100;
const petal = (r1, r2, w) =>
  `M0 ${-r1} C ${w} ${-(r1 + (r2 - r1) * 0.3)}, ${w} ${-(r2 - (r2 - r1) * 0.25)}, 0 ${-r2} C ${-w} ${-(r2 - (r2 - r1) * 0.25)}, ${-w} ${-(r1 + (r2 - r1) * 0.3)}, 0 ${-r1} Z`;
const drop = (r1, r2, w) => `M0 ${-r1} C ${w * 1.4} ${-r1 - 6}, ${w * 1.1} ${-r2 + 6}, ${w * 0.2} ${-r2} C ${-w * 0.6} ${-r2 - 8}, ${-w * 0.3} ${-r2 + 14}, ${-w * 0.2} ${-r2 + 22} C ${-w} ${-(r1 + r2) / 2}, ${-w * 0.8} ${-r1 - 6}, 0 ${-r1} Z`;
const ring = (n, r, f) => Array.from({ length: n }, (_, i) => f((i * 360) / n, i, r));

// one mandala, centred on 0,0 in a 600×600 box
function Motif() {
  const g = useMemo(() => {
    const A = ring(12, 0, (a) => <path key={"a" + a} transform={`rotate(${R(a)})`} d={petal(64, 150, 30)} />),
      B = ring(12, 0, (a) => <path key={"b" + a} transform={`rotate(${R(a + 15)})`} d={petal(96, 178, 20)} />),
      C = ring(12, 0, (a) => <path key={"c" + a} transform={`rotate(${R(a)})`} d={petal(70, 118, 11)} />),
      D = ring(36, 190, (a, i, r) => <circle key={"d" + i} cx={0} cy={-r} r={8} transform={`rotate(${R(a)})`} />),
      E = ring(12, 0, (a) => <path key={"e" + a} transform={`rotate(${R(a + 15)})`} d={drop(206, 262, 24)} />),
      F = ring(12, 0, (a) => <path key={"f" + a} transform={`rotate(${R(a)})`} d={petal(204, 250, 14)} />),
      G = ring(72, 278, (a, i, r) => <circle key={"g" + i} cx={0} cy={-r} r={i % 2 ? 1.6 : 2.6} className="fill" transform={`rotate(${R(a)})`} />),
      H = ring(24, 58, (a, i, r) => <circle key={"h" + i} cx={0} cy={-r} r={2.4} className="fill" transform={`rotate(${R(a)})`} />),
      I = ring(8, 0, (a) => <path key={"i" + a} transform={`rotate(${R(a + 22.5)})`} d={petal(26, 52, 9)} />);
    return (
      <>
        <circle r="14" />
        <circle r="22" />
        <circle r="30" />
        {I}
        {H}
        {C}
        {A}
        {B}
        {D}
        <circle r="184" />
        <circle r="198" />
        {F}
        {E}
        <circle r="268" />
        {G}
        <circle r="292" />
      </>
    );
  }, []);
  return <g>{g}</g>;
}

const grains = Array.from({ length: 22 }, (_, i) => ({ l: (i * 47) % 100, d: 9 + ((i * 5) % 14), s: ((i * 3) % 12) * -1.4, z: 3 + (i % 4) }));

export default function Alpona() {
  return (
    <div className="alp" aria-hidden="true">
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <g id="alpona-motif" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <Motif />
          </g>
        </defs>
      </svg>
      {["a1", "a2", "a3", "a4", "a5", "a6"].map((c) => (
        <div key={c} className={"alp-m " + c}>
          <svg viewBox="-310 -310 620 620">
            <use href="#alpona-motif" />
          </svg>
        </div>
      ))}
      <div className="alp-vine top" />
      <div className="alp-vine bot" />
      {grains.map((g, i) => (
        <i key={i} className="alp-grain" style={{ left: g.l + "%", animationDuration: g.d + "s", animationDelay: g.s + "s", width: g.z, height: g.z }} />
      ))}
    </div>
  );
}
