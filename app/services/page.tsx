import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumb, servicesLd, webPage } from "@/lib/seo";
import { services } from "@/lib/data";
import { PageHero } from "@/components/PageHero";
import { ServicesExplorer } from "@/components/ServicesExplorer";
import { CtaBanner } from "@/components/CtaBanner";

export const metadata: Metadata = {
  title: "Services : sites web, applications web et mobiles, design",
  description: "Analyse et conception, création de sites web, applications web et mobiles, design graphique, sécurisation, communication digitale et installation de caméras de surveillance.",
  alternates: { canonical: "/services" },
};

export default function ServicesPage() {
  return (
    <>
      <JsonLd data={[webPage("CollectionPage", "Services", "/services", metadata.description as string), breadcrumb("Services", "/services"), servicesLd()]} />
      <PageHero tag="Nos services" title="Nos services" intro="Sept domaines d'intervention, présentés clairement. Pour chacun : ce que c'est, pour qui, et ce que vous y gagnez.">
        <ul className="mt-10 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s, i) => (
            <li key={s.slug} className="hero-fade" style={{ "--d": 200 + i * 90 } as React.CSSProperties}>
              <a href={`#${s.slug}`} className="flex h-full items-center justify-center rounded-full bg-white/10 px-4 py-2 text-center text-sm font-medium text-white ring-1 ring-white/15 transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/20">
                {s.title}
              </a>
            </li>
          ))}
        </ul>
      </PageHero>

      <ServicesExplorer />

      <CtaBanner />
    </>
  );
}
