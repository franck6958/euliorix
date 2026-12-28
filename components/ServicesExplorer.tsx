"use client";
import Link from "@/components/Lien";
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { services } from "@/lib/data";
import { IconBadge } from "./Icon";

type Service = (typeof services)[number];

/** Les cartes de la page Services : même mise en page, animées à leur arrivée à l'écran. */
export function ServicesExplorer() {
  return (
    <div>
      <div className="mx-auto max-w-6xl space-y-6 px-3 py-12 sm:px-8 sm:py-20">
        {services.map((s) => (
          <ServiceCard key={s.slug} s={s} />
        ))}
      </div>
    </div>
  );
}

const d = (ms: number) => ({ "--d": ms }) as React.CSSProperties;

function ServiceCard({ s }: { s: Service }) {
  const ref = useRef<HTMLElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = ref.current;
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
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function onMove(e: React.PointerEvent<HTMLElement>) {
    const el = ref.current;
    if (!el || e.pointerType === "touch") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  }

  const words = s.title.split(" ");

  return (
    <section
      ref={ref}
      id={s.slug}
      onPointerMove={onMove}
      className={`svc svc-card verre-panneau verre-service scroll-mt-28 grid gap-8 px-5 py-8 sm:gap-10 sm:p-12 lg:grid-cols-[1fr_1.1fr] ${on ? "is-in" : ""}`}
    >
      <span aria-hidden className="svc-glow pointer-events-none absolute inset-0 rounded-[inherit]" />

      <div className="relative">
        <div className="relative inline-flex">
          <span aria-hidden className="svc-ping absolute inset-0 rounded-2xl border-2 border-spark" />
          <span data-a="pop" className="svc-icon inline-flex" style={d(0)}>
            <IconBadge name={s.icon} size="lg" />
          </span>
        </div>
        <p data-a="rise" className="tag mt-6" style={d(120)}>{s.tag}</p>
        <h2 aria-label={s.title} className="mt-2 text-2xl font-bold sm:text-3xl">
          {words.map((w, k) => (
            <span key={k} aria-hidden>
              <span className="svc-word-wrap">
                <span className="svc-word" style={d(200 + k * 70)}>{w}</span>
              </span>
              {k < words.length - 1 ? " " : ""}
            </span>
          ))}
        </h2>
        <h3 data-a="rise" className="mt-6 font-display text-sm font-bold uppercase tracking-wide !text-nuit/50" style={d(420)}>Ce que c&apos;est</h3>
        <p data-a="rise" className="mt-2 text-[16px] leading-relaxed text-nuit/80" style={d(480)}>{s.what}</p>
        <h3 data-a="rise" className="mt-6 font-display text-sm font-bold uppercase tracking-wide !text-nuit/50" style={d(560)}>Pour qui</h3>
        <p data-a="rise" className="mt-2 text-[16px] leading-relaxed text-nuit/80" style={d(620)}>{s.forWho}</p>
      </div>

      <div className="relative flex flex-col">
        <div data-a="rise" className="rounded-2xl bg-white p-5 ring-1 ring-violet-100 sm:p-7" style={d(300)}>
          <h3 className="font-display text-sm font-bold uppercase tracking-wide !text-nuit/50">Ce que vous obtenez</h3>
          <ul className="mt-4 space-y-3">
            {s.benefits.map((b, k) => {
              const delay = 520 + k * 130;
              return (
                <li key={b} data-a="slide" style={d(delay)} className="flex gap-3 text-[15px]">
                  <svg viewBox="0 0 24 24" aria-hidden className="svc-check mt-0.5 h-5 w-5 shrink-0 text-violet" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" style={d(delay)}>
                    <path d="M20 6 9 17l-5-5" pathLength={1} />
                  </svg>
                  {b}
                </li>
              );
            })}
          </ul>
        </div>
        {s.example && (
          <div data-a="rise" className="mt-4 rounded-2xl border-l-4 border-spark bg-white/60 p-5" style={d(900)}>
            <p className="tag !text-xs">Un exemple</p>
            <p className="mt-1 text-[15px] text-nuit/80">{s.example}</p>
          </div>
        )}
        <div data-a="rise" className="mt-6 self-start" style={d(1000)}>
          <Link href={`/contact?service=${encodeURIComponent(s.title)}`} className="btn-violet group">
            Parler de mon projet <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
