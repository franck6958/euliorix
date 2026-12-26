import Link from "@/components/Lien";
import { Check } from "lucide-react";
import { type Offer, type Tone } from "@/lib/data";
import { CountUp } from "./CountUp";

const d = (ms: number) => ({ "--d": ms }) as React.CSSProperties;

/** Couleurs de chaque teinte de carte, toutes tirées de la charte. */
const TONES: Record<Tone, { card: string; title: string; text: string; soft: string; price: string; delay: string; check: string; btn: string; badge: string; shine: boolean }> = {
  lavande: { card: "bg-lavande", title: "", text: "text-nuit/70", soft: "text-nuit/55", price: "text-violet", delay: "text-violet-500", check: "text-violet", btn: "btn-violet", badge: "bg-spark text-nuit", shine: false },
  violet: { card: "bg-violet text-white shadow-2xl shadow-violet/30", title: "!text-white", text: "text-white/80", soft: "text-white/70", price: "text-white", delay: "text-violet-300", check: "text-spark", btn: "btn-spark", badge: "bg-spark text-nuit", shine: true },
  nuit: { card: "bg-nuit text-white shadow-2xl shadow-nuit/30", title: "!text-white", text: "text-white/75", soft: "text-white/60", price: "text-spark", delay: "text-white/50", check: "text-spark", btn: "btn-spark", badge: "bg-spark text-nuit", shine: true },
  spark: { card: "bg-spark text-nuit shadow-2xl shadow-spark/30", title: "!text-nuit", text: "text-nuit/80", soft: "text-nuit/65", price: "text-violet", delay: "text-nuit/60", check: "text-violet", btn: "btn-violet", badge: "bg-violet text-white", shine: true },
};

export function OfferCard({ offer, index = 0 }: { offer: Offer; index?: number }) {
  const f = offer.featured;
  const t = TONES[offer.tone ?? (f ? "violet" : "lavande")];
  const b = index * 140;
  return (
    <div data-a="rise" style={d(b)} className={`of-card cut cut-lg relative flex h-full flex-col overflow-hidden rounded-3xl p-6 sm:p-8 ${t.card} ${f ? "lg:-my-4 lg:py-12" : ""}`}>
      {t.shine && <span aria-hidden className="of-shine pointer-events-none absolute inset-0" />}
      <div className="relative flex items-center gap-3">
        <h3 className={`text-2xl font-bold ${t.title}`}>{offer.name}</h3>
        {f && <span data-a="pop" style={d(b + 450)} className={`of-badge rounded-full px-2.5 py-1 font-display text-[11px] font-bold uppercase tracking-wider ${t.badge}`}>Recommandé</span>}
      </div>
      <p className={`mt-2 text-[15px] ${t.text}`}>{offer.pitch}</p>
      <p className="mt-6 flex flex-wrap items-baseline gap-x-2">
        {offer.from && <span className={`w-full text-[13px] font-medium ${t.soft}`}>à partir de</span>}
        <CountUp value={offer.price} delay={b + 200} className={`font-display text-5xl font-extrabold tracking-tight ${t.price}`} />
        <span className={`font-display text-sm font-bold ${t.price}`}>FCFA</span>
      </p>
      <p className={`mt-2 font-display text-xs font-semibold ${t.delay}`}>Livraison : {offer.delay}</p>
      <ul className="mt-6 flex-1 space-y-3">
        {offer.features.map((x, k) => (
          <li key={x} data-a="slide" style={d(b + 350 + k * 90)} className="flex gap-3 text-[15px]">
            <Check data-a="pop" style={d(b + 450 + k * 90)} className={`mt-0.5 h-5 w-5 shrink-0 ${t.check}`} strokeWidth={2.5} />
            <span>{x}</span>
          </li>
        ))}
      </ul>
      <Link href={`/contact?offre=${encodeURIComponent(offer.name)}`} data-a="rise" style={d(b + 500 + offer.features.length * 90)} className={`relative mt-8 w-full ${t.btn}`}>
        Choisir {offer.name}
      </Link>
    </div>
  );
}
