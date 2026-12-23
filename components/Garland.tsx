"use client";
import { useEffect, useState } from "react";

// Guirlande de fêtes sous l'en-tête. Visible du 23 décembre 2026 au 20 janvier 2027 inclus
// (heure du Cameroun, UTC+1), puis elle disparaît d'elle-même : la date est vérifiée dans le
// navigateur du visiteur, aucun redéploiement n'est nécessaire.
const START = Date.parse("2026-12-23T00:00:00+01:00");
const END = Date.parse("2027-01-21T00:00:00+01:00");

// Tons « pierres précieuses » : or, rubis, émeraude, saphir, améthyste.
const COLORS = [
  { id: "or", light: "#fff4c2", mid: "#f2c14e", dark: "#a8741a" },
  { id: "rubis", light: "#ffd0d6", mid: "#e0324b", dark: "#7d0f22" },
  { id: "emeraude", light: "#c9ffe6", mid: "#1fbf7a", dark: "#0b5e3a" },
  { id: "saphir", light: "#d6e6ff", mid: "#3b7cf0", dark: "#163b8a" },
  { id: "amethyste", light: "#f1d6ff", mid: "#a24bc9", dark: "#4e1663" },
];
const SEG = 140; // largeur d'un feston en px
const SEGMENTS = 21; // couvre les écrans jusqu'à 2940 px
const BULBS = [24, 70, 116];
const TOP = 5;
const SAG = 24;

// Hauteur du fil (courbe de Bézier quadratique TOP → SAG → TOP) à l'abscisse x du feston.
const wireY = (x: number) => {
  const t = x / SEG;
  return (1 - t) * (1 - t) * TOP + 2 * (1 - t) * t * SAG + t * t * TOP;
};

export function Garland() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const check = () => {
      const now = Date.now();
      setShow(now >= START && now < END);
    };
    check();
    const id = window.setInterval(check, 60 * 60 * 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!show) return null;

  const width = SEG * SEGMENTS;
  const wire = Array.from({ length: SEGMENTS }, (_, s) => `Q${s * SEG + SEG / 2} ${SAG} ${(s + 1) * SEG} ${TOP}`).join(" ");

  return (
    <div aria-hidden="true" className="garland pointer-events-none absolute inset-x-0 top-full h-14 overflow-hidden">
      <svg width={width} height="56" viewBox={`0 0 ${width} 56`} className="garland-svg block">
        <defs>
          <linearGradient id="gl-cap" x1="0" x2="1">
            <stop offset="0" stopColor="#8a6a22" />
            <stop offset="0.45" stopColor="#f6dc8c" />
            <stop offset="1" stopColor="#7a5a17" />
          </linearGradient>
          {COLORS.map((c) => (
            <radialGradient key={c.id} id={`gl-b-${c.id}`} cx="0.38" cy="0.35" r="0.75">
              <stop offset="0" stopColor={c.light} />
              <stop offset="0.45" stopColor={c.mid} />
              <stop offset="1" stopColor={c.dark} />
            </radialGradient>
          ))}
          {COLORS.map((c) => (
            <radialGradient key={c.id} id={`gl-h-${c.id}`}>
              <stop offset="0" stopColor={c.mid} stopOpacity="0.75" />
              <stop offset="0.5" stopColor={c.mid} stopOpacity="0.22" />
              <stop offset="1" stopColor={c.mid} stopOpacity="0" />
            </radialGradient>
          ))}
        </defs>

        {/* Fil torsadé : un cordon sombre et un filet doré en pointillés */}
        <path d={`M0 ${TOP} ${wire}`} fill="none" stroke="#24301f" strokeWidth="1.8" strokeLinecap="round" />
        <path d={`M0 ${TOP} ${wire}`} fill="none" stroke="#c9a54a" strokeWidth="0.7" strokeDasharray="2.2 2.6" opacity="0.85" />

        {/* Petites étoiles dorées aux points d'attache */}
        {Array.from({ length: SEGMENTS + 1 }, (_, s) => (
          <g key={`e${s}`} transform={`translate(${s * SEG} ${TOP - 0.5})`}>
            <path
              className="garland-star"
              style={{ animationDelay: `-${((s * 0.9) % 4).toFixed(2)}s` }}
              d="M0 -4.5 L1 -1 L4.5 0 L1 1 L0 4.5 L-1 1 L-4.5 0 L-1 -1 Z"
              fill="#f6dc8c"
            />
          </g>
        ))}

        {Array.from({ length: SEGMENTS }, (_, s) =>
          BULBS.map((bx, k) => {
            const i = s * BULBS.length + k;
            const c = COLORS[i % COLORS.length];
            return (
              <g key={`${s}-${k}`} transform={`translate(${s * SEG + bx} ${wireY(bx).toFixed(2)})`}>
                <g className="garland-swing" style={{ animationDelay: `-${((i * 0.37) % 4.5).toFixed(2)}s` }}>
                  <circle
                    className="garland-halo"
                    style={{ animationDelay: `-${(3.6 - ((i * 0.16) % 3.6)).toFixed(2)}s` }}
                    cx="0"
                    cy="13"
                    r="15"
                    fill={`url(#gl-h-${c.id})`}
                  />
                  <rect x="-3.2" y="-1.2" width="6.4" height="6" rx="1.3" fill="url(#gl-cap)" />
                  <path
                    className="garland-bulb"
                    style={{ animationDelay: `-${(3.6 - ((i * 0.16) % 3.6)).toFixed(2)}s` }}
                    d="M-3.3 4.4 C-7.4 9 -6.6 17.4 0 20.2 C6.6 17.4 7.4 9 3.3 4.4 Z"
                    fill={`url(#gl-b-${c.id})`}
                  />
                  <ellipse cx="-1.9" cy="9.6" rx="1.1" ry="2.8" fill="#fff" opacity="0.7" transform="rotate(14 -1.9 9.6)" />
                </g>
              </g>
            );
          }),
        )}
      </svg>
    </div>
  );
}
