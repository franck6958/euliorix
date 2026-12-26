import Image from "next/image";
import Link from "@/components/Lien";
import { Quote } from "lucide-react";
import { founder } from "@/lib/data";
import { Reveal } from "./Reveal";

export function FounderNote() {
  return (
    <section className="px-5 py-16 sm:py-24 sm:px-8">
      <Reveal className="mx-auto grid max-w-5xl items-center gap-8 sm:gap-10 md:grid-cols-[280px_1fr] md:gap-14">
        <div className="relative mx-auto w-44 sm:w-56 md:w-full">
          <div className="cut cut-lg relative aspect-[4/5] overflow-hidden rounded-3xl bg-violet">
            {founder.photo ? (
              <Image src={founder.photo} alt={founder.name || founder.role} fill sizes="280px" className="object-cover" />
            ) : (
              <div className="pattern flex h-full flex-col items-center justify-center gap-3 text-center">
                <span className="flex h-24 w-24 items-center justify-center rounded-full bg-white/10 font-display text-4xl font-bold text-white ring-2 ring-white/20">
                  {founder.name ? founder.name.split(" ").map((w) => w[0]).slice(0, 2).join("") : "E"}
                </span>
                <span className="px-6 font-mono text-xs text-white/60">photo du fondateur à venir</span>
              </div>
            )}
          </div>
          <span className="absolute -bottom-4 -right-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-spark text-nuit shadow-lg">
            <Quote className="h-6 w-6" strokeWidth={2.5} />
          </span>
        </div>
        <div>
          <p className="tag mb-3">Le mot du fondateur</p>
          <h2 className="text-3xl font-bold sm:text-4xl">Derrière chaque ligne de code, il y a quelqu&apos;un qui vous écoute.</h2>
          <div className="mt-5 space-y-4 text-base leading-relaxed text-nuit/75 sm:mt-6 sm:text-lg">
            {founder.message.map((p) => <p key={p}>« {p} »</p>)}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <div>
              {founder.name && <p className="font-display text-lg font-bold text-violet">{founder.name}</p>}
              <p className={founder.name ? "text-sm text-nuit/60" : "font-display text-lg font-bold text-violet"}>{founder.role}</p>
            </div>
            <Link href="/a-propos" className="font-display text-[15px] font-semibold text-violet underline decoration-violet-300 decoration-2 underline-offset-4 hover:decoration-violet">
              Découvrir notre histoire
            </Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
