import Link from "next/link";
import { Check } from "lucide-react";
import { type offers } from "@/lib/data";
import { CountUp } from "./CountUp";

const d = (ms: number) => ({ "--d": ms }) as React.CSSProperties;

export function OfferCard({ offer, index = 0 }: { offer: (typeof offers)[number]; index?: number }) {
  const f = offer.featured;
  const b = index * 140;
  return (
    <div data-a="rise" style={d(b)} className={`of-card cut cut-lg relative flex h-full flex-col overflow-hidden rounded-3xl p-6 sm:p-8 ${f ? "bg-violet text-white shadow-2xl shadow-violet/30 lg:-my-4 lg:py-12" : "bg-lavande"}`}>
      {f && <span aria-hidden className="of-shine pointer-events-none absolute inset-0" />}
      <div className="relative flex items-center gap-3">
        <h3 className={`text-2xl font-bold ${f ? "!text-white" : ""}`}>{offer.name}</h3>
        {f && <span data-a="pop" style={d(b + 450)} className="of-badge rounded-full bg-spark px-2.5 py-1 font-display text-[11px] font-bold uppercase tracking-wider text-nuit">Recommandé</span>}
      </div>
      <p className={`mt-2 text-[15px] ${f ? "text-white/80" : "text-nuit/70"}`}>{offer.pitch}</p>
      <p className="mt-6 flex items-baseline gap-2">
        <CountUp value={offer.price} delay={b + 200} className={`font-display text-5xl font-extrabold tracking-tight ${f ? "text-white" : "text-violet"}`} />
        <span className={`font-display text-sm font-bold ${f ? "text-white/80" : "text-violet"}`}>FCFA</span>
      </p>
      <p className={`mt-2 font-mono text-xs ${f ? "text-violet-300" : "text-violet-500"}`}>Livraison : {offer.delay}</p>
      <ul className="mt-6 flex-1 space-y-3">
        {offer.features.map((x, k) => (
          <li key={x} data-a="slide" style={d(b + 350 + k * 90)} className="flex gap-3 text-[15px]">
            <Check data-a="pop" style={d(b + 450 + k * 90)} className={`mt-0.5 h-5 w-5 shrink-0 ${f ? "text-spark" : "text-violet"}`} strokeWidth={2.5} />
            <span>{x}</span>
          </li>
        ))}
      </ul>
      <Link href={`/contact?offre=${encodeURIComponent(offer.name)}`} data-a="rise" style={d(b + 500 + offer.features.length * 90)} className={`relative mt-8 w-full ${f ? "btn-spark" : "btn-violet"}`}>
        Choisir {offer.name}
      </Link>
    </div>
  );
}
