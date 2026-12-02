import type { Metadata } from "next";
import Image from "next/image";
import { UserRound } from "lucide-react";
import { steps, values } from "@/lib/data";
import { PageHero } from "@/components/PageHero";
import { IconBadge } from "@/components/Icon";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { CtaBanner } from "@/components/CtaBanner";

export const metadata: Metadata = {
  title: "À propos : notre histoire, notre méthode, nos valeurs",
  description: "Euliorix accompagne entrepreneurs, PME et startups dans la conception et le développement de leurs produits numériques, sans jargon et sans mauvaise surprise.",
  alternates: { canonical: "/a-propos" },
};

export default function AProposPage() {
  return (
    <>
      <PageHero tag="Qui sommes-nous" title="À propos d'Euliorix" intro="Une idée simple : transformer une idée en application web ou mobile fiable, claire et utile." />

      {/* Notre histoire */}
      <section className="px-5 py-14 sm:py-20 sm:px-8">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.2fr_1fr]">
          <Reveal>
            <p className="tag mb-3">Notre histoire</p>
            <h2 className="text-3xl font-bold sm:text-4xl">Pourquoi Euliorix existe</h2>
            {/* À COMPLÉTER : histoire sincère racontée par le fondateur */}
            <div className="mt-6 space-y-4 text-[17px] leading-relaxed text-nuit/80">
              <p>
                Trop d&apos;entrepreneurs ont une bonne idée mais ne savent pas à qui la confier. Ils reçoivent des devis incompréhensibles,
                attendent des mois, et finissent avec un site qu&apos;ils ne savent pas modifier.
              </p>
              <p>
                Euliorix est né pour faire autrement : <strong className="text-nuit">expliquer simplement, afficher les prix, tenir les délais</strong>, et
                construire des produits solides qui durent. Du backend jusqu&apos;à l&apos;application mobile, nous accompagnons les entrepreneurs,
                les PME et les startups à chaque étape.
              </p>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="cut rounded-2xl bg-lavande p-6">
                <h3 className="text-lg font-bold">Notre mission</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-nuit/75">Accompagner les entrepreneurs, les PME et les startups dans la conception, le développement et la mise en ligne de leurs produits numériques.</p>
              </div>
              <div className="cut rounded-2xl bg-lavande p-6">
                <h3 className="text-lg font-bold">Notre vision</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-nuit/75">Devenir le partenaire technique de référence de celles et ceux qui veulent un produit solide, sans jargon et sans mauvaise surprise.</p>
              </div>
            </div>
          </Reveal>

          {/* Un visage — À COMPLÉTER : remplacer par /fondateur.jpg */}
          <Reveal delay={120}>
            <figure className="cut cut-lg overflow-hidden rounded-3xl bg-violet p-3">
              <div className="flex aspect-[4/5] flex-col items-center justify-center gap-4 rounded-2xl bg-violet-900/60 text-center text-white/70">
                <UserRound className="h-20 w-20" strokeWidth={1.5} aria-hidden />
                <p className="px-8 font-mono text-sm">Photo du fondateur<br />à venir</p>
              </div>
              <figcaption className="px-4 pb-3 pt-5 text-white">
                <p className="font-display text-lg font-bold">Le fondateur</p>
                <p className="text-sm text-white/70">Fondateur d&apos;Euliorix</p>
              </figcaption>
            </figure>
          </Reveal>
        </div>
      </section>

      {/* Notre méthode */}
      <section className="bg-lavande px-5 py-14 sm:py-20 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionHeading tag="Notre méthode" title="Notre façon de travailler" intro="Un projet se construit par étapes, avec une validation à la fin de chacune. Pas de surprise." />
          <ol className="relative space-y-4 border-l-2 border-violet-100 pl-8 md:space-y-6">
            {steps.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 70} className="relative">
                <span className="absolute -left-[45px] top-5 flex h-8 w-8 items-center justify-center rounded-full bg-violet font-mono text-xs font-bold text-white">{i + 1}</span>
                <div className="cut rounded-2xl bg-white p-6">
                  <h3 className="text-lg font-bold">{s.title}</h3>
                  <p className="mt-1 text-[15px] text-nuit/75">{s.text}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* Nos valeurs */}
      <section className="px-5 py-14 sm:py-20 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionHeading tag="Nos valeurs" title="Nos quatre valeurs, au quotidien" />
          <div className="grid gap-5 md:grid-cols-2">
            {values.map((v, i) => (
              <Reveal key={v.title} delay={(i % 2) * 80} className="cut flex gap-5 rounded-2xl bg-lavande p-7">
                <IconBadge name={v.icon} size="lg" />
                <div>
                  <h3 className="text-xl font-bold">{v.title}</h3>
                  <p className="mt-1 font-medium text-nuit/80">{v.text}</p>
                  <p className="mt-3 text-[15px] leading-relaxed text-nuit/65"><span className="font-semibold text-violet">Concrètement : </span>{v.story}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 rounded-3xl bg-lavande p-10 text-center">
          <Image src="/logo-euliorix-site.png" alt="Euliorix" width={1729} height={418} className="h-12 w-auto" />
          <p className="max-w-2xl text-[15px] leading-relaxed text-nuit/70">
            Notre symbole réunit les deux chevrons du code, un X caché en espace négatif, et un E souligné d&apos;un accent orange,
            comme un curseur prêt à écrire la suite.
          </p>
        </div>
      </section>

      <CtaBanner />
    </>
  );
}
