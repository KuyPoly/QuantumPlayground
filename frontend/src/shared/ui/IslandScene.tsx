// The island behind every screen: the beach picture, filling the window. Decorative only.

import beach from "../../assets/beach.jpg";

export default function IslandScene({ ornaments = false }: { ornaments?: boolean }) {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
      <img src={beach} alt="" draggable={false} className="size-full object-cover object-bottom" />

      {/* Home screen only: a starfish and a flower on the sand */}
      {ornaments && (
        <svg className="absolute inset-0 size-full" viewBox="0 0 1280 900" preserveAspectRatio="xMidYMid slice">
          <path d="M1100 760l6-18 6 18 18 2-14 12 5 18-15-10-15 10 5-18-14-12z" fill="#f2823a" />
          <g>
            <circle cx="200" cy="820" r="16" fill="#f25fa0" />
            <circle cx="183" cy="808" r="12" fill="#f77fb5" />
            <circle cx="215" cy="806" r="12" fill="#f77fb5" />
            <circle cx="200" cy="820" r="6" fill="#ffd84a" />
          </g>
        </svg>
      )}
    </div>
  );
}
