// The Captain: a parrot in a pirate hat who guides the player. Decorative; the words sit next to it.

import parrot from "../../assets/parrot.png";

export default function Parrot({ className = "w-36" }: { className?: string }) {
  return (
    <img
      src={parrot}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`h-auto flex-none drop-shadow-[0_5px_4px_rgb(60_40_10/0.3)] ${className}`}
    />
  );
}
