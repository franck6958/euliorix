import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { services } from "@/lib/data";
import { PageHero } from "@/components/PageHero";
import { IconBadge } from "@/components/Icon";
import { Reveal } from "@/components/Reveal";
import { CtaBanner } from "@/components/CtaBanner";

export const metadata: Metadata = {
  title: "Services : sites web, applications web et mobiles, design",
  description: "Analyse et conception, création de sites web, applications web et mobiles, design graphique, sécurisation et communication digitale. Expliqué simplement.",
  alternates: { canonical: "/services" },
};

export default function ServicesPage() {
  return (
    <>
      <PageHero tag="<services />" title="Nos services" intro="Six domaines d'intervention, expliqués avec des mots simples. Pour chacun : ce que c'est, pour qui, et ce que vous y gagnez.">
        <ul className="mt-10 flex flex-wrap gap-2">
          {services.map((s) => (
            <li key={s.slug}>
              <a href={`#${s.slug}`} className="inline-block rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white ring-1 ring-white/15 hover:bg-white/20">
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </PageHero>

      <div className="mx-auto max-w-6xl space-y-6 px-5 py-20 sm:px-8">
        {services.map((s) => (
          <Reveal as="section" key={s.slug}>
            <div id={s.slug} className="cut cut-lg scroll-mt-28 grid gap-10 rounded-3xl bg-lavande p-8 sm:p-12 lg:grid-cols-[1fr_1.1fr]">
              <div>
                <IconBadge name={s.icon} size="lg" />
                <p className="tag mt-6">{s.tag}</p>
                <h2 className="mt-2 text-2xl font-bold sm:text-3xl">{s.title}</h2>
                <h3 className="mt-6 font-display text-sm font-bold uppercase tracking-wide !text-nuit/50">Ce que c&apos;est</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-nuit/80">{s.what}</p>
                <h3 className="mt-6 font-display text-sm font-bold uppercase tracking-wide !text-nuit/50">Pour qui</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-nuit/80">{s.forWho}</p>
              </div>
              <div className="flex flex-col">
                <div className="rounded-2xl bg-white p-7">
                  <h3 className="font-display text-sm font-bold uppercase tracking-wide !text-nuit/50">Ce que vous obtenez</h3>
                  <ul className="mt-4 space-y-3">
                    {s.benefits.map((b) => (
                      <li key={b} className="flex gap-3 text-[15px]">
                        <Check className="mt-0.5 h-5 w-5 shrink-0 text-violet" strokeWidth={2.5} />
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
                {s.example && (
                  <div className="mt-4 rounded-2xl border-l-4 border-violet bg-white/60 p-5">
                    <p className="tag !text-xs">// un exemple</p>
                    <p className="mt-1 text-[15px] text-nuit/80">{s.example}</p>
                  </div>
                )}
                <Link href={`/contact?service=${encodeURIComponent(s.title)}`} className="btn-violet mt-6 self-start">
                  Parler de mon projet <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </Reveal>
        ))}
      </div>

      <CtaBanner />
    </>
  );
}
