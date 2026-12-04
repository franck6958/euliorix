import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumb, projectsLd, webPage } from "@/lib/seo";
import { PageHero } from "@/components/PageHero";
import { CtaBanner } from "@/components/CtaBanner";
import { ProjectGallery } from "./ProjectGallery";

export const metadata: Metadata = {
  title: "Réalisations : nos sites web et boutiques en ligne",
  description: "Découvrez les sites réalisés par Euliorix : sites vitrines, sites personnels, boutiques en ligne et sites d'agence.",
  alternates: { canonical: "/realisations" },
};

export default function RealisationsPage() {
  return (
    <>
      <JsonLd data={[webPage("CollectionPage", "Réalisations", "/realisations", metadata.description as string), breadcrumb("Réalisations", "/realisations"), projectsLd()]} />
      <PageHero tag="Études de cas" title="Nos réalisations" intro="Chaque projet a son histoire. Voici ce que nous avons construit, et pour qui." />
      <section className="px-5 py-14 sm:py-20 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <ProjectGallery />
        </div>
      </section>
      <CtaBanner title="Et si le prochain, c'était le vôtre ?" />
    </>
  );
}
