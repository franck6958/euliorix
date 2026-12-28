import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumb, servicesLd, webPage } from "@/lib/seo";
import { services } from "@/lib/data";
import { PageHero } from "@/components/PageHero";
import { ServicesExplorer } from "@/components/ServicesExplorer";
import { CtaBanner } from "@/components/CtaBanner";

export const metadata: Metadata = {
  title: "Services : sites web, applications web et mobiles, design",
  description: "Analyse et conception, création de sites web et de sites immersifs, applications web et mobiles, design graphique, sécurisation, communication digitale et installation de caméras de surveillance.",
  alternates: { canonical: "/services" },
};

export default function ServicesPage() {
  return (
    <>
      <JsonLd data={[webPage("CollectionPage", "Services", "/services", metadata.description as string), breadcrumb("Services", "/services"), servicesLd()]} />
      <PageHero tag="Nos services" title="Nos services" intro="Huit domaines d'intervention, présentés clairement. Pour chacun : ce que c'est, pour qui, et ce que vous y gagnez.">
        <ul className="mt-10 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s, i) => {
            // Dernière pastille seule sur sa ligne : même largeur que les autres, centrée.
            const last = i === services.length - 1;
            const alone = `${last && services.length % 2 === 1 ? "sm:col-span-2 sm:w-[calc((100%-0.5rem)/2)] sm:justify-self-center" : ""} ${last && services.length % 3 === 1 ? "lg:col-span-3 lg:w-[calc((100%-1rem)/3)]" : last && services.length % 2 === 1 ? "lg:col-span-1 lg:w-auto lg:justify-self-stretch" : ""}`;
            return (
            <li key={s.slug} className={`hero-fade ${alone}`} style={{ "--d": 200 + i * 90 } as React.CSSProperties}>
              <a href={`#${s.slug}`} className="flex h-full items-center justify-center rounded-full bg-white/10 px-4 py-2 text-center text-sm font-medium text-white ring-1 ring-white/15 transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/20">
                {s.title}
              </a>
            </li>
            );
          })}
        </ul>
      </PageHero>

      <ServicesExplorer />

      <CtaBanner />
    </>
  );
}
