"use client";
import Link from "@/components/Lien";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Briefcase, Check, Clock, Code2, Database, Minus, Palette, Plus, Repeat, Shield, Smartphone } from "lucide-react";
import { whatsappUrl } from "@/lib/data";
import { CATS, calc, cartSummary, defaultCatalog, fcfa, unitLabel, type Cart, type CatId, type Item } from "@/lib/platform";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";

const catIcon: Record<CatId, React.ReactNode> = {
  web: <Code2 className="h-4 w-4" />,
  metier: <Briefcase className="h-4 w-4" />,
  gestion: <Database className="h-4 w-4" />,
  app: <Smartphone className="h-4 w-4" />,
  design: <Palette className="h-4 w-4" />,
  secu: <Shield className="h-4 w-4" />,
  suivi: <Repeat className="h-4 w-4" />,
};

const STORE = "euliorix-simulateur";

/**
 * Simulateur de prix.
 * Sur le site : le récapitulatif part vers le formulaire de devis ou WhatsApp.
 * Dans l'espace client (démo) : `onSubmit` crée un devis fictif.
 */
export function Configurator({
  catalog = defaultCatalog(),
  onSubmit,
  submitLabel = "Recevoir mon devis",
  dark = false,
}: {
  catalog?: Item[];
  onSubmit?: (cart: Cart) => void;
  submitLabel?: string;
  dark?: boolean;
}) {
  const [cat, setCat] = useState<CatId>("web");
  const [cart, setCart] = useState<Cart>({ dynamique: 1 });
  const persist = !onSubmit;

  useEffect(() => {
    if (!persist) return;
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || "null");
      if (saved && typeof saved === "object") setCart(saved);
    } catch {}
  }, [persist]);
  useEffect(() => {
    if (persist) localStorage.setItem(STORE, JSON.stringify(cart));
  }, [cart, persist]);

  const r = useMemo(() => calc(cart, catalog), [cart, catalog]);
  const info = CATS.find((c) => c.id === cat)!;
  const items = catalog.filter((x) => x.cat === cat);
  const bases = items.filter((x) => x.base);
  const opts = items.filter((x) => !x.base);
  const count = (c: CatId) => catalog.filter((x) => x.cat === c && cart[x.id]).length;

  function toggle(it: Item) {
    setCart((prev) => {
      const next = { ...prev };
      if (next[it.id]) delete next[it.id];
      else {
        // Une seule formule de site à la fois, qu'elle soit dans « Sites web » ou dans « Sites métier ».
      if (it.base && CATS.find((c) => c.id === it.cat)?.exclusive) catalog.filter((x) => x.base && CATS.find((c) => c.id === x.cat)?.exclusive).forEach((x) => delete next[x.id]);
        next[it.id] = 1;
      }
      return next;
    });
  }
  const setQty = (id: string, d: number) => setCart((p) => ({ ...p, [id]: Math.max(1, (p[id] || 1) + d) }));

  const summary = cartSummary(cart, catalog);
  const base = r.lines.find((l) => l.it.base)?.it.name;
  const contactHref = `/contact?${new URLSearchParams({ projet: summary, ...(base ? { offre: base } : {}) })}`;

  return (
    <div className="@container">
    <div className="grid items-start gap-6 @4xl:grid-cols-[1fr_340px] @4xl:gap-8">
      <div className="min-w-0">
        <div role="tablist" aria-label="Catégories de services" className="snap-row -mx-5 mb-5 flex gap-2 px-5 sm:mx-0 sm:flex-wrap sm:px-0">
          {CATS.map((c) => {
            const on = c.id === cat;
            const n = count(c.id);
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setCat(c.id)}
                className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 font-display text-sm font-semibold transition-colors ${
                  on ? "bg-violet text-white" : dark ? "bg-white text-violet ring-1 ring-violet-100 hover:bg-lavande" : "bg-lavande text-violet hover:bg-violet-100"
                }`}
              >
                {catIcon[c.id]} {c.name}
                {n > 0 && <span className="rounded-full bg-spark px-1.5 font-mono text-[11px] text-nuit">{n}</span>}
              </button>
            );
          })}
        </div>
        <p className="mb-5 text-[15px] text-nuit/65">{info.hint}</p>

        {bases.length > 0 && (
          <div className="mb-6 grid gap-3 @2xl:grid-cols-3">
            {bases.map((b) => {
              const on = !!cart[b.id];
              return (
                <button
                  key={b.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => toggle(b)}
                  className={`cfg-pick relative flex flex-col rounded-2xl border-2 bg-white p-5 text-left transition-all ${on ? "border-violet shadow-lg shadow-violet/10" : "border-violet-100 hover:border-violet-300"}`}
                >
                  {b.reco && <span className="absolute -top-2.5 left-4 rounded-md bg-spark px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-wider text-nuit">Recommandé</span>}
                  <span className={`absolute right-4 top-4 h-5 w-5 rounded-full border-2 transition-all ${on ? "border-[6px] border-violet" : "border-violet-100"}`} />
                  <span className="pr-6 font-display text-lg font-bold text-violet">{b.name}</span>
                  <span className="mt-1 text-[13px] leading-snug text-nuit/60">{b.desc}</span>
                  <span className="mt-3 font-display text-2xl font-extrabold text-nuit">
                    {fcfa(b.price).replace(" FCFA", "")} <span className="text-xs font-bold text-nuit/50">FCFA</span>
                  </span>
                  <span className="mt-1 inline-flex items-center gap-1 font-display text-[11px] font-semibold text-violet-500"><Clock className="h-3 w-3" /> {b.delay}</span>
                  <ul className="mt-3 space-y-1 text-[13px] text-nuit/70">
                    {b.features?.slice(0, 4).map((f) => (
                      <li key={f} className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet" strokeWidth={3} />{f}</li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>
        )}

        {opts.length > 0 && (
          <>
            {bases.length > 0 && <h3 className="mb-3 font-display text-sm font-bold uppercase tracking-wide !text-nuit/50">Options</h3>}
            <div className="space-y-2.5">
              {opts.map((o) => {
                const on = !!cart[o.id];
                return (
                  <div
                    key={o.id}
                    role="checkbox"
                    aria-checked={on}
                    tabIndex={0}
                    onClick={() => toggle(o)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggle(o);
                      }
                    }}
                    className={`flex cursor-pointer items-center gap-4 rounded-xl border-2 bg-white px-4 py-3.5 transition-colors ${on ? "border-violet" : "border-violet-100 hover:border-violet-300"}`}
                  >
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${on ? "border-violet bg-violet text-white" : "border-violet-100"}`}>
                      {on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-nuit">{o.name}</span>
                      <span className="block text-[13px] text-nuit/60">{o.desc}</span>
                    </span>
                    {o.qty && on && (
                      <span className="flex items-center overflow-hidden rounded-lg ring-1 ring-violet-100" onClick={(e) => e.stopPropagation()}>
                        <button type="button" aria-label="Une page de moins" onClick={() => setQty(o.id, -1)} className="flex h-8 w-8 items-center justify-center hover:bg-lavande"><Minus className="h-3.5 w-3.5" /></button>
                        <span className="min-w-7 text-center font-mono text-sm font-bold">{cart[o.id]}</span>
                        <button type="button" aria-label="Une page de plus" onClick={() => setQty(o.id, 1)} className="flex h-8 w-8 items-center justify-center hover:bg-lavande"><Plus className="h-3.5 w-3.5" /></button>
                      </span>
                    )}
                    <span className="shrink-0 text-right">
                      {o.from && <span className="block text-[11px] text-nuit/50">à partir de</span>}
                      <span className="font-display text-[15px] font-bold text-violet">{fcfa(o.price)}</span>
                      {o.unit !== "fixe" && <span className="block text-[11px] text-nuit/50">{unitLabel(o.unit)}</span>}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <aside aria-live="polite" className="cut cut-lg rounded-3xl bg-nuit p-6 text-white @4xl:sticky @4xl:top-24">
        <h3 className="font-display text-lg font-bold !text-white">Votre projet</h3>
        <p className="mt-1 text-[13px] text-white/55">
          {r.lines.length} service{r.lines.length > 1 ? "s" : ""} choisi{r.lines.length > 1 ? "s" : ""}
          {r.days ? ` · environ ${Math.ceil(r.days / 7)} semaine${Math.ceil(r.days / 7) > 1 ? "s" : ""}` : ""}
        </p>
        <div className="mt-4 max-h-56 space-y-2 overflow-auto border-t border-white/10 pt-3">
          {r.lines.length ? (
            r.lines.map(({ it, q, t }) => (
              <div key={it.id} className="cfg-line flex justify-between gap-3 text-[13.5px] text-white/80">
                <span>{it.name}{q > 1 ? ` × ${q}` : ""}</span>
                <b className="whitespace-nowrap font-semibold text-white">{fcfa(t).replace(" FCFA", "")}{it.unit === "mois" ? " /mois" : ""}</b>
              </div>
            ))
          ) : (
            <p className="py-2 text-[13.5px] text-white/50">Choisissez au moins un service.</p>
          )}
        </div>
        <div className="mt-4 border-t border-white/10 pt-4">
          <p className="font-display text-[11px] font-bold uppercase tracking-wider text-white/50">{r.from ? "Estimation, à partir de" : "Total du projet"}</p>
          <p key={r.once} className="cfg-total font-display text-3xl font-extrabold">{fcfa(r.once)}</p>
          {r.month > 0 && (
            <p className="mt-1.5 flex justify-between text-[13.5px] text-white/70">Puis chaque mois <b className="text-spark">{fcfa(r.month)}</b></p>
          )}
          <p className="mt-1.5 flex justify-between text-[13.5px] text-white/70">Acompte à la commande (50 %) <b className="text-spark">{fcfa(r.deposit)}</b></p>
        </div>
        {onSubmit ? (
          <button type="button" disabled={!r.lines.length} onClick={() => onSubmit(cart)} className="btn-spark mt-5 w-full disabled:pointer-events-none disabled:opacity-40">
            {submitLabel} <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <>
            <Link href={contactHref} aria-disabled={!r.lines.length} className={`btn-spark mt-5 w-full ${r.lines.length ? "" : "pointer-events-none opacity-40"}`}>
              {submitLabel} <ArrowRight className="h-4 w-4" />
            </Link>
            <a href={whatsappUrl(summary)} target="_blank" rel="noopener noreferrer" className="btn-ghost-dark mt-2.5 w-full !py-2.5">
              <WhatsAppIcon className="h-4 w-4" /> Envoyer sur WhatsApp
            </a>
          </>
        )}
        <p className="mt-4 text-[12px] leading-relaxed text-white/45">
          Prix en FCFA, valables 30 jours. Deux séries de modifications incluses.{r.from ? " Pour le sur mesure, le prix est confirmé après l'analyse." : ""}
        </p>
      </aside>
    </div>
    </div>
  );
}
