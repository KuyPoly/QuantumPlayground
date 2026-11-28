// The island behind every screen: sky, hills, sea, sand and palms, in flat fills. Decorative only.

const FROND = "M0 0C30-36 105-36 155 18 105-6 52-2 0 0Z";

function Palm({ x, y, flip = false, scale = 1 }: { x: number; y: number; flip?: boolean; scale?: number }) {
  const s = flip ? -scale : scale;
  return (
    <g fill="#2f9e4f">
      {[-25, -70, 15, 60, 160, 205].map((r) => (
        <path key={r} d={FROND} transform={`translate(${x} ${y}) scale(${s} ${scale}) rotate(${r})`} />
      ))}
    </g>
  );
}

export default function IslandScene({ ornaments = false }: { ornaments?: boolean }) {
  return (
    <svg className="pointer-events-none fixed inset-0 -z-10 size-full" viewBox="0 0 1280 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="1280" height="420" fill="#63c2ea" />
      <g fill="#fff" opacity=".9">
        <ellipse cx="250" cy="110" rx="90" ry="26" />
        <ellipse cx="320" cy="96" rx="60" ry="26" />
        <ellipse cx="980" cy="150" rx="100" ry="28" />
        <ellipse cx="1050" cy="132" rx="64" ry="26" />
        <ellipse cx="640" cy="60" rx="80" ry="20" />
      </g>
      <path d="M0 340C120 270 250 300 380 330S600 300 740 326 1040 286 1280 336V420H0Z" fill="#5bb37a" />
      <path d="M0 360C160 320 300 350 460 352S820 330 1000 352 1200 340 1280 352V420H0Z" fill="#7ccb8a" />
      <rect y="350" width="1280" height="170" fill="#28b0c6" />
      <g stroke="#fff" strokeWidth="3" opacity=".5" fill="none">
        <path d="M120 400q20-8 40 0t40 0" />
        <path d="M520 430q20-8 40 0t40 0" />
        <path d="M900 410q20-8 40 0t40 0" />
      </g>
      <path d="M0 500C200 470 430 530 660 500S1060 470 1280 505V900H0Z" fill="#efd49a" />
      <path d="M0 640C260 610 520 660 760 630S1100 620 1280 640V900H0Z" fill="#e9c88a" />
      <path d="M0 500C200 470 430 530 660 500S1060 470 1280 505" fill="none" stroke="#fff" strokeWidth="7" opacity=".75" />
      <path d="M70 640C40 470 95 290 120 130" fill="none" stroke="#8a5a2b" strokeWidth="24" strokeLinecap="round" />
      <Palm x={120} y={130} scale={1.4} />
      <path d="M1210 660C1240 480 1190 300 1165 150" fill="none" stroke="#8a5a2b" strokeWidth="24" strokeLinecap="round" />
      <Palm x={1165} y={150} flip scale={1.4} />
      <g fill="#1f7a3e">
        <path d={FROND} transform="translate(0 900) rotate(-60) scale(1.6)" />
        <path d={FROND} transform="translate(0 900) rotate(-30) scale(1.4)" />
        <path d={FROND} transform="translate(1280 900) scale(-1.6 1.6) rotate(-60)" />
        <path d={FROND} transform="translate(1280 900) scale(-1.4 1.4) rotate(-30)" />
      </g>
      {ornaments && (
        <>
      <path d="M1100 700l6-18 6 18 18 2-14 12 5 18-15-10-15 10 5-18-14-12z" fill="#f2823a" />
      <g>
        <circle cx="200" cy="760" r="16" fill="#f25fa0" />
        <circle cx="183" cy="748" r="12" fill="#f77fb5" />
        <circle cx="215" cy="746" r="12" fill="#f77fb5" />
        <circle cx="200" cy="760" r="6" fill="#ffd84a" />
      </g>
        </>
      )}
    </svg>
  );
}
