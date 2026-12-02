"use client";
import { useRef, useState } from "react";
import { steps } from "@/lib/data";
import { Reveal } from "./Reveal";
import { Sparkle } from "./Sparkle";

/**
 * Les 4 étapes. Au survol d'une étape :
 *  - la carte se soulève et s'incline légèrement vers le curseur,
 *  - une lueur chaude suit la souris à l'intérieur de la carte,
 *  - la ligne orange se remplit de l'étape 1 jusqu'à l'étape survolée,
 *  - le numéro pulse, l'étincelle apparaît et un grand numéro filigrane monte.
 */
export function ProcessSteps() {
  const [active, setActive] = useState<number | null>(null);

  return (
    <ol className="grid gap-3 sm:gap-5 md:grid-cols-2 lg:grid-cols-4" onMouseLeave={() => setActive(null)}>
      {steps.map((s, i) => (
        <Step key={s.title} index={i} title={s.title} text={s.text} active={active} setActive={setActive} last={i === steps.length - 1} />
      ))}
    </ol>
  );
}

function Step({ index, title, text, active, setActive, last }: { index: number; title: string; text: string; active: number | null; setActive: (i: number | null) => void; last: boolean }) {
  const card = useRef<HTMLDivElement>(null);
  const isActive = active === index;
  const reached = active !== null && index <= active; // étapes « parcourues »
  const dimmed = active !== null && index > active;

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = card.current;
    if (!el || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    el.style.setProperty("--mx", `${x}px`);
    el.style.setProperty("--my", `${y}px`);
    el.style.setProperty("--rx", `${((y / r.height) - 0.5) * -7}deg`);
    el.style.setProperty("--ry", `${((x / r.width) - 0.5) * 7}deg`);
  }

  function onLeave() {
    const el = card.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  }

  return (
    <Reveal as="li" delay={index * 90} className="relative [perspective:1000px]">
      {/* Ligne qui relie cette étape à la suivante (grand écran) */}
      {!last && (
        <span aria-hidden className="pointer-events-none absolute left-[68px] top-[48px] z-0 hidden h-[2px] w-[calc(100%-68px+1.25rem+28px)] overflow-hidden rounded-full bg-white/15 lg:block">
          <span className="step-line block h-full origin-left bg-gradient-to-r from-spark to-spark/60" style={{ transform: `scaleX(${active !== null && index < active ? 1 : 0})` }} />
        </span>
      )}

      <div
        ref={card}
        onMouseEnter={() => setActive(index)}
        onPointerMove={onMove}
        onMouseLeave={onLeave}
        className={`step-card cut relative h-full rounded-2xl p-5 ring-1 sm:p-7 ${isActive ? "is-active ring-spark/50" : "ring-white/10"} ${dimmed ? "is-dimmed" : ""}`}
      >
        {/* Lueur qui suit la souris */}
        <span aria-hidden className="step-glow pointer-events-none absolute inset-0 rounded-2xl" />

        {/* Grand numéro en filigrane */}
        <span aria-hidden className="step-watermark pointer-events-none absolute -bottom-6 right-3 select-none font-display text-[8rem] font-extrabold leading-none">
          {index + 1}
        </span>

        {/* Étincelle */}
        <span aria-hidden className={`step-spark absolute right-5 top-5 ${isActive ? "is-on" : ""}`}>
          <Sparkle className="h-5 w-5" animate={isActive} />
        </span>

        <div className="relative grid grid-cols-[auto_1fr] items-center gap-x-4 sm:block">
          <span className="step-badge relative flex h-10 w-10 items-center justify-center rounded-full bg-spark font-display text-base font-bold text-nuit">
            {reached && <span aria-hidden className="step-ring absolute inset-0 rounded-full" />}
            {index + 1}
          </span>
          <h3 className="relative w-fit text-lg font-bold !text-white sm:mt-5 sm:text-xl">
            {title}
            <span aria-hidden className="step-underline absolute -bottom-1.5 left-0 h-[3px] w-full origin-left rounded-full bg-spark" />
          </h3>
          <p className="step-text col-span-2 mt-3 text-[15px] leading-relaxed">{text}</p>
        </div>
      </div>
    </Reveal>
  );
}
