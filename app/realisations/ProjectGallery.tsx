"use client";
import { useState } from "react";
import { projects, type ProjectType } from "@/lib/data";
import { ProjectCard } from "@/components/ProjectCard";

const filters: ("Tous" | ProjectType)[] = ["Tous", "Site vitrine", "Site personnel", "Boutique en ligne", "Site d'agence"];

export function ProjectGallery() {
  const [active, setActive] = useState<(typeof filters)[number]>("Tous");
  const list = active === "Tous" ? projects : projects.filter((p) => p.types.includes(active));

  return (
    <>
      <div role="group" aria-label="Filtrer par type de projet" className="mb-10 flex flex-wrap gap-2">
        {filters.map((f) => {
          const on = f === active;
          const count = f === "Tous" ? projects.length : projects.filter((p) => p.types.includes(f)).length;
          return (
            <button
              key={f}
              type="button"
              aria-pressed={on}
              onClick={() => setActive(f)}
              className={`rounded-full px-5 py-2.5 font-display text-sm font-semibold transition-colors ${on ? "bg-violet text-white" : "bg-lavande text-violet hover:bg-violet-100"}`}
            >
              {f} <span className={`ml-1 font-mono text-xs ${on ? "text-spark" : "text-violet-500"}`}>{count}</span>
            </button>
          );
        })}
      </div>
      <p className="sr-only" aria-live="polite">{list.length} réalisation(s) affichée(s)</p>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p, i) => (
          <ProjectCard key={p.slug} project={p} priority={i < 3} />
        ))}
      </div>
    </>
  );
}
