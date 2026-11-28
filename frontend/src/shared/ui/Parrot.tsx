// The Captain: a parrot in a pirate hat who guides the player. Decorative; the words sit next to it.

export default function Parrot({ className = "w-36" }: { className?: string }) {
  return (
    <svg className={`h-auto flex-none drop-shadow-[0_5px_4px_rgb(60_40_10/0.3)] ${className}`} viewBox="0 0 120 150" aria-hidden="true">
      {/* perch */}
      <rect x="18" y="128" width="88" height="10" rx="5" fill="#8a5a2b" />
      {/* tail */}
      <path d="M52 112l-8 30 14-6 6 10 6-34z" fill="#1f7a3e" />
      <path d="M60 112l2 30 8-10z" fill="#e5252f" />
      {/* body and wing */}
      <ellipse cx="60" cy="88" rx="30" ry="36" fill="#2f9e4f" />
      <ellipse cx="62" cy="96" rx="18" ry="24" fill="#8fd16a" />
      <path d="M34 78c-6 18-2 36 14 46 6-14 6-34-4-48z" fill="#1f7a3e" />
      <path d="M38 98l8 6M38 106l8 5" stroke="#145c2d" strokeWidth="2" strokeLinecap="round" />
      {/* feet */}
      <path d="M50 124v8M56 124v8M66 124v8M72 124v8" stroke="#f2823a" strokeWidth="4" strokeLinecap="round" />
      {/* head */}
      <circle cx="62" cy="50" r="24" fill="#e5252f" />
      <circle cx="70" cy="48" r="9" fill="#fff" />
      <circle cx="72" cy="48" r="4.5" fill="#3e2410" />
      <circle cx="73.5" cy="46.5" r="1.4" fill="#fff" />
      {/* beak */}
      <path d="M80 52c12 0 16 8 12 16-4-4-8-5-13-4z" fill="#f9c23c" />
      <path d="M79 64c5-1 9 0 13 4-5 2-10 1-13-4z" fill="#9a6410" />
      {/* captain's hat */}
      <path d="M30 34c8-14 56-14 64 0-6 5-58 5-64 0z" fill="#3e2410" />
      <path d="M42 30c2-14 38-14 40 0z" fill="#3e2410" />
      <rect x="40" y="28" width="44" height="4" rx="2" fill="#f9c23c" />
      <circle cx="62" cy="21" r="4" fill="#fff6dc" />
    </svg>
  );
}
