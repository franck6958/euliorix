"use client";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { fcfa, linesTotals, type QuoteLine, type Unit } from "@/lib/platform";
import { SM } from "./ui";

/** Dernière étape avant l'envoi d'un devis : l'équipe ajuste les intitulés, les quantités et les prix. */
export function QuoteEditor({ lines: initial, busy, onSend, children }: { lines: QuoteLine[]; busy: boolean; onSend: (lines: QuoteLine[]) => void; children?: React.ReactNode }) {
  const [lines, setLines] = useState(() => initial.map((l, key) => ({ ...l, key })));
  const set = (key: number, patch: Partial<QuoteLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const add = () => setLines((ls) => [...ls, { key: Math.max(-1, ...ls.map((l) => l.key)) + 1, id: "libre", name: "", q: 1, price: 0, unit: "fixe" as Unit, from: false, base: false, days: 0 }]);
  const t = linesTotals(lines);
  const estimate = initial.some((l) => l.from);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSend(lines.map(({ key: _key, ...l }) => ({ ...l, from: false }))); }}>
      <p className={`rounded-xl px-4 py-3 text-[13px] ${estimate ? "bg-spark/15" : "bg-lavande/60 text-nuit/75"}`}>
        {estimate
          ? <><b>Ce devis contient des prix « à partir de ».</b> Fixez le prix définitif : c&apos;est celui que le client signera et paiera.</>
          : "Vérifiez les prix : ce sont ceux que le client signera et paiera."}
      </p>
      <ul className="mt-4 space-y-2.5">
        {lines.map((l) => (
          <li key={l.key} className="rounded-xl p-3 ring-1 ring-violet-100">
            <div className="flex items-center gap-2">
              <input aria-label="Prestation" required maxLength={200} value={l.name} onChange={(e) => set(l.key, { name: e.target.value })} placeholder="Prestation" className="field min-w-0 flex-1" />
              <button type="button" aria-label={`Retirer ${l.name || "la ligne"}`} disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-nuit/50 hover:bg-lavande disabled:opacity-30"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-2 grid grid-cols-[1fr_4.5rem_8.5rem] gap-2">
              <label className="text-[12px] font-semibold text-nuit/60">Prix (FCFA){l.from ? " · à fixer" : ""}
                <input type="number" required min={0} max={1_000_000_000} step={1} value={Number.isNaN(l.price) ? "" : l.price} onChange={(e) => set(l.key, { price: e.target.valueAsNumber })} className="field mt-1" />
              </label>
              <label className="text-[12px] font-semibold text-nuit/60">Quantité
                <input type="number" required min={1} max={100} step={1} value={Number.isNaN(l.q) ? "" : l.q} onChange={(e) => set(l.key, { q: e.target.valueAsNumber })} className="field mt-1" />
              </label>
              <label className="text-[12px] font-semibold text-nuit/60">Facturation
                <select value={l.unit} onChange={(e) => set(l.key, { unit: e.target.value as Unit })} className="field mt-1">
                  <option value="fixe">Une fois</option><option value="page">Par page</option><option value="mois">Par mois</option>
                </select>
              </label>
            </div>
          </li>
        ))}
      </ul>
      {lines.length < 30 && <button type="button" onClick={add} className={`btn-ghost mt-3 ${SM}`}><Plus className="h-4 w-4" /> Ajouter une ligne</button>}
      <div className="mt-4 rounded-xl bg-lavande p-4 text-sm">
        <div className="flex justify-between"><b>Total du projet</b><b>{fcfa(t.once || 0)}</b></div>
        {t.month > 0 && <div className="mt-1 flex justify-between"><span>Abonnement</span><span>{fcfa(t.month)} / mois</span></div>}
        <div className="mt-1 flex justify-between"><span>À payer à la signature</span><b className="text-violet">{fcfa((t.deposit || 0) + (t.month || 0))}</b></div>
        {t.once > 0 && <div className="mt-1 flex justify-between text-nuit/60"><span>Solde, facturé à la mise en ligne</span><span>{fcfa(t.once - t.deposit)}</span></div>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button disabled={busy} className={`btn-violet ${SM}`}>Envoyer au client pour signature</button>
        {children}
      </div>
    </form>
  );
}
