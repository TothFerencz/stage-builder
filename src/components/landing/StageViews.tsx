/**
 * One small stage drawn three ways, to show the studio's front, top and 3D views.
 * Line work in spike white; only the beams carry color.
 */

const S = "rgb(239 233 223 / 0.55)";
const F = "rgb(239 233 223 / 0.06)";
const BEAMS = ["#e879f9", "#22d3ee", "#a78bfa", "#22d3ee", "#e879f9"];

function Front() {
  return (
    <svg viewBox="0 0 240 180" role="img" aria-label="Front view">
      <defs>
        {BEAMS.map((c, i) => (
          <linearGradient key={i} id={`fb${i}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={c} stopOpacity=".75" />
            <stop offset="1" stopColor={c} stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      {BEAMS.map((_, i) => {
        const x = 52 + i * 34;
        const lean = (i - 2) * 9;
        return <path key={i} d={`M${x - 2} 40 L${x + 2} 40 L${x + lean + 14} 150 L${x + lean - 14} 150Z`} fill={`url(#fb${i})`} />;
      })}
      <rect x="40" y="34" width="160" height="6" fill={F} stroke={S} />
      <path d="M40 40 v-6 M200 40 v-6" stroke={S} />
      {BEAMS.map((_, i) => (
        <rect key={i} x={48 + i * 34} y="40" width="8" height="7" rx="2" fill="#2a2622" stroke={S} />
      ))}
      <rect x="78" y="70" width="84" height="48" fill="#141210" stroke={S} />
      <rect x="30" y="122" width="180" height="16" fill={F} stroke={S} />
      <rect x="18" y="84" width="12" height="54" fill={F} stroke={S} />
      <rect x="210" y="84" width="12" height="54" fill={F} stroke={S} />
    </svg>
  );
}

function Top() {
  return (
    <svg viewBox="0 0 240 180" role="img" aria-label="Top view">
      <path d="M0 30 H240 M0 60 H240 M0 90 H240 M0 120 H240 M0 150 H240 M40 0 V180 M80 0 V180 M120 0 V180 M160 0 V180 M200 0 V180" stroke="rgb(239 233 223 / 0.05)" />
      <rect x="30" y="50" width="180" height="80" fill={F} stroke={S} />
      <rect x="78" y="54" width="84" height="6" fill="#141210" stroke={S} />
      <rect x="40" y="70" width="160" height="6" fill={F} stroke={S} />
      {BEAMS.map((c, i) => (
        <g key={i}>
          <circle cx={52 + i * 34} cy="73" r="5" fill="#2a2622" stroke={S} />
          <circle cx={52 + i * 34} cy="73" r="2" fill={c} />
        </g>
      ))}
      <rect x="104" y="96" width="32" height="20" fill="#141210" stroke={S} />
      <rect x="14" y="60" width="12" height="20" fill={F} stroke={S} />
      <rect x="214" y="60" width="12" height="20" fill={F} stroke={S} />
      <path d="M120 74 l18 -8" stroke="#f2b13d" strokeWidth="1.5" />
      <circle cx="138" cy="66" r="3" fill="#f2b13d" />
    </svg>
  );
}

function ThreeD() {
  // isometric projection of the same deck, truss and wall
  const iso = (x: number, y: number, z: number) => [120 + (x - y) * 0.87, 120 + (x + y) * 0.5 - z] as const;
  const poly = (pts: [number, number, number][]) => pts.map((p) => iso(...p).join(",")).join(" ");
  return (
    <svg viewBox="0 0 240 180" role="img" aria-label="3D view">
      <defs>
        {BEAMS.map((c, i) => (
          <linearGradient key={i} id={`ib${i}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={c} stopOpacity=".7" />
            <stop offset="1" stopColor={c} stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      <polygon points={poly([[-60, -30, 0], [60, -30, 0], [60, 30, 0], [-60, 30, 0]])} fill={F} stroke={S} />
      <polygon points={poly([[-60, 30, 0], [60, 30, 0], [60, 30, -10], [-60, 30, -10]])} fill="#141210" stroke={S} />
      <polygon points={poly([[60, -30, 0], [60, 30, 0], [60, 30, -10], [60, -30, -10]])} fill="#100e0c" stroke={S} />
      <polygon points={poly([[-30, -28, 0], [30, -28, 0], [30, -28, 38], [-30, -28, 38]])} fill="#141210" stroke={S} />
      {BEAMS.map((_, i) => {
        const x = -44 + i * 22;
        const [tx, ty] = iso(x, -8, 72);
        const [bx, by] = iso(x + (i - 2) * 4, 12, 0);
        return <path key={i} d={`M${tx - 1.5} ${ty} L${tx + 1.5} ${ty} L${bx + 9} ${by} L${bx - 9} ${by}Z`} fill={`url(#ib${i})`} />;
      })}
      <polygon points={poly([[-56, -10, 72], [56, -10, 72], [56, -6, 72], [-56, -6, 72]])} fill={F} stroke={S} />
      <line x1={iso(-56, -8, 72)[0]} y1={iso(-56, -8, 72)[1]} x2={iso(-56, -8, 0)[0]} y2={iso(-56, -8, 0)[1]} stroke={S} />
      <line x1={iso(56, -8, 72)[0]} y1={iso(56, -8, 72)[1]} x2={iso(56, -8, 0)[0]} y2={iso(56, -8, 0)[1]} stroke={S} />
    </svg>
  );
}

export default function StageViews() {
  return (
    <div className="views">
      {[
        { el: <Front />, cap: "Front: stack and aim" },
        { el: <Top />, cap: "Top: lay out the floor" },
        { el: <ThreeD />, cap: "3D: see it from any angle" },
      ].map(({ el, cap }) => (
        <figure key={cap}>
          <div className="view">{el}</div>
          <figcaption className="view-cap">{cap}</figcaption>
        </figure>
      ))}
    </div>
  );
}
