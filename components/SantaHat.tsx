"use client";
import { useFestive } from "@/lib/festive";

/**
 * Bonnet de Père Noël posé sur le carré du logo, pendant la période des fêtes.
 * Animations (app/globals.css) : chute avec rebond à l'arrivée, balancement continu,
 * pompon qui oscille, étincelles dorées, petit saut au survol du logo.
 */
export function SantaHat() {
  const on = useFestive();
  if (!on) return null;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 50"
      overflow="visible"
      className="santa-hat pointer-events-none absolute -left-1 -top-[12px] h-[30px] w-auto lg:-left-1.5 lg:-top-[9px] lg:h-[36px]"
    >
      <defs>
        <linearGradient id="sh-red" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff5a66" />
          <stop offset="0.55" stopColor="#d0142f" />
          <stop offset="1" stopColor="#8e0b20" />
        </linearGradient>
        <linearGradient id="sh-fur" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e2dee9" />
        </linearGradient>
        <linearGradient id="sh-shine" x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id="sh-band">
          <rect x="4" y="34" width="38" height="11" rx="5.5" />
        </clipPath>
      </defs>

      {/* Bonnet qui retombe vers la droite */}
      <path d="M9 39 C13 22 24 8 41 7 C52 6.5 58 13 57 23 C53 17 47 15.5 42 19 C36.5 23 35.5 31 36 39 Z" fill="url(#sh-red)" />
      <path d="M20 21 C26 13 34 10 41 10" fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="2.2" strokeLinecap="round" />

      {/* Bordure en fourrure, traversée par un reflet */}
      <rect x="4" y="34" width="38" height="11" rx="5.5" fill="url(#sh-fur)" />
      <circle cx="12" cy="39" r="1.3" fill="#d4cfdd" />
      <circle cx="22" cy="40.5" r="1.3" fill="#d4cfdd" />
      <circle cx="32" cy="39" r="1.3" fill="#d4cfdd" />
      <g clipPath="url(#sh-band)">
        <rect className="santa-shine" x="-14" y="30" width="12" height="20" fill="url(#sh-shine)" transform="skewX(-20)" />
      </g>

      {/* Pompon */}
      <g className="santa-pompom">
        <circle cx="57" cy="25" r="6.4" fill="url(#sh-fur)" />
        <circle cx="55.3" cy="23.2" r="1.8" fill="#fff" />
      </g>

      {/* Étincelles dorées */}
      <g transform="translate(71 15) scale(1.3)"><path className="santa-spark santa-spark-1" d="M0 -5 L1.2 -1.2 L5 0 L1.2 1.2 L0 5 L-1.2 1.2 L-5 0 L-1.2 -1.2 Z" fill="#f6c945" /></g>
      <g transform="translate(-4 27) scale(1.2)"><path className="santa-spark santa-spark-2" d="M0 -4 L1 -1 L4 0 L1 1 L0 4 L-1 1 L-4 0 L-1 -1 Z" fill="#ffe08a" /></g>
      <g transform="translate(69 40) scale(1.3)"><path className="santa-spark santa-spark-3" d="M0 -3.5 L0.9 -0.9 L3.5 0 L0.9 0.9 L0 3.5 L-0.9 0.9 L-3.5 0 L-0.9 -0.9 Z" fill="#f6c945" /></g>
    </svg>
  );
}
