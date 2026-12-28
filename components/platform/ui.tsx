import { Check } from "lucide-react";
import { STAGES } from "@/lib/platform";
import { fdate } from "@/lib/demo";
import { Compte } from "./Verre";

export const SM = "!px-3.5 !py-2 !text-[13px] !rounded-lg";

/* ---------- Petits éléments d'interface ---------- */
export function Badge({ tone, children }: { tone: "ok" | "warn" | "err" | "info" | "mut"; children: React.ReactNode }) {
  const c = {
    ok: "bg-emerald-50 text-emerald-700",
    warn: "bg-spark/15 text-[#8a5300]",
    err: "bg-red-50 text-red-700",
    info: "bg-lavande text-violet",
    mut: "bg-nuit/5 text-nuit/55",
  }[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${c}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}
export const Card = ({ className = "", children }: { className?: string; children: React.ReactNode }) => (
  <div className={`rounded-2xl bg-white p-5 ring-1 ring-violet-100 ${className}`}>{children}</div>
);
export const CardHead = ({ title, right }: { title: React.ReactNode; right?: React.ReactNode }) => (
  <div className="mb-4 flex items-center justify-between gap-3">
    <h3 className="font-display text-base font-bold">{title}</h3>
    {right}
  </div>
);
export function Kpi({ label, value, sub, accent }: { label: string; value: React.ReactNode; sub?: React.ReactNode; accent?: boolean }) {
  return (
    <div className={`es-pop verre-kpi rounded-2xl p-5 ${accent ? "bg-violet text-white" : "bg-white ring-1 ring-violet-100"}`}>
      <p className={`font-display text-[11px] font-bold uppercase tracking-wider ${accent ? "text-white/70" : "text-nuit/50"}`}>{label}</p>
      <p className={`mt-1.5 font-display text-2xl font-extrabold ${accent ? "text-white" : "text-nuit"}`}>{typeof value === "string" || typeof value === "number" ? <Compte text={String(value)} /> : value}</p>
      {sub && <p className={`mt-0.5 text-[13px] ${accent ? "text-white/70" : "text-nuit/55"}`}>{sub}</p>}
    </div>
  );
}
export const Empty = ({ children }: { children: React.ReactNode }) => <div className="px-4 py-8 text-center text-sm text-nuit/55">{children}</div>;
export function Progress({ value }: { value: number }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-lavande">
      <div className="h-full rounded-full bg-gradient-to-r from-violet to-spark transition-[width] duration-700" style={{ width: `${value}%` }} />
    </div>
  );
}
export function Stages({ stage }: { stage: number }) {
  return (
    <ol className="mt-4 grid gap-1" style={{ gridTemplateColumns: `repeat(${STAGES.length}, 1fr)` }}>
      {STAGES.map((s, i) => {
        const done = i < stage;
        const cur = i === stage;
        return (
          <li key={s} className={`relative flex flex-col items-center gap-1.5 text-center text-[11px] sm:text-xs ${cur ? "font-semibold text-nuit" : "text-nuit/50"}`}>
            {i < STAGES.length - 1 && <span className={`absolute left-1/2 top-3.5 h-0.5 w-full ${done ? "bg-violet" : "bg-violet-100"}`} />}
            <span className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold ${done ? "border-violet bg-violet text-white" : cur ? "border-spark bg-spark text-nuit ring-4 ring-spark/20" : "border-violet-100 bg-white"}`}>
              {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
            </span>
            <span className="hidden hyphens-auto break-words leading-tight @md:block" lang="fr">{s}</span>
          </li>
        );
      })}
    </ol>
  );
}
/** Tableau. « dense » réduit les marges des cellules pour les tableaux larges. */
export function Table({ head, children, empty, emptyText, dense }: { head: React.ReactNode[]; children: React.ReactNode; empty?: boolean; emptyText?: string; dense?: boolean }) {
  const px = dense ? "px-3" : "px-4";
  return (
    <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-violet-100">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <thead>
          <tr>{head.map((h, i) => <th key={i} className={`whitespace-nowrap border-b border-violet-100 ${px} py-3 font-display text-[11px] font-bold uppercase tracking-wider text-nuit/50`}>{h}</th>)}</tr>
        </thead>
        <tbody className={`[&_td]:border-b [&_td]:border-violet-100/70 ${dense ? "[&_td]:px-3" : "[&_td]:px-4"} [&_td]:py-3 [&_td]:align-middle [&_tr:last-child_td]:border-0 [&_tr:hover_td]:bg-lavande/40`}>
          {children}
        </tbody>
      </table>
      {empty && <Empty>{emptyText ?? "Rien pour le moment."}</Empty>}
    </div>
  );
}
export const Todo = ({ icon, tone, title, sub, action }: { icon: React.ReactNode; tone: "o" | "v" | "g"; title: string; sub: string; action?: React.ReactNode }) => (
  <div className="es-pop flex items-center gap-3.5 rounded-xl bg-white p-3.5 ring-1 ring-violet-100">
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone === "o" ? "bg-spark/15 text-[#8a5300]" : tone === "v" ? "bg-lavande text-violet" : "bg-emerald-50 text-emerald-700"}`}>{icon}</span>
    <span className="min-w-0 flex-1">
      <b className="block text-sm font-semibold text-nuit">{title}</b>
      <span className="block truncate text-[13px] text-nuit/55">{sub}</span>
    </span>
    {action}
  </div>
);


export function Timeline({ events }: { events: { d: string; t: string; sub?: string }[] }) {
  if (!events.length) return <Empty>Pas encore d&apos;activité.</Empty>;
  return (
    <ul className="space-y-0">
      {events.map((e, k) => (
        <li key={k} className="relative pb-4 pl-6 text-sm last:pb-0">
          <span className="absolute left-1 top-1.5 h-2 w-2 rounded-full bg-violet" />
          {k < events.length - 1 && <span className="absolute bottom-0 left-[7.5px] top-4 w-px bg-violet-100" />}
          {e.t}
          <small className="block text-xs text-nuit/45">{fdate(e.d)}{e.sub ? ` · ${e.sub}` : ""}</small>
        </li>
      ))}
    </ul>
  );
}

