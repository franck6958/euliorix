/* eslint-disable @next/next/no-img-element */
import { projects } from "@/lib/data";

/** Logo de chaque client (fichiers dans /public/clients). La hauteur équilibre les logos entre eux. */
const logos: Record<string, { src: string; h: number; label?: string }> = {
  "danielle-eyango": { src: "/clients/danielle-eyango-rose.png", h: 40, label: "Danielle Eyango" },
  "monique-ngo-mayag": { src: "/clients/monique-ngo-mayag.png", h: 22 },
  "placo-pro-237": { src: "/clients/placo-pro-237.svg", h: 34 },
  aelora: { src: "/clients/aelora.png", h: 48 },
  "reolys-creative": { src: "/clients/reolys-creative.png", h: 40 },
};

function LogoList({ hidden = false }: { hidden?: boolean }) {
  return (
    <ul className="marquee-list" aria-hidden={hidden || undefined}>
      {projects.map((p) => {
        const logo = logos[p.slug];
        return (
          <li key={p.slug} className="marquee-item" title={p.name}>
            {logo ? (
              <>
                <img src={logo.src} alt={logo.label ? "" : p.name} style={{ height: logo.h }} className="w-auto" loading="lazy" />
                {logo.label && <span className="font-display text-[13px] font-extrabold uppercase tracking-[0.2em] text-nuit">{logo.label}</span>}
              </>
            ) : (
              <span className="font-display text-lg font-bold text-nuit">{p.name}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Bandeau « Ils nous ont fait confiance » : les logos défilent et passent sous l'intitulé. */
export function ClientMarquee() {
  return (
    <div className="border-t border-violet-100 bg-white/60">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-5 px-5 py-7 sm:px-8 md:flex-row md:gap-0">
        <p className="relative z-10 shrink-0 font-mono text-xs uppercase tracking-wider text-nuit/50 md:pr-6">Ils nous ont fait confiance</p>
        <div className="marquee w-full min-w-0 flex-1">
          <div className="marquee-track">
            <LogoList />
            <LogoList hidden />
          </div>
        </div>
      </div>
    </div>
  );
}
