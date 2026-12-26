import Link from "@/components/Lien";
import { ArrowRight, Check } from "lucide-react";
import { commitments, formatPrice, offers, projects, services, site, stats, values, whatsappUrl } from "@/lib/data";
import { IconBadge } from "@/components/Icon";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { ProjectCard } from "@/components/ProjectCard";
import { CtaBanner } from "@/components/CtaBanner";
import { HeroShowcase } from "@/components/HeroShowcase";
import { FounderNote } from "@/components/FounderNote";
import { ProcessSteps } from "@/components/ProcessSteps";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { TypeWriter } from "@/components/TypeWriter";
import { ClientMarquee } from "@/components/ClientMarquee";
import { JsonLd } from "@/components/JsonLd";
import { servicesLd, webPage } from "@/lib/seo";


export default function Home() {
  return (
    <>
      <JsonLd data={[webPage("WebPage", "Euliorix · Création de sites web et d'applications au Cameroun", "/", site.description), servicesLd()]} />
      {/* 1. L'accroche */}
      <section className="relative overflow-hidden bg-lavande pt-[72px]">
        {/* Fond : grille discrète + halos */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(95,29,109,.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(95,29,109,.06)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_70%_60%_at_60%_40%,#000_30%,transparent_80%)]" />
        <div aria-hidden className="pointer-events-none absolute -right-40 top-10 h-[520px] w-[520px] rounded-full bg-violet-300/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute right-40 top-64 h-72 w-72 rounded-full bg-spark/15 blur-3xl" />

        {/* minmax(0, …) et min-w-0 : les colonnes ne s'élargissent jamais au-delà de l'écran (texte tronqué de l'aperçu inclus). */}
        <div className="relative mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-14 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16 lg:pb-28 lg:pt-20">
          <div className="min-w-0">
            <h1 className="text-5xl font-extrabold leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.25rem]">
              <TypeWriter text="Du code qui prend vie." delay={400} />
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-nuit/70 sm:text-xl">
              Vous avez une idée ? Nous en faisons un <strong className="font-semibold text-nuit">site web ou une application</strong> qui
              fonctionne vraiment, en vous expliquant chaque étape avec des mots simples.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/contact" className="btn-spark">
                Démarrer un projet <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/realisations" className="btn-ghost bg-white">
                Voir les réalisations
              </Link>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-nuit/60">
              {["Prix affichés", "Devis gratuit", "Suivi après la livraison"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-violet" strokeWidth={2.5} /> {t}
                </li>
              ))}
            </ul>

            <dl className="mt-10 grid max-w-md grid-cols-3 divide-x divide-violet-100 border-t border-violet-100 pt-6">
              {[stats[0], stats[2], stats[3]].map((s, i) => (
                <div key={s.label} className={i ? "pl-4 sm:pl-5" : "pr-4"}>
                  <dt className="sr-only">{s.label}</dt>
                  <dd>
                    <span className="block font-display text-2xl font-extrabold text-violet">{s.value}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-nuit/55">{s.label}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Visuel : nos réalisations dans une fenêtre de navigateur */}
          <div className="relative mx-auto w-full min-w-0 max-w-[580px]">
            <HeroShowcase />
          </div>
        </div>

        {/* Ils nous ont fait confiance */}
        <ClientMarquee />
      </section>

      {/* Chiffres clés */}
      <section className="px-5 pt-14 sm:px-8 sm:pt-20">
        <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-y-10 lg:grid-cols-4">
          {stats.map((s, i) => (
            <Reveal key={s.label} delay={i * 70} className={`px-2 text-center sm:px-6 ${i ? "lg:border-l lg:border-violet-100" : ""}`}>
              <dt className="sr-only">{s.label}</dt>
              <dd>
                <span className="block font-display text-4xl font-extrabold text-violet sm:text-5xl">{s.value}</span>
                <span className="mt-1 block text-sm text-nuit/65 sm:mt-2 sm:text-[15px]">{s.label}</span>
              </dd>
            </Reveal>
          ))}
        </dl>
      </section>

      {/* 2. Nos services */}
      <section className="px-5 py-16 sm:py-24 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            tag="Nos services"
            title="Ce que nous pouvons faire pour vous"
            intro="Du premier croquis jusqu'à l'application en ligne, nous vous accompagnons à chaque étape, et nous vous disons franchement ce dont vous avez besoin (et ce dont vous n'avez pas besoin)."
          />
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {services.map((s, i) => {
              // Dernière carte seule sur sa ligne : elle prend toute la largeur, icône à gauche (2 colonnes, puis 3).
              const last = i === services.length - 1;
              const span2 = last && services.length % 2 === 1;
              const span3 = last && services.length % 3 === 1;
              const wide = `${span2 ? "sm:col-span-2 sm:flex-row sm:items-center sm:gap-6" : ""} ${span3 ? "lg:col-span-3 lg:flex-row lg:items-center lg:gap-6" : span2 ? "lg:col-span-1 lg:flex-col lg:items-stretch lg:gap-0" : ""}`;
              const titleGap = `sm:mt-5 ${span2 ? "sm:mt-0" : ""} ${span3 ? "lg:mt-0" : span2 ? "lg:mt-5" : ""}`;
              return (
              <Reveal key={s.slug} delay={i * 60} className={`${span2 ? "sm:col-span-2" : ""} ${span3 ? "lg:col-span-3" : span2 ? "lg:col-span-1" : ""}`}>
                <Link href={`/services#${s.slug}`} className={`cut group flex h-full gap-4 rounded-2xl bg-lavande p-5 transition-all sm:flex-col sm:gap-0 sm:p-7 hover:-translate-y-1 hover:bg-white hover:shadow-xl hover:shadow-violet/10 hover:ring-1 hover:ring-violet-100 ${wide}`}>
                  <IconBadge name={s.icon} />
                  <div className="flex flex-1 flex-col">
                    <h3 className={`text-[17px] font-bold leading-snug sm:text-lg ${titleGap}`}>{s.title}</h3>
                    <p className="mt-1.5 flex-1 text-[15px] leading-relaxed text-nuit/70 sm:mt-2">{s.short}</p>
                    <span className="mt-3 inline-flex items-center gap-1.5 font-display text-sm font-semibold text-violet sm:mt-5">
                      En savoir plus <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Un mot du fondateur */}
      <div className="bg-lavande">
        <FounderNote />
      </div>

      {/* 3. Comment ça se passe */}
      <section className="relative overflow-hidden bg-violet px-5 py-16 sm:py-24 text-white sm:px-8">
        <div className="pattern absolute inset-0" aria-hidden />
        <div className="relative mx-auto max-w-6xl">
          <SectionHeading light tag="Notre méthode" title="Comment ça se passe, concrètement" intro="Pas de boîte noire : à chaque étape, vous voyez, vous donnez votre avis, puis nous avançons ensemble." />
          <ProcessSteps />
        </div>
      </section>

      {/* 4. Nos réalisations */}
      <section className="px-5 py-16 sm:py-24 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <SectionHeading tag="Études de cas" title="Ce que nous avons construit" intro="Une auteure, une entreprise du bâtiment, une marque de cosmétiques… Chaque projet a sa personnalité." />
            <Link href="/realisations" className="btn-ghost mb-12 hidden shrink-0 sm:inline-flex">
              Toutes les réalisations <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="snap-row -mx-5 flex gap-4 px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-6 sm:px-0 sm:pb-0 lg:grid-cols-3">
            {projects.slice(0, 3).map((p, i) => (
              <Reveal key={p.slug} delay={i * 80} className="w-[84%] shrink-0 snap-center sm:w-auto">
                <ProjectCard project={p} />
              </Reveal>
            ))}
          </div>
          <Link href="/realisations" className="btn-ghost mt-6 w-full sm:hidden">
            Toutes les réalisations <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Nos engagements */}
      <section className="bg-lavande px-5 py-16 sm:py-24 sm:px-8">
        <div className="mx-auto grid max-w-6xl gap-8 sm:gap-12 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <SectionHeading tag="Nos engagements" title="Ce que nous vous promettons" intro="Quatre engagements que nous respectons sur chaque projet, sans exception." />
            <a href={whatsappUrl("Bonjour Euliorix, j'ai une question avant de me lancer.")} target="_blank" rel="noopener noreferrer" className="btn-violet -mt-4">
              <WhatsAppIcon className="h-5 w-5" /> Poser une question
            </a>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            {commitments.map((c, i) => (
              <Reveal key={c.title} delay={i * 70} className="cut rounded-2xl bg-white p-5 sm:p-7">
                <span className="font-mono text-sm text-violet-500">0{i + 1}</span>
                <h3 className="mt-2 text-lg font-bold">{c.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-nuit/70">{c.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Nos offres */}
      <section className="px-5 py-16 sm:py-24 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionHeading tag="Nos tarifs" title="Combien ça coûte ? On vous le dit." intro="Pas besoin de nous écrire pour connaître le prix. Choisissez la formule qui vous ressemble, on s'occupe du reste." center />
          <div className="grid gap-3 sm:gap-5 lg:grid-cols-3">
            {offers.map((o, i) => (
              <Reveal key={o.name} delay={i * 80}>
                <Link href="/offres" className={`cut group flex h-full flex-col rounded-2xl p-6 transition-transform sm:p-7 hover:-translate-y-1 ${o.featured ? "bg-violet text-white shadow-xl shadow-violet/25" : "bg-lavande"}`}>
                  <div className="flex items-center gap-2">
                    <h3 className={`text-xl font-bold ${o.featured ? "!text-white" : ""}`}>{o.name}</h3>
                    {o.featured && <span className="rounded-full bg-spark px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wider text-nuit">Recommandé</span>}
                  </div>
                  <p className={`mt-1 text-sm ${o.featured ? "text-white/75" : "text-nuit/65"}`}>{o.pitch}</p>
                  <p className="mt-5">
                    <span className={`font-display text-4xl font-extrabold ${o.featured ? "text-white" : "text-violet"}`}>{formatPrice(o.price)}</span>
                    <span className={`ml-1.5 font-display text-sm font-bold ${o.featured ? "text-white/80" : "text-violet"}`}>FCFA</span>
                  </p>
                  <p className={`mt-1 font-display text-xs font-semibold ${o.featured ? "text-violet-300" : "text-violet-500"}`}>Livraison : {o.delay}</p>
                </Link>
              </Reveal>
            ))}
          </div>
          <div className="mt-8 text-center sm:mt-10">
            <Link href="/offres" className="btn-violet w-full sm:w-auto">
              Voir le détail des offres <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 6. Pourquoi nous */}
      <section className="px-5 pb-8 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionHeading tag="Nos valeurs" title="Ce qui nous guide" intro="Quatre valeurs, que vous retrouverez dans chacun de nos échanges." />
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {values.map((v, i) => (
              <Reveal key={v.title} delay={i * 70} className="cut rounded-2xl bg-lavande p-4 sm:p-7">
                <IconBadge name={v.icon} />
                <h3 className="mt-3 text-base font-bold sm:mt-5 sm:text-lg">{v.title}</h3>
                <p className="mt-1.5 text-[13.5px] leading-snug text-nuit/70 sm:mt-2 sm:text-[15px] sm:leading-relaxed">{v.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Appel final */}
      <CtaBanner />
    </>
  );
}
