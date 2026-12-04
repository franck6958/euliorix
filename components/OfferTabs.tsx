"use client";
import { useEffect, useState } from "react";
import { Briefcase, Code2, Database } from "lucide-react";
import { type Offer } from "@/lib/data";
import { OfferCard } from "./OfferCard";
import { Stage } from "./AboutMotion";

export type OfferGroup = { id: string; tag: string; intro: string; offers: Offer[] };

const icons: Record<string, React.ReactNode> = {
  web: <Code2 className="h-4 w-4" />,
  metier: <Briefcase className="h-4 w-4" />,
  gestion: <Database className="h-4 w-4" />,
};

/** Les familles d'offres dans des onglets : tout est dans la page, une famille visible à la fois. */
export function OfferTabs({ groups }: { groups: OfferGroup[] }) {
  const [tab, setTab] = useState(groups[0].id);

  // Un lien vers /offres#metier ou /offres#gestion ouvre directement le bon onglet.
  useEffect(() => {
    const open = () => {
      const h = window.location.hash.slice(1);
      if (groups.some((g) => g.id === h)) setTab(h);
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [groups]);

  function onKey(e: React.KeyboardEvent, i: number) {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = groups[(i + d + groups.length) % groups.length];
    setTab(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  }

  return (
    <div>
      <div role="tablist" aria-label="Familles d'offres" className="snap-row -mx-5 mb-4 flex gap-2 px-5 sm:mx-0 sm:justify-center sm:px-0">
        {groups.map((g, i) => {
          const on = g.id === tab;
          return (
            <button
              key={g.id}
              id={`tab-${g.id}`}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls={`panel-${g.id}`}
              tabIndex={on ? 0 : -1}
              onClick={() => setTab(g.id)}
              onKeyDown={(e) => onKey(e, i)}
              className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-5 py-2.5 font-display text-sm font-semibold transition-colors ${
                on ? "bg-violet text-white shadow-lg shadow-violet/20" : "bg-lavande text-violet hover:bg-violet-100"
              }`}
            >
              {icons[g.id]} {g.tag}
              <span className={`rounded-full px-1.5 font-mono text-[11px] ${on ? "bg-white/15" : "bg-white"}`}>{g.offers.length}</span>
            </button>
          );
        })}
      </div>

      {groups.map((g) => {
        const odd = g.offers.length % 2 === 1;
        return (
          <div key={g.id} id={`panel-${g.id}`} role="tabpanel" aria-labelledby={`tab-${g.id}`} hidden={g.id !== tab}>
            <p className="mx-auto mb-8 max-w-2xl text-center text-[15px] text-nuit/65 sm:mb-12">{g.intro}</p>
            <div className={`flex flex-wrap items-stretch justify-center gap-4 sm:gap-6 ${g.id === "web" ? "lg:flex-nowrap" : ""}`}>
              {g.offers.map((o, i) => (
                <Stage
                  key={o.name}
                  className={`of-wrap w-full ${odd ? "md:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)]" : "md:w-[calc(50%-12px)] lg:max-w-[540px]"}`}
                >
                  <OfferCard offer={o} index={i % 3} />
                </Stage>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
