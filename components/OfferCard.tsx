import Link from "next/link";
import { Check } from "lucide-react";
import { formatPrice, type offers } from "@/lib/data";

export function OfferCard({ offer }: { offer: (typeof offers)[number] }) {
  const f = offer.featured;
  return (
    <div className={`cut cut-lg relative flex h-full flex-col rounded-3xl p-6 sm:p-8 ${f ? "bg-violet text-white shadow-2xl shadow-violet/30 lg:-my-4 lg:py-12" : "bg-lavande"}`}>
      <div className="flex items-center gap-3">
        <h3 className={`text-2xl font-bold ${f ? "!text-white" : ""}`}>{offer.name}</h3>
        {f && <span className="rounded-full bg-spark px-2.5 py-1 font-mono text-[11px] font-bold uppercase text-nuit">Recommandé</span>}
      </div>
      <p className={`mt-2 text-[15px] ${f ? "text-white/80" : "text-nuit/70"}`}>{offer.pitch}</p>
      <p className="mt-6 flex items-baseline gap-2">
        <span className={`font-display text-5xl font-extrabold tracking-tight ${f ? "text-white" : "text-violet"}`}>{formatPrice(offer.price)}</span>
        <span className={`font-display text-sm font-bold ${f ? "text-white/80" : "text-violet"}`}>FCFA</span>
      </p>
      <p className={`mt-2 font-mono text-xs ${f ? "text-violet-300" : "text-violet-500"}`}>Livraison : {offer.delay}</p>
      <ul className="mt-6 flex-1 space-y-3">
        {offer.features.map((x) => (
          <li key={x} className="flex gap-3 text-[15px]">
            <Check className={`mt-0.5 h-5 w-5 shrink-0 ${f ? "text-spark" : "text-violet"}`} strokeWidth={2.5} />
            <span>{x}</span>
          </li>
        ))}
      </ul>
      <Link href={`/contact?offre=${encodeURIComponent(offer.name)}`} className={`mt-8 w-full ${f ? "btn-spark" : "btn-violet"}`}>
        Choisir {offer.name}
      </Link>
    </div>
  );
}
