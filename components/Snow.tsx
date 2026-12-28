"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useFestive } from "@/lib/festive";
import { useSignedIn } from "./signedIn";

/** z : distance, de 0 (loin : petit, lent, pâle) à 1 (tout près de l'œil : gros, rapide, flou). */
type Flake = { x: number; y: number; z: number; size: number; vy: number; sway: number; freq: number; phase: number; rot: number; vr: number; a: number; sprite: HTMLCanvasElement };

const PX = 64;
/** Flocon ouateux : un amas irrégulier de petits cristaux aux bords doux. « blur » de 0 (net) à 1 (hors de la mise au point). */
function makeSprite(blur: number) {
  const c = document.createElement("canvas");
  c.width = c.height = PX;
  const g = c.getContext("2d");
  if (!g) return c;
  const dab = (x: number, y: number, r: number, rgb: string, a: number, core: number) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${rgb},${a})`);
    grad.addColorStop(core, `rgba(${rgb},${a * 0.85})`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const m = PX / 2;
  // Ombre froide très légère : c'est elle qui garde la neige visible sur les fonds blancs.
  dab(m, m, m, "120,130,170", 0.42, 0.3);
  if (blur > 0.5) {
    dab(m, m, m * 0.8, "255,255,255", 0.9, 0.35);
    return c;
  }
  const clumps = 9 + Math.floor(Math.random() * 6);
  for (let k = 0; k < clumps; k++) {
    const t = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * m * 0.5;
    dab(m + Math.cos(t) * d, m + Math.sin(t) * d, m * (0.16 + Math.random() * 0.2), "255,255,255", 0.9, 0.2);
  }
  dab(m, m, m * 0.5, "255,255,255", 1, 0.25);
  return c;
}

/**
 * Neige qui tombe sur le site pendant la période des fêtes (lib/festive.ts).
 * Rendu réaliste : profondeur, flocons ouateux, rafales de vent communes à tous les flocons.
 * Canvas léger, sans effet sur les clics ; en pause quand l'onglet est caché, absente du tableau de bord,
 * désactivée si le visiteur préfère réduire les animations.
 */
export function Snow() {
  const festive = useFestive();
  const signedIn = useSignedIn();
  const path = usePathname();
  const on = festive && !(signedIn && path.startsWith("/espace-client"));
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!on) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let w = 0, h = 0, raf = 0, last = performance.now(), time = Math.random() * 100;
    let flakes: Flake[] = [];
    const sharp = Array.from({ length: 8 }, () => makeSprite(0));
    const soft = makeSprite(1);

    const make = (top: boolean): Flake => {
      const z = Math.pow(Math.random(), 2.1); // beaucoup de flocons lointains, très peu de proches
      const near = z > 0.86;
      const size = near ? 20 + Math.random() * 14 : 4 + z * 15 + Math.random() * 2;
      return {
        x: Math.random() * (w + 200) - 100,
        y: top ? -size - Math.random() * h * 0.15 : Math.random() * h,
        z,
        size,
        vy: 32 + z * 88 + Math.random() * 16,
        sway: 6 + z * 20 + Math.random() * 8,
        freq: 0.5 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 1.1,
        a: near ? 0.5 : 0.6 + z * 0.4,
        sprite: near ? soft : sharp[Math.floor(Math.random() * sharp.length)],
      };
    };
    const byDepth = () => flakes.sort((a, b) => a.z - b.z);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(210, Math.max(60, (w * h) / 6500)));
      while (flakes.length < count) flakes.push(make(false));
      flakes.length = count;
      byDepth();
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      // Vent : une brise qui change lentement, avec de temps en temps une rafale
      const wind = Math.sin(time * 0.13) * 16 + Math.sin(time * 0.37 + 1.7) * 11 + Math.pow(Math.max(0, Math.sin(time * 0.21 + 0.6)), 6) * 46;
      ctx.clearRect(0, 0, w, h);
      let again = false;
      for (let i = 0; i < flakes.length; i++) {
        let f = flakes[i];
        f.phase += dt * f.freq * Math.PI;
        f.y += (f.vy + Math.cos(f.phase * 2) * f.sway * 0.25) * dt;
        f.x += (wind * (0.35 + f.z) + Math.sin(f.phase) * f.sway) * dt;
        f.rot += f.vr * dt;
        if (f.y > h + f.size) { f = flakes[i] = make(true); again = true; }
        else if (f.x > w + 110) f.x = -100;
        else if (f.x < -110) f.x = w + 100;
        ctx.save();
        ctx.globalAlpha = f.a;
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.scale(1, 0.91 + 0.09 * Math.cos(f.phase)); // le flocon bascule en tombant
        ctx.drawImage(f.sprite, -f.size / 2, -f.size / 2, f.size, f.size);
        ctx.restore();
      }
      if (again) byDepth();
      // Rien ne tombe devant la démonstration ni devant les formulaires : ils restent lisibles.
      document.querySelectorAll(".es-scene-demo, .verre-connexion, .sans-neige").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < h && r.bottom > 0) ctx.clearRect(r.left, r.top, r.width, r.height);
      });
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
