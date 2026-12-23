"use client";
import { useEffect, useRef } from "react";
import { useFestive } from "@/lib/festive";

type Flake = { x: number; y: number; r: number; vy: number; drift: number; phase: number; rot: number; vr: number; crystal: boolean; a: number };

/**
 * Neige qui tombe sur tout le site pendant la période des fêtes (lib/festive.ts).
 * Canvas léger, sans effet sur les clics ; en pause quand l'onglet est caché,
 * désactivée si le visiteur préfère réduire les animations.
 */
export function Snow() {
  const on = useFestive();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!on) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let w = 0, h = 0, raf = 0, last = performance.now();
    let flakes: Flake[] = [];

    const make = (top: boolean): Flake => {
      const crystal = Math.random() < 0.22;
      const r = crystal ? 4 + Math.random() * 3 : 1.4 + Math.random() * 2.6;
      return {
        x: Math.random() * w,
        y: top ? -10 - Math.random() * 40 : Math.random() * h,
        r,
        vy: 18 + r * 7 + Math.random() * 14,
        drift: 10 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 1.2,
        crystal,
        a: 0.65 + Math.random() * 0.35,
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(90, Math.max(35, (w * h) / 16000)));
      while (flakes.length < count) flakes.push(make(false));
      flakes.length = count;
    };

    const drawCrystal = (f: Flake) => {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        ctx.rotate(Math.PI / 3);
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -f.r);
        ctx.moveTo(0, -f.r * 0.55);
        ctx.lineTo(f.r * 0.3, -f.r * 0.8);
        ctx.moveTo(0, -f.r * 0.55);
        ctx.lineTo(-f.r * 0.3, -f.r * 0.8);
      }
      ctx.stroke();
      ctx.restore();
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.shadowColor = "rgba(95, 29, 109, 0.45)";
      ctx.shadowBlur = 3;
      ctx.lineWidth = 1.1;
      ctx.lineCap = "round";
      for (let i = 0; i < flakes.length; i++) {
        let f = flakes[i];
        f.phase += dt * 1.3;
        f.y += f.vy * dt;
        f.x += Math.sin(f.phase) * f.drift * dt;
        f.rot += f.vr * dt;
        if (f.y > h + 12 || f.x < -20 || f.x > w + 20) f = flakes[i] = make(true);
        ctx.globalAlpha = f.a;
        if (f.crystal) {
          ctx.strokeStyle = "#ffffff";
          drawCrystal(f);
        } else {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    resize();
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [on]);

  if (!on) return null;
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 h-full w-full" />;
}
