/* eslint-disable @next/next/no-img-element */
import Link from "@/components/Lien";
import { ArrowUpRight } from "lucide-react";
import { projects } from "@/lib/data";
import { Reveal } from "@/components/Reveal";

/** Logo de chaque client (fichiers dans /public/clients). La hauteur équilibre les logos entre eux. */
const logos: Record<string, { src: string; h: number; label?: string }> = {
  "danielle-eyango": { src: "/clients/danielle-eyango-rose.png", h: 34, label: "Danielle Eyango" },
  "monique-ngo-mayag": { src: "/clients/monique-ngo-mayag.png", h: 24 },
  "placo-pro-237": { src: "/clients/placo-pro-237.svg", h: 30 },
  aelora: { src: "/clients/aelora.png", h: 44 },
  "reolys-creative": { src: "/clients/reolys-creative.png", h: 34 },
};

/** Les clients répétés deux fois, pour que la bande reste pleine sur les grands écrans. */
const row = [...projects, ...projects];

function Tiles({ hidden = false }: { hidden?: boolean }) {
  return (
    <ul className="cm-list" aria-hidden={hidden || undefined}>
      {row.map((p, i) => {
        const logo = logos[p.slug];
        const copy = hidden || i >= projects.length;
        return (
          <li key={`${p.slug}-${i}`} data-copy={copy || undefined}>
            <Link
              href="/realisations"
              title={p.name}
              tabIndex={copy ? -1 : undefined}
              aria-hidden={copy || undefined}
              className="clair group relative flex h-28 w-48 flex-col items-center justify-center rounded-2xl bg-white"
            >
              {/* Logo : gris au repos, en couleur au survol */}
              <span className="flex flex-col items-center gap-1.5 opacity-60 grayscale transition duration-500 group-hover:-translate-y-3 group-hover:opacity-100 group-hover:grayscale-0">
                {logo ? (
                  <>
                    <img src={logo.src} alt={logo.label || copy ? "" : p.name} style={{ height: logo.h }} className="w-auto max-w-[140px] object-contain" loading="lazy" />
                    {logo.label && <span className="font-display text-[10px] font-extrabold uppercase tracking-[0.18em] text-nuit">{logo.label}</span>}
                  </>
                ) : (
                  <span className="font-display text-base font-bold text-nuit">{p.name}</span>
                )}
              </span>

              {/* Type de projet, qui monte au survol */}
              <span className="absolute inset-x-0 bottom-2.5 flex translate-y-3 items-center justify-center gap-1 text-[11px] font-semibold text-violet opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                {p.kind} <ArrowUpRight className="h-3 w-3" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** « Ils nous ont fait confiance » : intitulé fixe, cartes logo qui défilent en continu. */
export function ClientMarquee() {
  return (
    <div className="relative border-t border-violet-100">
      <div className="mx-auto grid max-w-6xl items-center gap-6 px-5 py-10 sm:px-8 lg:grid-cols-[340px_1fr] lg:gap-8 lg:py-12">
        <Reveal>
          <p className="tag whitespace-nowrap">Ils nous ont fait confiance</p>
          <p className="mt-3 font-display text-xl font-bold leading-snug text-nuit">
            <span className="text-violet">{projects.length} projets</span> livrés et en ligne.
          </p>
          <p className="mt-1.5 text-sm text-nuit/55">Auteures, artisans, marques et agences.</p>
        </Reveal>

        <div className="cm-marquee -mx-5 min-w-0 sm:mx-0">
          <div className="cm-track">
            <Tiles />
            <Tiles hidden />
          </div>
        </div>
      </div>
    </div>
  );
}
