import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumb, webPage } from "@/lib/seo";
import Image from "next/image";
import { UserRound } from "lucide-react";
import { founder, steps, values } from "@/lib/data";
import { PageHero } from "@/components/PageHero";
import { IconBadge } from "@/components/Icon";
import { Stage, TimelineFill, Words } from "@/components/AboutMotion";
import { SectionHeading } from "@/components/SectionHeading";
import { CtaBanner } from "@/components/CtaBanner";

export const metadata: Metadata = {
  title: "À propos : notre histoire, notre méthode, nos valeurs",
  description: "Euliorix accompagne entrepreneurs, PME et startups dans la conception et le développement de leurs produits numériques, sans jargon et sans mauvaise surprise.",
  alternates: { canonical: "/a-propos" },
};

const d = (ms: number) => ({ "--d": ms }) as React.CSSProperties;

export default function AProposPage() {
  return (
    <>
      <JsonLd data={[webPage("AboutPage", "À propos", "/a-propos", metadata.description as string), breadcrumb("À propos", "/a-propos")]} />
      <PageHero tag="Qui sommes-nous" title="À propos d'Euliorix" intro="Une idée simple : transformer une idée en application web ou mobile fiable, claire et utile." />

      {/* Notre histoire */}
      <section className="px-5 py-14 sm:py-20 sm:px-8">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.2fr_1fr]">
          <Stage>
            <p data-a="rise" className="tag mb-3" style={d(0)}>Notre histoire</p>
            <h2 className="text-3xl font-bold sm:text-4xl"><Words text="Pourquoi Euliorix existe" start={100} /></h2>
            {/* À COMPLÉTER : histoire sincère racontée par le fondateur */}
            <div className="mt-6 space-y-4 text-[17px] leading-relaxed text-nuit/80">
              <p data-a="rise" style={d(350)}>
                Trop d&apos;entrepreneurs ont une bonne idée mais ne savent pas à qui la confier. Ils reçoivent des devis incompréhensibles,
                attendent des mois, et finissent avec un site qu&apos;ils ne savent pas modifier.
              </p>
              <p data-a="rise" style={d(470)}>
                Euliorix est né pour faire autrement : <strong className="ab-mark text-nuit" style={d(1100)}>expliquer simplement, afficher les prix, tenir les délais</strong>, et
                construire des produits solides qui durent. Du backend jusqu&apos;à l&apos;application mobile, nous accompagnons les entrepreneurs,
                les PME et les startups à chaque étape.
              </p>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div data-a="rise" className="ab-lift cut rounded-2xl bg-lavande p-6" style={d(620)}>
                <h3 className="text-lg font-bold">Notre mission</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-nuit/75">Accompagner les entrepreneurs, les PME et les startups dans la conception, le développement et la mise en ligne de leurs produits numériques.</p>
              </div>
              <div data-a="rise" className="ab-lift cut rounded-2xl bg-lavande p-6" style={d(740)}>
                <h3 className="text-lg font-bold">Notre vision</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-nuit/75">Être l'équipe à qui l'on confie son projet l'esprit tranquille : un travail solide, expliqué simplement, au prix annoncé.</p>
              </div>
            </div>
          </Stage>

          {/* Un visage */}
          <Stage className="ab-portrait">
            <figure data-a="zoom" className="cut cut-lg relative overflow-hidden rounded-3xl bg-violet p-3" style={d(150)}>
              <span aria-hidden className="ab-curtain pointer-events-none absolute inset-0 z-10 bg-spark" style={d(150)} />
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-violet-900/60">
                {founder.photo ? (
                  <Image src={founder.photo} alt={founder.name || founder.role} fill sizes="(min-width: 1024px) 420px, 90vw" className="object-cover object-top" />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-4 text-center text-white/70">
                    <UserRound className="ab-float h-20 w-20" strokeWidth={1.5} aria-hidden />
                    <p className="px-8 font-mono text-sm">Photo du fondateur<br />à venir</p>
                  </div>
                )}
              </div>
              <figcaption data-a="rise" className="px-4 pb-3 pt-5 text-white" style={d(800)}>
                <p className="font-display text-lg font-bold">{founder.name || "Le fondateur"}</p>
                <p className="text-sm text-white/70">{founder.role}</p>
              </figcaption>
            </figure>
          </Stage>
        </div>
      </section>

      {/* Notre méthode */}
      <section className="bg-lavande px-5 py-14 sm:py-20 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionHeading tag="Notre méthode" title="Notre façon de travailler" intro="Un projet se construit par étapes, avec une validation à la fin de chacune. Pas de surprise." />
          <ol className="relative space-y-4 border-l-2 border-violet-100 pl-8 md:space-y-6">
            <TimelineFill />
            {steps.map((s, i) => (
              <Stage as="li" key={s.title} className="ab-step relative">
                <span aria-hidden className="ab-ring absolute -left-[45px] top-5 h-8 w-8 rounded-full border-2 border-spark" />
                <span data-a="pop" style={d(0)} className="ab-num absolute -left-[45px] top-5 flex h-8 w-8 items-center justify-center rounded-full bg-violet font-mono text-xs font-bold text-white">{i + 1}</span>
                <div data-a="slide" style={d(120)} className="ab-lift cut rounded-2xl bg-white p-6">
                  <h3 className="text-lg font-bold">{s.title}</h3>
                  <p className="mt-1 text-[15px] text-nuit/75">{s.text}</p>
                </div>
              </Stage>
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
              <Stage key={v.title} glow style={d((i % 2) * 120)} className="ab-value ab-lift cut relative flex gap-5 rounded-2xl bg-lavande p-7">
                <span data-a="pop" className="ab-icon relative shrink-0 self-start" style={d((i % 2) * 120)}><IconBadge name={v.icon} size="lg" /></span>
                <div data-a="rise" className="relative" style={d((i % 2) * 120 + 150)}>
                  <h3 className="text-xl font-bold">{v.title}</h3>
                  <p className="mt-1 font-medium text-nuit/80">{v.text}</p>
                  <p className="mt-3 text-[15px] leading-relaxed text-nuit/65"><span className="font-semibold text-violet">Concrètement : </span>{v.story}</p>
                </div>
              </Stage>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 sm:px-8">
        <Stage className="mx-auto verre-bloc flex max-w-6xl flex-col items-center gap-6 rounded-3xl p-10 text-center">
          <span data-a="zoom" className="clair ab-shine relative inline-block overflow-hidden rounded-2xl bg-white px-6 py-4" style={d(0)}>
          <Image src="/logo-euliorix-site.png" alt="Euliorix" width={1729} height={418} className="h-12 w-auto" />
          </span>
          <p data-a="rise" style={d(250)} className="max-w-2xl text-[15px] leading-relaxed text-nuit/70">
            Notre symbole réunit les deux chevrons du code, un X caché en espace négatif, et un E souligné d&apos;un accent orange,
            comme un curseur prêt à écrire la suite.
          </p>
        </Stage>
      </section>

      <CtaBanner />
    </>
  );
}
