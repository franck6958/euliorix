"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, CircleCheck, Lock, Zap } from "lucide-react";
import { projects } from "@/lib/data";

const INTERVAL_MS = 5200;

const hostOf = (p: (typeof projects)[number]) =>
  p.url ? new URL(p.url).hostname.replace(/^www\./, "") : `${p.name} · aperçu`;

/**
 * Vitrine 3D de nos réalisations : la fenêtre s'incline avec la souris,
 * les captures se dévoilent par un balayage diagonal, les cartes flottent en profondeur.
 */
export function HeroShowcase() {
  const [index, setIndex] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const n = projects.length;
  const current = projects[index];

  const goTo = (i: number) => {
    if (i === index) return;
    setPrev(index);
    setIndex(i);
  };

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => {
      if (!document.hidden) {
        setPrev(index);
        setIndex((index + 1) % n);
      }
    }, INTERVAL_MS);
    return () => clearTimeout(t);
  }, [index, paused, n]);

  // Inclinaison 3D qui suit la souris
  const onMove = (e: React.PointerEvent) => {
    const el = stage.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--rx", `${(((e.clientY - r.top) / r.height) - 0.5) * -8}deg`);
    el.style.setProperty("--ry", `${(((e.clientX - r.left) / r.width) - 0.5) * 10}deg`);
    el.style.setProperty("--gx", `${((e.clientX - r.left) / r.width) * 100}%`);
    el.style.setProperty("--gy", `${((e.clientY - r.top) / r.height) * 100}%`);
  };
  const onLeave = () => {
    setPaused(false);
    stage.current?.style.setProperty("--rx", "0deg");
    stage.current?.style.setProperty("--ry", "0deg");
  };

  return (
    <div
      className="clair hs-scene relative"
      onPointerMove={onMove}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={onLeave}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div ref={stage} className="hs-stage relative">
        {/* Halo derrière la fenêtre */}
        <div aria-hidden className="hs-halo pointer-events-none absolute -inset-6 rounded-[2rem]" />

        {/* Fenêtre */}
        <div className="hs-window relative overflow-hidden rounded-2xl bg-white ring-1 ring-violet-100">
          {/* Barre du navigateur */}
          <div className="flex items-center gap-3 border-b border-violet-100/80 bg-white/90 px-4 py-2.5 backdrop-blur">
            <div className="flex gap-1.5" aria-hidden>
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
            </div>
            <div className="mx-auto flex min-w-0 max-w-[280px] flex-1 items-center justify-center gap-1.5 overflow-hidden rounded-lg bg-lavande px-3 py-1 text-xs text-nuit/60">
              <Lock className="h-3 w-3 shrink-0 text-[#1da851]" aria-hidden />
              <span key={index} className="hs-type truncate">{hostOf(current)}</span>
            </div>
            <span className="w-[42px]" aria-hidden />
          </div>

          {/* Écran */}
          <div className="relative aspect-[1440/876] overflow-hidden bg-nuit">
            {prev !== null && (
              <Image key={`p-${prev}`} src={projects[prev].image} alt="" aria-hidden fill sizes="(min-width: 1024px) 580px, 92vw" className="hs-out object-cover object-top" />
            )}
            <div key={`c-${index}`} className={`absolute inset-0 ${prev !== null ? "hs-in" : ""}`}>
              <Image src={current.image} alt={`Site ${current.name}, réalisé par Euliorix`} fill priority sizes="(min-width: 1024px) 580px, 92vw" className="hs-zoom object-cover object-top" />
              {prev !== null && <span aria-hidden className="hs-edge pointer-events-none absolute inset-0" />}
            </div>
            {/* Reflet qui suit la souris */}
            <span aria-hidden className="hs-glare pointer-events-none absolute inset-0" />
          </div>

          {/* Légende */}
          <div className="flex items-end justify-between gap-4 px-5 pb-4 pt-4">
            <div key={index} className="min-w-0">
              <p className="hs-line font-display text-xs font-bold uppercase tracking-wider text-violet-500" style={{ animationDelay: "120ms" }}>
                {String(index + 1).padStart(2, "0")} — {current.kind}
              </p>
              <p className="hs-line mt-1 truncate font-display text-lg font-bold text-nuit" style={{ animationDelay: "220ms" }}>
                {current.name}
              </p>
            </div>
            {current.url ? (
              <a
                href={current.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex shrink-0 items-center gap-1.5 rounded-full bg-violet px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-900"
              >
                Voir le site <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
            ) : (
              <span className="shrink-0 rounded-full bg-lavande px-3 py-1.5 text-xs font-semibold text-violet">Réalisé par Euliorix</span>
            )}
          </div>

          {/* Miniatures */}
          <div className="grid grid-cols-5 gap-2 px-5 pb-5" role="group" aria-label="Choisir une réalisation">
            {projects.map((p, i) => (
              <button
                key={p.slug}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Afficher ${p.name}`}
                aria-current={i === index}
                className={`group relative overflow-hidden rounded-md text-left transition duration-300 ${i === index ? "-translate-y-0.5 ring-2 ring-violet" : "opacity-55 ring-1 ring-violet-100 hover:opacity-100"}`}
              >
                <span className="relative block aspect-[16/10]">
                  <Image src={p.image} alt="" fill sizes="100px" className="object-cover object-top transition-transform duration-500 group-hover:scale-110" />
                </span>
                <span className="absolute inset-x-0 bottom-0 h-[3px] bg-white/60">
                  {i === index && (
                    <span
                      key={`${index}-${paused}`}
                      className="hero-progress block h-full w-full origin-left bg-spark"
                      style={{ animationDuration: `${INTERVAL_MS}ms`, animationPlayState: paused ? "paused" : "running" }}
                    />
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Cartes flottantes, en avant-plan (parallaxe) */}
        <div className="hs-float hs-depth-1 absolute -left-6 -bottom-8 z-20 hidden items-center gap-3 rounded-xl bg-white/95 py-2.5 pl-2.5 pr-4 shadow-xl shadow-violet/15 ring-1 ring-violet-100 backdrop-blur sm:flex lg:-left-12">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#e8f8ee]">
            <CircleCheck className="h-5 w-5 text-[#1da851]" />
          </span>
          <div className="leading-tight">
            <p className="font-display text-sm font-bold text-nuit">Adapté au mobile</p>
            <p className="text-xs text-nuit/55">Sur tous les écrans</p>
          </div>
        </div>

        <div className="hs-float hs-depth-2 absolute -right-4 top-3 z-20 hidden items-center gap-2.5 rounded-xl bg-nuit py-2.5 pl-2.5 pr-4 text-white shadow-xl shadow-nuit/25 sm:flex lg:-right-10" style={{ animationDelay: "-2.5s" }}>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-spark/15">
            <Zap className="h-4 w-4 text-spark" />
          </span>
          <div className="leading-tight">
            <p className="font-display text-sm font-bold">Rapide &amp; sécurisé</p>
            <p className="text-xs text-white/60">Bien référencé sur Google</p>
          </div>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">{current.name}, {current.kind}</p>
    </div>
  );
}
