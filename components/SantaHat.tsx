"use client";
import { useFestive } from "@/lib/festive";

/** Petit bonnet de Père Noël posé sur le carré du logo, pendant la période des fêtes. */
export function SantaHat() {
  const on = useFestive();
  if (!on) return null;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 50"
      className="santa-hat pointer-events-none absolute left-[2px] -top-[10px] h-[22px] w-auto lg:left-0 lg:-top-3 lg:h-[27px]"
    >
      <defs>
        <linearGradient id="sh-red" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ef4552" />
          <stop offset="0.6" stopColor="#c8102e" />
          <stop offset="1" stopColor="#8e0b20" />
        </linearGradient>
        <linearGradient id="sh-fur" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e4e1ea" />
        </linearGradient>
      </defs>
      {/* Bonnet qui retombe vers la droite */}
      <path d="M9 39 C13 22 24 8 41 7 C52 6.5 58 13 57 23 C53 17 47 15.5 42 19 C36.5 23 35.5 31 36 39 Z" fill="url(#sh-red)" />
      <path d="M22 18 C28 12 35 10 41 10" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" />
      {/* Bordure en fourrure */}
      <rect x="4" y="34" width="38" height="11" rx="5.5" fill="url(#sh-fur)" />
      <circle cx="12" cy="39" r="1.3" fill="#d6d1de" />
      <circle cx="22" cy="40.5" r="1.3" fill="#d6d1de" />
      <circle cx="32" cy="39" r="1.3" fill="#d6d1de" />
      {/* Pompon */}
      <circle className="santa-pompom" cx="57" cy="25" r="6.2" fill="url(#sh-fur)" />
    </svg>
  );
}
