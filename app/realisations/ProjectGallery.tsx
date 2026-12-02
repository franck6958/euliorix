"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { projects, type ProjectType } from "@/lib/data";
import { ProjectCard } from "@/components/ProjectCard";

const filters: ("Tous" | ProjectType)[] = ["Tous", "Site vitrine", "Site personnel", "Boutique en ligne", "Site d'agence"];

export function ProjectGallery() {
  const [active, setActive] = useState<(typeof filters)[number]>("Tous");
  const list = active === "Tous" ? projects : projects.filter((p) => p.types.includes(active));

  // Pastille violette qui glisse sous le filtre actif
  const row = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; y: number; w: number; h: number } | null>(null);

  useLayoutEffect(() => {
    const measure = () => {
      const btn = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (btn) setPill({ x: btn.offsetLeft, y: btn.offsetTop, w: btn.offsetWidth, h: btn.offsetHeight });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active]);

  return (
    <>
      <div ref={row} role="group" aria-label="Filtrer par type de projet" className="snap-row relative -mx-5 mb-8 flex gap-2 px-5 sm:mx-0 sm:mb-10 sm:flex-wrap sm:px-0">
        {pill && (
          <span
            aria-hidden
            className="gal-pill absolute left-0 top-0 rounded-full bg-violet shadow-lg shadow-violet/25"
            style={{ transform: `translate(${pill.x}px, ${pill.y}px)`, width: pill.w, height: pill.h }}
          />
        )}
        {filters.map((f, i) => {
          const on = f === active;
          const count = f === "Tous" ? projects.length : projects.filter((p) => p.types.includes(f)).length;
          return (
            <button
              key={f}
              type="button"
              aria-pressed={on}
              onClick={() => setActive(f)}
              style={{ "--d": 150 + i * 80 } as React.CSSProperties}
              className={`hero-fade relative z-10 shrink-0 whitespace-nowrap rounded-full px-4 py-2 font-display text-sm font-semibold transition-colors duration-300 sm:px-5 sm:py-2.5 ${on ? (pill ? "text-white" : "bg-violet text-white") : "bg-lavande text-violet hover:bg-violet-100"}`}
            >
              {f} <span className={`ml-1 font-mono text-xs transition-colors duration-300 ${on ? "text-spark" : "text-violet-500"}`}>{count}</span>
            </button>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">{list.length} réalisation(s) affichée(s)</p>
      {/* La clé change avec le filtre : les cartes se réaniment en cascade */}
      <div key={active} className="grid gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
        {list.map((p, i) => (
          <GalleryCard key={p.slug} index={i}>
            <ProjectCard project={p} priority={i < 3} />
          </GalleryCard>
        ))}
      </div>
    </>
  );
}

/** Enveloppe animée d'une carte : entrée en douceur, rideau qui dévoile la capture, inclinaison et reflet au survol. */
function GalleryCard({ index, children }: { index: number; children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const tilt = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = outer.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setOn(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = tilt.current;
    if (!el || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty("--rx", `${(-y * 8).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${(x * 8).toFixed(2)}deg`);
  }

  function onLeave() {
    tilt.current?.style.setProperty("--rx", "0deg");
    tilt.current?.style.setProperty("--ry", "0deg");
  }

  return (
    <div ref={outer} className={`gal-item ${on ? "is-in" : ""}`} style={{ "--d": (index % 3) * 130 } as React.CSSProperties}>
      <div ref={tilt} onPointerMove={onMove} onPointerLeave={onLeave} className="gal-tilt cut relative h-full rounded-2xl">
        {children}
        {/* Double rideau qui dévoile la capture */}
        <span aria-hidden className="gal-curtain gal-curtain-spark pointer-events-none absolute inset-x-0 top-0 aspect-[1440/876] bg-spark" />
        <span aria-hidden className="gal-curtain gal-curtain-violet pointer-events-none absolute inset-x-0 top-0 aspect-[1440/876] bg-violet" />
        {/* Reflet lumineux au survol */}
        <span aria-hidden className="gal-glare pointer-events-none absolute inset-x-0 top-0 aspect-[1440/876] overflow-hidden">
          <span className="gal-glare-band absolute inset-y-0 -left-1/2 w-1/2" />
        </span>
      </div>
    </div>
  );
}
