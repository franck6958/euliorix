import type { Metadata } from "next";
import { services } from "@/lib/data";
import { IconBadge } from "@/components/Icon";
import { Sparkle } from "@/components/Sparkle";
import { ServicesExplorer } from "@/components/ServicesExplorer";
import { CtaBanner } from "@/components/CtaBanner";

export const metadata: Metadata = {
  title: "Services : sites web, applications web et mobiles, design",
  description: "Analyse et conception, création de sites web, applications web et mobiles, design graphique, sécurisation et communication digitale. Expliqué simplement.",
  alternates: { canonical: "/services" },
};

// Position (en %) et inclinaison des six icônes flottantes de l'en-tête.
const tiles = [
  { x: 6, y: 6, r: -6 },
  { x: 52, y: 0, r: 5 },
  { x: 76, y: 34, r: -4 },
  { x: 26, y: 40, r: 7 },
  { x: 56, y: 68, r: -7 },
  { x: 2, y: 72, r: 4 },
];

export default function ServicesPage() {
  const title = ["Nos", "services"];

  return (
    <>
      <section className="relative overflow-hidden bg-violet text-white">
        <div className="pattern pattern-drift absolute inset-0" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 pb-20 pt-36 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:pb-24">
          <div>
            <p className="tag hero-fade mb-4 !text-spark" style={{ "--d": 0 } as React.CSSProperties}>Nos services</p>
            <h1 aria-label="Nos services" className="text-5xl font-extrabold !text-white sm:text-6xl">
              {title.map((w, k) => (
                <span key={w} aria-hidden className="mr-[0.25em] inline-block overflow-hidden align-top pb-[0.1em] -mb-[0.1em]">
                  <span className="hero-word" style={{ "--d": 150 + k * 140 } as React.CSSProperties}>{w}</span>
                </span>
              ))}
              <span className="hero-fade inline-block" style={{ "--d": 550 } as React.CSSProperties}>
                <Sparkle className="ml-1 h-8 w-8 align-middle" />
              </span>
            </h1>
            <p className="hero-fade mt-6 max-w-xl text-lg leading-relaxed text-white/80 sm:text-xl" style={{ "--d": 450 } as React.CSSProperties}>
              Six domaines d&apos;intervention, expliqués avec des mots simples. Pour chacun : ce que c&apos;est, pour qui, et ce que vous y gagnez.
            </p>
            <p className="hero-fade mt-8 inline-flex items-center gap-2 text-sm font-medium text-white/60" style={{ "--d": 700 } as React.CSSProperties}>
              <span className="scroll-hint" aria-hidden />
              Faites défiler pour découvrir chaque service
            </p>
          </div>

          {/* Les six services qui flottent */}
          <div aria-hidden className="relative hidden h-[340px] lg:block">
            <span className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-spark/15 blur-3xl" />
            {tiles.map((t, i) => (
              <div key={i} className="hero-tile absolute" style={{ left: `${t.x}%`, top: `${t.y}%`, "--d": 300 + i * 120 } as React.CSSProperties}>
                <div className="float-tile rounded-2xl bg-white p-3 shadow-xl shadow-nuit/30" style={{ "--r": `${t.r}deg`, "--fd": -i * 0.9 } as React.CSSProperties}>
                  <IconBadge name={services[i].icon} size="lg" active={i === 1} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ServicesExplorer />

      <CtaBanner />
    </>
  );
}
