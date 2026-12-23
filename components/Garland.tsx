"use client";
import { useEffect, useState } from "react";

// Guirlande de fêtes sous l'en-tête. Visible du 23 décembre 2026 au 20 janvier 2027 inclus
// (heure du Cameroun, UTC+1), puis elle disparaît d'elle-même : la date est vérifiée dans le
// navigateur du visiteur, aucun redéploiement n'est nécessaire.
const START = Date.parse("2026-12-23T00:00:00+01:00");
const END = Date.parse("2027-01-21T00:00:00+01:00");

const COLORS = ["#22c55e", "#f59e0b", "#ef4444", "#3b82f6", "#facc15"];
const SEG = 120; // largeur d'un feston en px
const SEGMENTS = 24; // couvre les écrans jusqu'à 2880 px
const BULBS = [20, 60, 100];

// Hauteur du fil (courbe de Bézier quadratique 4 → 22 → 4) à l'abscisse x.
const wireY = (x: number) => {
  const t = x / SEG;
  return (1 - t) * (1 - t) * 4 + 2 * (1 - t) * t * 22 + t * t * 4;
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

  return (
    <div aria-hidden="true" className="garland pointer-events-none absolute inset-x-0 top-full h-10 overflow-hidden">
      <svg width={SEG * SEGMENTS} height="40" viewBox={`0 0 ${SEG * SEGMENTS} 40`} className="block">
        {Array.from({ length: SEGMENTS }, (_, s) => {
          const ox = s * SEG;
          return (
            <g key={s}>
              <path d={`M${ox} 4 Q${ox + 60} 22 ${ox + SEG} 4`} fill="none" stroke="#3f4a3c" strokeWidth="1.4" />
              {BULBS.map((bx, k) => {
                const i = s * BULBS.length + k;
                const x = ox + bx;
                const y = wireY(bx);
                const color = COLORS[i % COLORS.length];
                return (
                  <g key={k}>
                    <rect x={x - 2.5} y={y - 0.5} width="5" height="4.5" rx="1" fill="#2f5d34" />
                    <ellipse
                      className="garland-bulb"
                      style={{ animationDelay: `${((i * 0.37) % 2.4).toFixed(2)}s`, color }}
                      cx={x}
                      cy={y + 10}
                      rx="4.6"
                      ry="6.2"
                      fill={color}
                    />
                    <ellipse cx={x - 1.5} cy={y + 8} rx="1.2" ry="2" fill="#fff" opacity="0.55" />
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
