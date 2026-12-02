import Link from "next/link";
import { ArrowRight, Check, CircleCheck } from "lucide-react";
import { commitments, formatPrice, offers, projects, services, stats, steps, values, whatsappUrl } from "@/lib/data";
import { IconBadge } from "@/components/Icon";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { ProjectCard } from "@/components/ProjectCard";
import { CtaBanner } from "@/components/CtaBanner";
import { BrowserFrame } from "@/components/BrowserFrame";
import { FounderNote } from "@/components/FounderNote";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";

export default function Home() {
  const [main, back] = [projects.find((p) => p.slug === "aelora")!, projects.find((p) => p.slug === "placo-pro-237")!];

  return (
    <>
      {/* 1. L'accroche */}
      <section className="relative overflow-hidden bg-lavande pt-[72px]">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pb-28 lg:pt-20">
          <div>
            <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-medium text-nuit/75 shadow-sm ring-1 ring-violet-100">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#25D366] opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#25D366]" />
              </span>
              Disponibles pour de nouveaux projets
            </p>
            <h1 className="text-5xl font-extrabold leading-[1.04] sm:text-6xl lg:text-[4.25rem]">
              Du code qui prend vie.
              <span className="cursor" aria-hidden />
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-nuit/75 sm:text-xl">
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
            <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-nuit/70">
              {["Prix affichés", "Devis gratuit", "Suivi après la livraison"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-violet" strokeWidth={2.5} /> {t}
                </li>
              ))}
            </ul>
          </div>

          {/* Visuel : de vraies réalisations + une conversation */}
          <div className="relative mx-auto w-full max-w-[560px] pb-10 pl-4 pr-2 sm:pl-10">
            <BrowserFrame src={back.image} alt="" url={`${back.name} · ${back.kind}`} className="absolute right-0 top-0 hidden w-[78%] rotate-[3deg] opacity-90 sm:block" />
            <BrowserFrame src={main.image} alt={`Site ${main.name}, réalisé par Euliorix`} url={`${main.name} · ${main.kind}`} priority className="relative mt-0 w-[92%] sm:mt-16 sm:-rotate-[1.5deg]" />

            <div className="absolute -bottom-2 left-0 w-[260px] rounded-2xl rounded-bl-md bg-white p-4 shadow-xl shadow-violet/15 ring-1 ring-violet-100 sm:left-0">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-violet font-display text-sm font-bold text-white">E</span>
                <div className="leading-tight">
                  <p className="font-display text-sm font-bold text-nuit">Euliorix</p>
                  <p className="text-xs text-[#1da851]">en ligne</p>
                </div>
              </div>
              <p className="mt-3 text-[14px] leading-snug text-nuit/80">Bonjour ! Racontez-nous votre idée, on vous répond sous 24 h.</p>
            </div>

            <div className="absolute -right-1 bottom-24 hidden items-center gap-2 rounded-full bg-nuit px-4 py-2 text-sm font-medium text-white shadow-lg sm:flex">
              <CircleCheck className="h-4 w-4 text-spark" /> Adapté au mobile
            </div>
          </div>
        </div>

        {/* Ils nous ont fait confiance */}
        <div className="border-t border-violet-100 bg-white/60">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-5 px-5 py-8 sm:px-8 md:flex-row md:justify-between">
            <p className="shrink-0 font-mono text-xs uppercase tracking-wider text-nuit/50">Ils nous ont fait confiance</p>
            <ul className="flex flex-wrap items-center justify-center gap-x-10 gap-y-3">
              {projects.map((p) => (
                <li key={p.slug} className="font-display text-lg font-bold text-nuit/35 transition-colors hover:text-violet">{p.name}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Chiffres clés */}
      <section className="px-5 pt-20 sm:px-8">
        <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-y-10 lg:grid-cols-4">
          {stats.map((s, i) => (
            <Reveal key={s.label} delay={i * 70} className={`px-6 text-center ${i ? "lg:border-l lg:border-violet-100" : ""}`}>
              <dt className="sr-only">{s.label}</dt>
              <dd>
                <span className="block font-display text-4xl font-extrabold text-violet sm:text-5xl">{s.value}</span>
                <span className="mt-2 block text-[15px] text-nuit/65">{s.label}</span>
              </dd>
            </Reveal>
          ))}
        </dl>
      </section>

      {/* 2. Nos services */}
      <section className="px-5 py-24 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            tag="<services />"
            title="Ce que nous pouvons faire pour vous"
            intro="Du premier croquis jusqu'à l'application en ligne, nous vous accompagnons à chaque étape, et nous vous disons franchement ce dont vous avez besoin (et ce dont vous n'avez pas besoin)."
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s, i) => (
              <Reveal key={s.slug} delay={i * 60}>
                <Link href={`/services#${s.slug}`} className="cut group flex h-full flex-col rounded-2xl bg-lavande p-7 transition-all hover:-translate-y-1 hover:bg-white hover:shadow-xl hover:shadow-violet/10 hover:ring-1 hover:ring-violet-100">
                  <IconBadge name={s.icon} />
                  <h3 className="mt-5 text-lg font-bold">{s.title}</h3>
                  <p className="mt-2 flex-1 text-[15px] leading-relaxed text-nuit/70">{s.short}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 font-display text-sm font-semibold text-violet">
                    En savoir plus <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Un mot du fondateur */}
      <div className="bg-lavande">
        <FounderNote />
      </div>

      {/* 3. Comment ça se passe */}
      <section className="relative overflow-hidden bg-violet px-5 py-24 text-white sm:px-8">
        <div className="pattern absolute inset-0" aria-hidden />
        <div className="relative mx-auto max-w-6xl">
          <SectionHeading light tag="<méthode />" title="Comment ça se passe, concrètement" intro="Pas de boîte noire : à chaque étape, vous voyez, vous donnez votre avis, puis nous avançons ensemble." />
          <ol className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 90} className="cut relative rounded-2xl bg-white/[0.07] p-7 ring-1 ring-white/10">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-spark font-display text-base font-bold text-nuit">{i + 1}</span>
                <h3 className="mt-5 text-xl font-bold !text-white">{s.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-white/75">{s.text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* 4. Nos réalisations */}
      <section className="px-5 py-24 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <SectionHeading tag="// études de cas" title="Ce que nous avons construit" intro="Une auteure, une entreprise du bâtiment, une marque de cosmétiques… Chaque projet a sa personnalité." />
            <Link href="/realisations" className="btn-ghost mb-12 shrink-0">
              Toutes les réalisations <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {projects.slice(0, 3).map((p, i) => (
              <Reveal key={p.slug} delay={i * 80}>
                <ProjectCard project={p} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Nos engagements */}
      <section className="bg-lavande px-5 py-24 sm:px-8">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <SectionHeading tag="<engagements />" title="Ce que nous vous promettons" intro="Les mauvaises surprises, beaucoup d'entrepreneurs en ont déjà vécu. Chez nous, ces quatre règles ne se négocient pas." />
            <a href={whatsappUrl("Bonjour Euliorix, j'ai une question avant de me lancer.")} target="_blank" rel="noopener noreferrer" className="btn-violet -mt-4">
              <WhatsAppIcon className="h-5 w-5" /> Poser une question
            </a>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {commitments.map((c, i) => (
              <Reveal key={c.title} delay={i * 70} className="cut rounded-2xl bg-white p-7">
                <span className="font-mono text-sm text-violet-500">0{i + 1}</span>
                <h3 className="mt-2 text-lg font-bold">{c.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-nuit/70">{c.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Nos offres */}
      <section className="px-5 py-24 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionHeading tag="<tarifs />" title="Combien ça coûte ? On vous le dit." intro="Pas besoin de nous écrire pour connaître le prix. Choisissez la formule qui vous ressemble, on s'occupe du reste." center />
          <div className="grid gap-5 lg:grid-cols-3">
            {offers.map((o, i) => (
              <Reveal key={o.name} delay={i * 80}>
                <Link href="/offres" className={`cut group flex h-full flex-col rounded-2xl p-7 transition-transform hover:-translate-y-1 ${o.featured ? "bg-violet text-white shadow-xl shadow-violet/25" : "bg-lavande"}`}>
                  <div className="flex items-center gap-2">
                    <h3 className={`text-xl font-bold ${o.featured ? "!text-white" : ""}`}>{o.name}</h3>
                    {o.featured && <span className="rounded-full bg-spark px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-nuit">Recommandé</span>}
                  </div>
                  <p className={`mt-1 text-sm ${o.featured ? "text-white/75" : "text-nuit/65"}`}>{o.pitch}</p>
                  <p className="mt-5">
                    <span className={`font-display text-4xl font-extrabold ${o.featured ? "text-white" : "text-violet"}`}>{formatPrice(o.price)}</span>
                    <span className={`ml-1.5 font-display text-sm font-bold ${o.featured ? "text-white/80" : "text-violet"}`}>FCFA</span>
                  </p>
                  <p className={`mt-1 font-mono text-xs ${o.featured ? "text-violet-300" : "text-violet-500"}`}>Livraison : {o.delay}</p>
                </Link>
              </Reveal>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link href="/offres" className="btn-violet">
              Voir le détail des offres <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 6. Pourquoi nous */}
      <section className="px-5 pb-8 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <SectionHeading tag="<valeurs />" title="Ce qui nous guide" intro="Quatre valeurs, que vous retrouverez dans chacun de nos échanges." />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {values.map((v, i) => (
              <Reveal key={v.title} delay={i * 70} className="cut rounded-2xl bg-lavande p-7">
                <IconBadge name={v.icon} />
                <h3 className="mt-5 text-lg font-bold">{v.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-nuit/70">{v.text}</p>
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
