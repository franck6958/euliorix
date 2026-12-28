import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumb, webPage } from "@/lib/seo";
import { CheckCircle2, FileSignature, LineChart, MessageCircle } from "lucide-react";
import { PageHero } from "@/components/PageHero";
import { SectionHeading } from "@/components/SectionHeading";
import { CtaBanner } from "@/components/CtaBanner";
import { Stage } from "@/components/AboutMotion";
import { CadreEspace, HorsConnexion } from "@/components/platform/HorsConnexion";
import { LazyDemo } from "@/components/platform/LazyDemo";
import { Portal } from "@/components/platform/Portal";

export const metadata: Metadata = {
  title: "Espace client : suivez votre projet en ligne",
  description: "Suivez votre projet en ligne : avancement, maquettes, devis signés, factures payées par Orange Money ou MTN MoMo. Essayez la démo.",
  alternates: { canonical: "/espace-client" },
};

const features = [
  { icon: LineChart, title: "Vous savez où on en est", text: "Cadrage, maquettes, développement, test, mise en ligne : chaque étape s'affiche dès qu'elle commence." },
  { icon: CheckCircle2, title: "Vous validez en un clic", text: "Une maquette vous convient ? Vous la validez. Sinon, vous écrivez ce qui doit changer. Deux séries de modifications sont incluses." },
  { icon: FileSignature, title: "Devis et factures au même endroit", text: "Vous signez le devis en ligne, vous payez par Orange Money ou MTN MoMo, et vous gardez vos reçus." },
  { icon: MessageCircle, title: "Vous nous écrivez directement", text: "Une question, un changement après la mise en ligne ? Vous ouvrez une demande, nous répondons ici et sur WhatsApp." },
];

const d = (ms: number) => ({ "--d": ms }) as React.CSSProperties;

export default function EspaceClientPage() {
  return (
    <>
      <JsonLd data={[webPage("WebPage", "Espace client", "/espace-client", metadata.description as string), breadcrumb("Espace client", "/espace-client")]} />
      <HorsConnexion sinon={<h1 className="sr-only">Mon espace</h1>}>
      <PageHero
        tag="Espace client"
        title="Votre projet, sous vos yeux"
        intro="Pendant tout le projet, vous avez un espace à vous. Vous voyez où nous en sommes, vous donnez votre avis sur les maquettes et vous retrouvez vos devis et factures. Plus besoin de nous relancer pour avoir des nouvelles."
      />
      </HorsConnexion>

      <CadreEspace><Portal /></CadreEspace>

      <HorsConnexion>
      <section className="px-5 py-14 sm:px-8 sm:py-20">
        <Stage className="mx-auto grid max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f, i) => (
            <div key={f.title} data-a="rise" style={d(i * 110)} className="ab-lift cut rounded-2xl bg-lavande p-6">
              <span data-a="pop" style={d(i * 110 + 150)} className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet text-white">
                <f.icon className="h-5 w-5" />
              </span>
              <h2 className="mt-4 text-lg font-bold">{f.title}</h2>
              <p className="mt-1.5 text-[15px] leading-relaxed text-nuit/70">{f.text}</p>
            </div>
          ))}
        </Stage>
      </section>

      <section id="demo" className="scroll-mt-24 bg-lavande/60 px-5 py-14 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            tag="Démonstration"
            title="Pas encore client ? Faites un tour"
            intro="Voici à quoi ressemble un espace en cours de projet. Entrez comme client, ou regardez ce que l'équipe voit de son côté. Les personnes et les projets sont inventés."
          />
        </div>
        <div className="mx-auto max-w-[1440px]"><LazyDemo /></div>
      </section>

      <CtaBanner title="Prêt à démarrer votre projet ?" text="Créez votre espace en une minute, ou parlons d'abord de votre idée." />
      </HorsConnexion>
    </>
  );
}
