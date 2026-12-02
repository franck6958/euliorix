"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { formatPrice } from "@/lib/data";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Prix qui défile de 0 jusqu'à sa valeur quand il arrive à l'écran (valeur finale sans JavaScript). */
export function CountUp({ value, delay = 0, duration = 1500, className = "" }: { value: number; delay?: number; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.textContent = formatPrice(0);
    let raf = 0;
    let timer = 0;
    const run = () => {
      const t0 = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - t0) / duration);
        const eased = 1 - Math.pow(2, -10 * t); // départ rapide, arrivée en douceur
        const v = t >= 1 ? value : Math.round((value * eased) / 1000) * 1000;
        el.textContent = formatPrice(v);
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          io.disconnect();
          timer = window.setTimeout(run, delay);
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [value, delay, duration]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {formatPrice(value)}
    </span>
  );
}
