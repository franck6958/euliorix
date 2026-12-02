"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { services } from "@/lib/data";
import { IconBadge } from "./Icon";

type Service = (typeof services)[number];

/**
 * Page Services : navigation collante qui suit la lecture (ligne de progression orange)
 * et une section animée par service.
 */
export function ServicesExplorer() {
  const wrap = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const root = wrap.current;
      if (!root) return;
      const secs = root.querySelectorAll<HTMLElement>("[data-service]");
      const line = window.innerHeight * 0.4;
      let idx = 0;
      secs.forEach((s, i) => {
        if (s.getBoundingClientRect().top <= line) idx = i;
      });
      const r = secs[idx].getBoundingClientRect();
      const frac = Math.min(1, Math.max(0, (line - r.top) / r.height));
      const p = Math.min(1, (idx + frac) / Math.max(1, secs.length - 1));
      nav.current?.style.setProperty("--p", p.toFixed(4));
      setActive(idx);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // Sur mobile (barre horizontale), garde la pastille active visible.
  useEffect(() => {
    const el = nav.current;
    const link = el?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!el || !link || el.scrollWidth <= el.clientWidth) return;
    const lr = link.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const target = el.scrollLeft + (lr.left - er.left) - el.clientWidth / 2 + lr.width / 2;
    el.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
  }, [active]);

  return (
    <div ref={wrap} className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[210px_1fr] lg:gap-12 lg:py-20">
      <nav
        ref={nav}
        aria-label="Parcourir les services"
        className="sticky top-[72px] z-30 -mx-5 flex gap-2 overflow-x-auto border-b border-violet-100 bg-white/90 px-5 py-3 backdrop-blur [scrollbar-width:none] sm:-mx-8 sm:px-8 lg:top-28 lg:mx-0 lg:block lg:self-start lg:overflow-visible lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none [&::-webkit-scrollbar]:hidden"
      >
        <p className="tag mb-4 hidden lg:block">Parcourir</p>
        <ol className="relative flex gap-2 lg:block lg:space-y-1 lg:pl-7">
          {/* Ligne de progression */}
          <span aria-hidden className="absolute bottom-4 left-[4px] top-4 hidden w-[2px] rounded-full bg-violet-100 lg:block">
            <span className="block h-full origin-top rounded-full bg-spark" style={{ transform: "scaleY(var(--p, 0))" }} />
          </span>
          {services.map((s, i) => {
            const on = i === active;
            const done = i < active;
            return (
              <li key={s.slug} className="relative shrink-0">
                <span
                  aria-hidden
                  className={`absolute -left-7 top-1/2 hidden h-2.5 w-2.5 -translate-y-1/2 rounded-full transition-all duration-300 lg:block ${on ? "scale-150 bg-spark ring-4 ring-spark/25" : done ? "bg-violet" : "bg-white ring-2 ring-violet-100"}`}
                />
                <a
                  href={`#${s.slug}`}
                  aria-current={on ? "true" : undefined}
                  className={`flex items-center gap-3 rounded-full px-4 py-2 font-display text-[14px] font-semibold transition-all duration-300 lg:rounded-xl lg:px-3 lg:py-2.5 ${on ? "bg-violet text-white lg:translate-x-1 lg:bg-lavande lg:text-violet" : "bg-lavande text-nuit/70 hover:bg-violet-100 hover:text-violet lg:bg-transparent"}`}
                >
                  <span className={`hidden font-mono text-xs lg:inline ${on ? "text-spark-600" : "text-violet-500"}`}>0{i + 1}</span>
                  {s.tag}
                </a>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="space-y-6">
        {services.map((s, i) => (
          <ServiceBlock key={s.slug} s={s} i={i} />
        ))}
      </div>
    </div>
  );
}

function ServiceBlock({ s, i }: { s: Service; i: number }) {
  const ref = useRef<HTMLElement>(null);
  const [on, setOn] = useState(false);
  const mirrored = i % 2 === 1;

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
      { threshold: 0.18, rootMargin: "0px 0px -8% 0px" },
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
    <article
      ref={ref}
      id={s.slug}
      data-service
      onPointerMove={onMove}
      className={`svc svc-card cut cut-lg relative scroll-mt-40 overflow-hidden rounded-3xl bg-lavande p-7 sm:p-12 lg:scroll-mt-28 ${on ? "is-in" : ""}`}
    >
      <span aria-hidden className="svc-glow pointer-events-none absolute inset-0" />
      <span
        aria-hidden
        data-a="mark"
        style={{ "--d": 150 } as React.CSSProperties}
        className={`pointer-events-none absolute -top-4 select-none font-display text-[10rem] font-extrabold leading-none text-transparent sm:text-[14rem] ${mirrored ? "left-4" : "right-4"}`}
      >
        <span className="svc-mark">0{i + 1}</span>
      </span>

      <div className={`relative grid gap-10 lg:grid-cols-[1fr_1.1fr] ${mirrored ? "lg:[&>div:first-child]:order-2" : ""}`}>
        <div>
          <div className="relative inline-flex">
            <span aria-hidden className="svc-ping absolute inset-0 rounded-2xl border-2 border-spark" />
            <span data-a="pop" className="svc-icon inline-flex" style={{ "--d": 0 } as React.CSSProperties}>
              <IconBadge name={s.icon} size="lg" active />
            </span>
          </div>
          <p data-a="rise" className="tag mt-6" style={{ "--d": 120 } as React.CSSProperties}>{s.tag}</p>
          <h2 aria-label={s.title} className="mt-2 text-2xl font-bold sm:text-3xl">
            {words.map((w, k) => (
              <span key={k} aria-hidden>
                <span className="svc-word-wrap">
                  <span className="svc-word" style={{ "--d": 200 + k * 70 } as React.CSSProperties}>{w}</span>
                </span>
                {k < words.length - 1 ? " " : ""}
              </span>
            ))}
          </h2>
          <h3 data-a="rise" className="mt-6 font-display text-sm font-bold uppercase tracking-wide !text-nuit/50" style={{ "--d": 420 } as React.CSSProperties}>Ce que c&apos;est</h3>
          <p data-a="rise" className="mt-2 text-[16px] leading-relaxed text-nuit/80" style={{ "--d": 480 } as React.CSSProperties}>{s.what}</p>
          <h3 data-a="rise" className="mt-6 font-display text-sm font-bold uppercase tracking-wide !text-nuit/50" style={{ "--d": 560 } as React.CSSProperties}>Pour qui</h3>
          <p data-a="rise" className="mt-2 text-[16px] leading-relaxed text-nuit/80" style={{ "--d": 620 } as React.CSSProperties}>{s.forWho}</p>
        </div>

        <div className="flex flex-col">
          <div data-a="rise" className="rounded-2xl bg-white p-7 shadow-sm shadow-violet/5" style={{ "--d": 300 } as React.CSSProperties}>
            <h3 className="font-display text-sm font-bold uppercase tracking-wide !text-nuit/50">Ce que vous obtenez</h3>
            <ul className="mt-4 space-y-3.5">
              {s.benefits.map((b, k) => {
                const d = 520 + k * 130;
                return (
                  <li key={b} data-a="slide" style={{ "--d": d } as React.CSSProperties} className="svc-benefit flex gap-3 text-[15px]">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet/10">
                      <svg viewBox="0 0 24 24" aria-hidden className="svc-check h-3.5 w-3.5 text-violet" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" style={{ "--d": d } as React.CSSProperties}>
                        <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} />
                      </svg>
                    </span>
                    {b}
                  </li>
                );
              })}
            </ul>
          </div>
          {s.example && (
            <div data-a="rise" className="mt-4 rounded-2xl border-l-4 border-spark bg-white/70 p-5" style={{ "--d": 900 } as React.CSSProperties}>
              <p className="tag !text-xs">Un exemple</p>
              <p className="mt-1 text-[15px] text-nuit/80">{s.example}</p>
            </div>
          )}
          <div data-a="rise" className="mt-6" style={{ "--d": 1000 } as React.CSSProperties}>
            <Link href={`/contact?service=${encodeURIComponent(s.title)}`} className="btn-violet group">
              Parler de mon projet <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1.5" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
