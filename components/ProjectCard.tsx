import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { projects } from "@/lib/data";

export function ProjectCard({ project, priority = false }: { project: (typeof projects)[number]; priority?: boolean }) {
  return (
    <article className="cut group flex h-full flex-col overflow-hidden rounded-2xl bg-lavande transition-shadow hover:shadow-xl hover:shadow-violet/10">
      <div className="relative aspect-[1440/876] overflow-hidden bg-violet-100">
        <Image
          src={project.image}
          alt={`Capture d'écran du site ${project.name}`}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
          className="object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
        />
      </div>
      <div className="flex flex-1 flex-col p-6">
        <p className="tag !text-xs">&lt;{project.kind.toLowerCase()} /&gt;</p>
        <h3 className="mt-1 text-xl font-bold">{project.name}</h3>
        <p className="mt-2 flex-1 text-[15px] leading-relaxed text-nuit/70">{project.summary}</p>
        {project.url ? (
          <a href={project.url} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-1.5 font-display text-[15px] font-semibold text-violet hover:text-violet-900">
            Voir le site <ArrowUpRight className="h-4 w-4" />
          </a>
        ) : (
          <span className="mt-5 inline-flex items-center gap-1.5 font-display text-[15px] font-semibold text-nuit/40">Lien bientôt disponible</span>
        )}
      </div>
    </article>
  );
}
