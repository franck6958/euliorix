import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import { comparison, faq, goodToKnow, offers, otherServices, payment } from "@/lib/data";
import { PageHero } from "@/components/PageHero";
import { OfferCard } from "@/components/OfferCard";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { CtaBanner } from "@/components/CtaBanner";

export const metadata: Metadata = {
  title: "Offres et tarifs : site One Page, site dynamique, e-commerce",
  description: "Nos prix sont affichés : One Page 80 000 FCFA, Site dynamique 120 000 FCFA, E-commerce 350 000 FCFA. Applications, design et maintenance sur devis.",
  alternates: { canonical: "/offres" },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

export default function OffresPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <PageHero tag="Offres et tarifs" title="Nos offres et nos tarifs" intro="Des prix clairs, affichés, pour que vous sachiez où vous mettez les pieds. Trois formules principales, puis des prestations complémentaires." />

      {/* Cartes de prix */}
      <section className="px-5 py-14 sm:py-20 sm:px-8">
        <div className="mx-auto grid max-w-6xl items-stretch gap-4 sm:gap-6 lg:grid-cols-3">
          {offers.map((o, i) => (
            <Reveal key={o.name} delay={i * 80}>
              <OfferCard offer={o} />
            </Reveal>
          ))}
        </div>
      </section>

      {/* Tableau comparatif */}
      <section className="px-5 pb-14 sm:px-8 sm:pb-20">
        <div className="mx-auto max-w-6xl">
          <SectionHeading tag="Comparatif" title="Ce qui est inclus, formule par formule" />
          <div className="overflow-x-auto rounded-2xl ring-1 ring-violet-100">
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
                  <tr key={row.label} className={i % 2 ? "bg-lavande/60" : "bg-white"}>
                    <th scope="row" className="border-t border-violet-100 px-3 py-3 font-medium leading-snug sm:px-5 sm:py-3.5">{row.label}</th>
                    {row.values.map((v, j) => (
                      <td key={j} className={`border-t border-violet-100 px-1.5 py-3 text-center leading-snug sm:px-5 sm:py-3.5 ${offers[j].featured ? "bg-violet-100/40" : ""}`}>
                        {v === true ? (
                          <Check className="mx-auto h-5 w-5 text-violet" strokeWidth={2.5} aria-label="Inclus" />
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
          </div>
        </div>
      </section>

      {/* Autres prestations */}
      <section className="bg-lavande px-5 py-14 sm:py-20 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionHeading tag="Prestations complémentaires" title="Nos autres prestations" intro="Pour les projets qui vont au-delà d'un site : applications, design, sécurité, communication et maintenance. Les tarifs sont indicatifs ; chaque projet fait l'objet d'un devis gratuit." />
          <div className="grid gap-4 md:grid-cols-2">
            {otherServices.map((s, i) => (
              <Reveal key={s.name} delay={(i % 2) * 60} className="cut flex flex-col justify-between gap-4 rounded-2xl bg-white p-6 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-lg font-bold">{s.name}</h3>
                  <p className="mt-1 text-sm text-nuit/65">{s.content}</p>
                </div>
                <p className="shrink-0 font-display text-[15px] font-bold text-violet sm:text-right">{s.price}</p>
              </Reveal>
            ))}
          </div>

          <div className="mt-8 grid gap-4 sm:mt-12 sm:gap-6 md:grid-cols-2">
            <div className="cut rounded-2xl bg-white p-6 sm:p-7">
              <h3 className="text-xl font-bold">Comment ça se passe pour payer ?</h3>
              <ul className="mt-4 space-y-3">
                {payment.map((p) => (
                  <li key={p} className="flex gap-3 text-[15px]"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-violet" />{p}</li>
                ))}
              </ul>
            </div>
            <div className="cut rounded-2xl bg-white p-6 sm:p-7">
              <h3 className="text-xl font-bold">À savoir</h3>
              <ul className="mt-4 space-y-3">
                {goodToKnow.map((p) => (
                  <li key={p} className="flex gap-3 text-[15px]"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-violet" />{p}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-5 py-14 sm:py-20 sm:px-8">
        <div className="mx-auto max-w-3xl">
          <SectionHeading tag="Questions fréquentes" title="Vos questions, nos réponses" center />
          <div className="space-y-3">
            {faq.map((f) => (
              <details key={f.q} className="group rounded-2xl bg-lavande p-5 open:bg-violet-100/50 sm:p-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-[16px] font-semibold text-violet sm:text-[17px]">
                  {f.q}
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet text-white transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-4 text-[15px] leading-relaxed text-nuit/80">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <CtaBanner title="Un projet particulier ?" text="Votre besoin ne rentre dans aucune case ? Décrivez-le-nous, nous établissons un devis gratuit et sur mesure." />
    </>
  );
}
