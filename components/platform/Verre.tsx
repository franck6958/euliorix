"use client";
// Style « verre » de l'espace : chiffres qui comptent et colonne de widgets, d'après les vraies données.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

/** Fait défiler le nombre placé au début du texte (« 60 000 FCFA ») jusqu'à sa valeur. Le texte final est toujours l'original. */
export function Compte({ text }: { text: string }) {
  const [shown, setShown] = useState(text);
  const from = useRef(0);
  useEffect(() => {
    const m = text.match(/^\d[\d\s]*/);
    const end = m ? Number(m[0].replace(/\s/g, "")) : NaN;
    if (!m || !end || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(text); return; }
    const start = from.current, rest = text.slice(m[0].trimEnd().length), t0 = performance.now();
    let id = 0;
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 700));
      const v = Math.round(start + (end - start) * (1 - Math.pow(1 - k, 4)));
      if (k < 1) { setShown(v.toLocaleString("fr-FR") + rest); id = requestAnimationFrame(step); }
      else { from.current = end; setShown(text); }
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [text]);
  return <>{shown}</>;
}

export type Mois = { key: string; name: string; short: string; n: number };
/** Total par mois sur les 7 derniers mois, mois en cours compris. */
export function parMois(items: { d: string; n: number }[]): Mois[] {
  const now = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 6 + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return { key, name: d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }), short: d.toLocaleDateString("fr-FR", { month: "narrow" }), n: items.filter((x) => x.d.startsWith(key)).reduce((s, x) => s + x.n, 0) };
  });
}

function Widget({ title, value, sub, className = "", children, action }: { title: string; value: string; sub: string; className?: string; children?: ReactNode; action?: { label: string; run: () => void } }) {
  return (
    <section className={`verre-carte flex flex-col rounded-3xl p-5 ${className}`}>
      <h3 className="!font-sans text-[13px] font-medium !tracking-normal !text-white/80">{title}</h3>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="mt-1 whitespace-nowrap font-display text-xl font-extrabold text-white 2xl:text-2xl"><Compte text={value} /></p>
          <p className="mt-0.5 text-[13px] leading-snug text-white/75">{sub}</p>
        </div>
        {action && <button onClick={action.run} aria-label={action.label} title={action.label} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-spark text-nuit transition-transform hover:scale-110"><ArrowRight className="h-4 w-4" /></button>}
      </div>
      {children}
    </section>
  );
}

function Barres({ data, fmt }: { data: Mois[]; fmt: (n: number) => string }) {
  const top = Math.max(1, ...data.map((m) => m.n));
  return (
    <ul className="mt-4 flex h-28 items-end gap-2">
      {data.map((m, i) => (
        <li key={m.key} title={`${m.name} : ${fmt(m.n)}`} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <span className={`es-bar w-full max-w-6 rounded-md ${i === 6 ? "bg-spark" : "bg-white/85"}`} style={{ height: `${Math.max(4, (m.n / top) * 100)}%`, opacity: m.n ? 1 : 0.35, animationDelay: `${450 + i * 70}ms` }} />
          <span aria-hidden className="text-[11px] font-semibold uppercase text-white/75">{m.short}</span>
          <span className="sr-only">{m.name} : {fmt(m.n)}</span>
        </li>
      ))}
    </ul>
  );
}

function Courbe({ data }: { data: Mois[] }) {
  const top = Math.max(1, ...data.map((m) => m.n));
  const pt = data.map((m, i) => [4 + i * 32, 62 - (m.n / top) * 52] as const);
  const path = pt.map(([x, y], i) => (i ? `C${x - 16},${pt[i - 1][1]} ${x - 16},${y} ${x},${y}` : `M${x},${y}`)).join(" ");
  const [lx, ly] = pt[6];
  return (
    <div className="mt-4">
      <svg viewBox="0 0 200 68" role="img" aria-label={data.map((m) => `${m.name} : ${m.n}`).join(", ")} className="w-full overflow-visible">
        <path d={`${path} L${lx},68 L4,68 Z`} className="verre-aire" />
        <path d={path} pathLength={1} className="verre-trait" />
        <circle cx={lx} cy={ly} r={4} className="verre-point" />
      </svg>
      <p aria-hidden className="mt-1.5 flex justify-between text-[11px] font-semibold uppercase text-white/75">{data.map((m) => <span key={m.key}>{m.short}</span>)}</p>
    </div>
  );
}

function Anneau({ pct }: { pct: number }) {
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={`${pct} %`} className="mx-auto mt-4 w-32">
      <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="9" />
      {pct > 0 && <circle cx="50" cy="50" r="42" pathLength={100} strokeDasharray={`${pct} 100`} transform="rotate(-90 50 50)" className="verre-anneau" />}
      <text x="50" y="57" textAnchor="middle" className="fill-white font-display text-[20px] font-extrabold">{pct} %</text>
    </svg>
  );
}

export type WidgetsData = {
  money: { title: string; items: { d: string; n: number }[] };
  next: { title: string; value: string; sub: string; action?: { label: string; run: () => void } };
  leads?: { d: string; n: number }[];
  project?: { name: string; pct: number } | null;
  fmt: (n: number) => string;
};
export function Widgets({ money, next, leads, project, fmt }: WidgetsData) {
  const m = parMois(money.items), l = leads && parMois(leads);
  const sum = (x: Mois[]) => x.reduce((n, y) => n + y.n, 0);
  return (
    <>
      <Widget title={money.title} value={fmt(sum(m))} sub="Sur les 7 derniers mois" className="verre-vif"><Barres data={m} fmt={fmt} /></Widget>
      <Widget title={next.title} value={next.value} sub={next.sub} action={next.action} />
      {l ? <Widget title="Demandes du site" value={String(sum(l))} sub="Sur les 7 derniers mois"><Courbe data={l} /></Widget>
        : <Widget title="Avancement" value={project ? `${project.pct} %` : "Aucun projet"} sub={project?.name ?? "Il démarre à la signature du devis"}>{project && <Anneau pct={project.pct} />}</Widget>}
    </>
  );
}
