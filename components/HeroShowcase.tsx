"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { projects } from "@/lib/data";

const FLIP_MS = 1150;
const INTERVAL_MS = 4200;
const RINGS = 11;

/** Cahier à spirale : chaque page montre une réalisation, et les pages tournent l'une après l'autre. */
export function HeroShowcase() {
  const [index, setIndex] = useState(0);
  const [flipping, setFlipping] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [nextOverride, setNextOverride] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const n = projects.length;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const goTo = useCallback(
    (target: number) => {
      if (flipping || target === index) return;
      if (reduced) {
        setIndex(target);
        return;
      }
      // La page du dessous devient la cible, puis la page du dessus tourne.
      setNextOverride(target);
      setFlipping(true);
      timer.current = setTimeout(() => {
        setIndex(target);
        setFlipping(false);
        setNextOverride(null);
      }, FLIP_MS);
    },
    [flipping, index, reduced],
  );

  const next = nextOverride ?? (index + 1) % n;

  useEffect(() => {
    if (paused || flipping) return;
    const t = setTimeout(() => {
      if (!document.hidden) goTo((index + 1) % n);
    }, INTERVAL_MS);
    return () => clearTimeout(t);
  }, [index, paused, flipping, goTo, n]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const current = projects[index];

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="notebook relative" style={{ perspective: "1800px" }}>
        {/* Feuilles du dessous, pour l'épaisseur du cahier */}
        <div aria-hidden className="absolute inset-x-3 -bottom-2 top-4 rounded-b-2xl rounded-t-md bg-white/70 shadow-sm ring-1 ring-violet-100" />
        <div aria-hidden className="absolute inset-x-6 -bottom-4 top-6 rounded-b-2xl rounded-t-md bg-white/50 ring-1 ring-violet-100" />

        {/* Gabarit invisible qui donne sa hauteur au cahier */}
        <Sheet project={projects[0]} className="invisible" />

        {projects.map((p, i) => {
          const isTop = i === index;
          const isUnder = i === next && (flipping || reduced);
          const visible = isTop || i === next;
          return (
            <div
              key={p.slug}
              aria-hidden={!isTop}
              className={`absolute inset-0 ${reduced ? "transition-opacity duration-700" : ""}`}
              style={{
                zIndex: isTop ? 3 : i === next ? 2 : 1,
                // Pas d'opacité sur l'élément 3D : elle aplatirait la page qui tourne.
                ...(reduced ? { opacity: visible ? 1 : 0 } : { visibility: visible ? "visible" : "hidden" }),
                transformOrigin: "50% 0%",
                transformStyle: "preserve-3d",
                animation: isTop && flipping ? `page-turn ${FLIP_MS}ms cubic-bezier(.4,.1,.2,1) forwards` : undefined,
              }}
            >
              <Sheet project={p} priority={i < 2} />
              {/* Dos de la feuille, visible pendant qu'elle passe au-dessus de la spirale */}
              {!reduced && (
                <span
                  aria-hidden
                  className={`page-back absolute inset-0 rounded-b-2xl rounded-t-md ${isTop && flipping ? "is-turning" : ""}`}
                  style={{ animationDuration: `${FLIP_MS}ms` }}
                />
              )}
              {/* Lumière sur la page qui tourne */}
              {isTop && flipping && <span aria-hidden className="page-shine pointer-events-none absolute inset-0 rounded-b-2xl rounded-t-md [backface-visibility:hidden]" style={{ animationDuration: `${FLIP_MS}ms` }} />}
              {/* Ombre portée sur la page du dessous */}
              {isUnder && !reduced && <span aria-hidden className="page-shadow pointer-events-none absolute inset-0 rounded-b-2xl rounded-t-md" style={{ animationDuration: `${FLIP_MS}ms` }} />}
            </div>
          );
        })}

        {/* Spirale */}
        <div aria-hidden className="pointer-events-none absolute inset-x-8 -top-3 z-10 flex justify-between">
          {Array.from({ length: RINGS }).map((_, i) => (
            <span key={i} className="relative block h-7 w-3">
              <span className="absolute bottom-0 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-nuit/80" />
              <span className="absolute left-0 top-0 h-6 w-3 rounded-full border-[2.5px] border-violet-300 bg-gradient-to-r from-white/40 to-transparent shadow-[1px_1px_0_rgba(26,11,31,.25)]" />
            </span>
          ))}
        </div>
      </div>

      {/* Sélecteur de réalisation */}
      <div className="relative z-10 mt-8 flex items-center justify-center gap-2" role="group" aria-label="Choisir une réalisation">
        {projects.map((p, i) => (
          <button
            key={p.slug}
            type="button"
            onClick={() => goTo(i)}
            aria-label={`Afficher ${p.name}`}
            aria-current={i === index}
            className={`h-2.5 rounded-full transition-all duration-500 ${i === index ? "w-8 bg-violet" : "w-2.5 bg-violet-300/60 hover:bg-violet-300"}`}
          />
        ))}
      </div>
      <p className="sr-only" aria-live="polite">{current.name}, {current.kind}</p>
    </div>
  );
}

function Sheet({ project, priority = false, className = "" }: { project: (typeof projects)[number]; priority?: boolean; className?: string }) {
  return (
    <div className={`flex h-full flex-col overflow-hidden rounded-b-2xl rounded-t-md bg-white shadow-2xl shadow-violet/20 ring-1 ring-violet-100 [backface-visibility:hidden] ${className}`}>
      <div className="h-5 bg-white" />
      <div className="mx-4 overflow-hidden rounded-lg ring-1 ring-violet-100">
        <div className="flex items-center gap-1.5 border-b border-violet-100 bg-lavande px-3 py-2">
          <span className="h-2 w-2 rounded-full bg-violet-300" />
          <span className="h-2 w-2 rounded-full bg-violet-100" />
          <span className="h-2 w-2 rounded-full bg-violet-100" />
        </div>
        <div className="relative aspect-[1440/876] bg-lavande">
          <Image src={project.image} alt={`Site ${project.name}, réalisé par Euliorix`} fill priority={priority} sizes="(min-width: 1024px) 520px, 90vw" className="object-cover object-top" />
        </div>
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 px-5 py-4">
        <div className="min-w-0">
          <p className="truncate font-display text-base font-bold leading-tight text-violet">{project.name}</p>
          <p className="truncate text-sm text-nuit/60">{project.kind}</p>
        </div>
        <span className="hidden shrink-0 rounded-full bg-lavande px-3 py-1 text-xs font-semibold text-violet sm:inline">Réalisé par Euliorix</span>
      </div>
    </div>
  );
}
