import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import { comparison, faq, goodToKnow, offers, otherServices, payment, sectorGroups } from "@/lib/data";
import { PageHero } from "@/components/PageHero";
import { OfferTabs } from "@/components/OfferTabs";
import { Stage } from "@/components/AboutMotion";
import { SectionHeading } from "@/components/SectionHeading";
import { CtaBanner } from "@/components/CtaBanner";
import { Configurator } from "@/components/platform/Configurator";

export const metadata: Metadata = {
  title: "Offres et tarifs : site One Page, site dynamique, e-commerce",
  description: "Nos prix sont affichés : One Page 80 000 FCFA, Site dynamique 120 000 FCFA, E-commerce 350 000 FCFA. Sites pour restaurant, hôtel, agence de voyage, et logiciels de gestion pour écoles, hôpitaux, pressings et comptabilité.",
  alternates: { canonical: "/offres" },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

const d = (ms: number) => ({ "--d": ms }) as React.CSSProperties;

export default function OffresPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <PageHero tag="Offres et tarifs" title="Nos offres et nos tarifs" intro="Des prix clairs, affichés, pour que vous sachiez où vous mettez les pieds. Trois formules principales, des solutions pour votre secteur, puis des prestations complémentaires." />

      {/* Cartes de prix, par famille d'offres */}
      <section className="px-5 py-14 sm:py-20 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <OfferTabs
            groups={[
              { id: "web", tag: "Sites web", intro: "Nos trois formules pour être présent en ligne, de la page unique à la boutique.", offers },
              ...sectorGroups.map((g) => ({ id: g.id, tag: g.tag, intro: g.intro, offers: g.offers })),
            ]}
          />
        </div>
      </section>

      {/* Simulateur de prix */}
      <section id="simulateur" className="scroll-mt-24 bg-lavande/60 px-5 py-14 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            tag="Simulateur"
            title="Calculez le prix de votre projet"
            intro="Choisissez une formule et les options dont vous avez besoin : le total se met à jour au fur et à mesure. Envoyez-nous ensuite le récapitulatif, nous vous répondons avec un devis précis."
          />
          <Configurator />
        </div>
      </section>

      {/* Tableau comparatif */}
      <section className="px-5 py-14 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <SectionHeading tag="Comparatif" title="Ce qui est inclus, formule par formule" />
          <Stage className="overflow-x-auto rounded-2xl ring-1 ring-violet-100">
            <table className="w-full border-collapse text-left text-[13px] sm:min-w-[640px] sm:text-[15px]">
              <caption className="sr-only">Comparatif des trois formules</caption>
              <thead>
                <tr className="bg-violet text-white">
                  <th scope="col" className="px-3 py-3 font-display font-semibold sm:px-5 sm:py-4">Inclus</th>
                  {offers.map((o) => (
                    <th key={o.name} scope="col" className="px-1.5 py-3 text-center font-display text-[12px] font-semibold leading-tight sm:px-5 sm:py-4 sm:text-[15px]">{o.name.replace("-", "‑")}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparison.map((row, i) => (
                  <tr key={row.label} data-a="rise" style={d(i * 70)} className={`of-row ${i % 2 ? "bg-lavande/60" : "bg-white"}`}>
                    <th scope="row" className="border-t border-violet-100 px-3 py-3 font-medium leading-snug sm:px-5 sm:py-3.5">{row.label}</th>
                    {row.values.map((v, j) => (
                      <td key={j} className={`border-t border-violet-100 px-1.5 py-3 text-center leading-snug sm:px-5 sm:py-3.5 ${offers[j].featured ? "bg-violet-100/40" : ""}`}>
                        {v === true ? (
                          <Check data-a="pop" style={d(i * 70 + 250 + j * 110)} className="mx-auto h-5 w-5 text-violet" strokeWidth={2.5} aria-label="Inclus" />
                        ) : v === false ? (
                          <Minus className="mx-auto h-5 w-5 text-nuit/25" aria-label="Non inclus" />
                        ) : (
                          <span className="text-nuit/80">{v}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Stage>
        </div>
      </section>

      {/* Autres prestations */}
      <section className="bg-lavande px-5 py-14 sm:py-20 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionHeading tag="Prestations complémentaires" title="Nos autres prestations" intro="Pour les projets qui vont au-delà d'un site : applications, design, sécurité, communication et maintenance. Les tarifs sont indicatifs ; chaque projet fait l'objet d'un devis gratuit." />
          <div className="grid gap-4 md:grid-cols-2">
            {otherServices.map((s, i) => (
              <Stage key={s.name} glow className="ab-lift cut relative flex flex-col justify-between gap-4 rounded-2xl bg-white p-6 sm:flex-row sm:items-center">
                <div data-a="rise" className="relative" style={d((i % 2) * 120)}>
                  <h3 className="text-lg font-bold">{s.name}</h3>
                  <p className="mt-1 text-sm text-nuit/65">{s.content}</p>
                </div>
                <p data-a="slide" style={d((i % 2) * 120 + 200)} className="relative shrink-0 font-display text-[15px] font-bold text-violet sm:text-right">{s.price}</p>
              </Stage>
            ))}
          </div>

          <Stage className="mt-8 grid gap-4 sm:mt-12 sm:gap-6 md:grid-cols-2">
            <div data-a="rise" style={d(0)} className="ab-lift cut rounded-2xl bg-white p-6 sm:p-7">
              <h3 className="text-xl font-bold">Comment ça se passe pour payer ?</h3>
              <ul className="mt-4 space-y-3">
                {payment.map((p, k) => (
                  <li key={p} data-a="slide" style={d(200 + k * 110)} className="flex gap-3 text-[15px]"><span data-a="pop" style={d(260 + k * 110)} className="mt-2 h-2 w-2 shrink-0 rounded-full bg-violet" />{p}</li>
                ))}
              </ul>
            </div>
            <div data-a="rise" style={d(140)} className="ab-lift cut rounded-2xl bg-white p-6 sm:p-7">
              <h3 className="text-xl font-bold">À savoir</h3>
              <ul className="mt-4 space-y-3">
                {goodToKnow.map((p, k) => (
                  <li key={p} data-a="slide" style={d(340 + k * 110)} className="flex gap-3 text-[15px]"><span data-a="pop" style={d(400 + k * 110)} className="mt-2 h-2 w-2 shrink-0 rounded-full bg-violet" />{p}</li>
                ))}
              </ul>
            </div>
          </Stage>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-5 py-14 sm:py-20 sm:px-8">
        <div className="mx-auto max-w-3xl">
          <SectionHeading tag="Questions fréquentes" title="Vos questions, nos réponses" center />
          <Stage className="space-y-3">
            {faq.map((f, i) => (
              <details key={f.q} data-a="rise" style={d(i * 80)} className="of-faq group rounded-2xl bg-lavande p-5 open:bg-violet-100/50 sm:p-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-[16px] font-semibold text-violet sm:text-[17px]">
                  {f.q}
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet text-white transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-4 text-[15px] leading-relaxed text-nuit/80">{f.a}</p>
              </details>
            ))}
          </Stage>
        </div>
      </section>

      <CtaBanner title="Un projet particulier ?" text="Votre besoin ne rentre dans aucune case ? Décrivez-le-nous, nous établissons un devis gratuit et sur mesure." />
    </>
  );
}
