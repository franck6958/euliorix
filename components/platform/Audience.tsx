"use client";
// Rubrique « Audience » de l'espace équipe : qui est sur le site en ce moment, combien de visiteurs,
// d'où ils viennent, quelles pages ils lisent, sur quel appareil, et combien de visites finissent en demande de devis.
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Clock, Eye, FileText, Globe, Monitor, RefreshCw, Smartphone, Tablet, Users } from "lucide-react";
import type { Audience, Period } from "@/lib/analytics";
import { Card } from "./ui";

const REFRESH_MS = 5_000;
const PERIODS: [Period, string, string][] = [
  ["today", "Aujourd'hui", "vs hier à la même heure"],
  ["7d", "7 jours", "vs les 7 jours d'avant"],
  ["30d", "30 jours", "vs les 30 jours d'avant"],
];
const PAGE_NAMES: Record<string, string> = {
  "/": "Accueil", "/services": "Services", "/offres": "Offres et tarifs", "/realisations": "Réalisations", "/apropos": "À propos", "/a-propos": "À propos", "/about": "À propos",
  "/contact": "Contact et devis", "/espace-client": "Espace client", "/mentions-legales": "Mentions légales", "/confidentialite": "Confidentialité", "/cookies": "Cookies",
};
const pageName = (p: string) => {
  const base = p.split("?")[0];
  return PAGE_NAMES[base] || base;
};
const nf = (n: number) => n.toLocaleString("fr-FR");
const dur = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`);
const since = (iso: string, nowMs: number) => {
  const s = Math.max(0, Math.round((nowMs - Date.parse(iso)) / 1000));
  return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
};
const hour = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Douala" });

function DeviceIcon({ d, className = "h-4 w-4" }: { d: string; className?: string }) {
  return d === "Téléphone" ? <Smartphone className={className} aria-hidden /> : d === "Tablette" ? <Tablet className={className} aria-hidden /> : <Monitor className={className} aria-hidden />;
}

/** Variation par rapport à la période précédente : flèche, pourcentage et couleur (plus de visites = mieux). */
function Delta({ cur, prev, label }: { cur: number; prev: number; label: string }) {
  if (!prev && !cur) return <span className="text-nuit/50">Aucune donnée {label.replace(/^vs /, "pour ")}</span>;
  if (!prev) return <span className="text-nuit/55">Rien {label.replace(/^vs /, "")}</span>;
  const pct = Math.round(((cur - prev) / prev) * 100);
  const up = pct > 0;
  const tone = pct === 0 ? "text-nuit/55" : up ? "text-emerald-700" : "text-red-700";
  return (
    <span className={tone}>
      <span aria-hidden>{pct === 0 ? "=" : up ? "▲" : "▼"}</span> {pct > 0 ? "+" : ""}{pct} % <span className="text-nuit/50">{label}</span>
    </span>
  );
}

function Stat({ label, value, sub, icon, live }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon: React.ReactNode; live?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 sm:p-5 ${live ? "bg-violet text-white" : "bg-white ring-1 ring-violet-100"}`}>
      <p className={`flex items-center gap-2 font-display text-[11px] font-bold uppercase tracking-wider ${live ? "text-white/75" : "text-nuit/50"}`}>{icon}{label}</p>
      <p className={`mt-1.5 whitespace-nowrap font-display text-[22px] font-extrabold tabular-nums sm:text-[26px] ${live ? "text-white" : "text-nuit"}`}>{value}</p>
      {sub && <p className={`mt-1 text-[12.5px] leading-snug ${live ? "text-white/75" : ""}`}>{sub}</p>}
    </div>
  );
}

/** Barres des visiteurs par heure ou par jour, avec un tableau équivalent pour les lecteurs d'écran. */
function VisitorsChart({ data, period }: { data: Audience["chart"]; period: Period }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  const total = data.reduce((n, d) => n + d.n, 0);
  const curHour = period === "today" ? Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Africa/Douala" }).format(new Date())) : data.length - 1;
  const every = period === "today" ? 6 : period === "30d" ? 5 : 1;
  const unit = period === "today" ? "par heure" : "par jour";
  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display font-bold">Visiteurs {unit}</h3>
        <p className="text-[13px] text-nuit/55">Maximum : <b className="tabular-nums text-nuit">{nf(max === 1 && !total ? 0 : max)}</b> {period === "today" ? "sur une heure" : "sur un jour"}</p>
      </div>
      <div className="mt-4 flex h-44 items-end gap-[3px] sm:gap-1" aria-hidden>
        {data.map((d, i) => (
          <div key={i} className="group relative flex h-full flex-1 flex-col justify-end">
            <div
              className={`w-full rounded-t-[4px] transition-[height] duration-500 ${i === curHour ? "bg-spark" : d.n ? "bg-violet" : "bg-lavande"} group-hover:opacity-80`}
              style={{ height: d.n ? `${Math.max(4, (d.n / max) * 100)}%` : "3px" }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-nuit px-2 py-1 text-[11px] font-semibold text-white group-hover:block">
              {d.label} · {nf(d.n)}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-[3px] sm:gap-1" aria-hidden>
        {data.map((d, i) => (
          <span key={i} className="flex-1 text-center text-[10px] tabular-nums text-nuit/45">{i % every === 0 ? d.label : ""}</span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Visiteurs {unit}</caption>
        <tbody>{data.map((d, i) => <tr key={i}><th scope="row">{d.label}</th><td>{d.n}</td></tr>)}</tbody>
      </table>
      <p className="mt-3 flex items-center gap-4 text-[12px] text-nuit/55">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-violet" /> Visiteurs</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-spark" /> {period === "today" ? "Heure en cours" : "Aujourd'hui"}</span>
      </p>
    </Card>
  );
}

/** Classement en barres horizontales, trié du plus grand au plus petit. */
function Ranking({ title, rows, total, label = (k: string) => k, icon, empty }: { title: string; rows: { k: string; n: number }[]; total: number; label?: (k: string) => React.ReactNode; icon?: (k: string) => React.ReactNode; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <Card>
      <h3 className="font-display font-bold">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-[14px] text-nuit/55">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {rows.map((r) => (
            <li key={r.k}>
              <div className="flex items-baseline justify-between gap-3 text-[14px]">
                <span className="flex min-w-0 items-center gap-2 truncate">{icon?.(r.k)}<span className="truncate" title={r.k}>{label(r.k)}</span></span>
                <span className="shrink-0 tabular-nums"><b>{nf(r.n)}</b> <span className="text-[12px] text-nuit/50">{total ? Math.round((r.n / total) * 100) : 0} %</span></span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-lavande">
                <div className="h-full rounded-full bg-violet/80" style={{ width: `${(r.n / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Skeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Chargement des statistiques">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4"><div className="col-span-2 h-[108px] animate-pulse rounded-2xl bg-lavande xl:col-span-4" />{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-[108px] animate-pulse rounded-2xl bg-lavande" />)}</div>
      <div className="h-64 animate-pulse rounded-2xl bg-lavande" />
      <div className="h-48 animate-pulse rounded-2xl bg-lavande" />
    </div>
  );
}

type Visitor = Audience["online"][number];

function LiveRow({ v, nowMs }: { v: Visitor; nowMs: number }) {
  const [open, setOpen] = useState(false);
  const who = v.name || (!v.detailed ? "Visiteur" : v.returning ? "Visiteur qui revient" : "Nouveau visiteur");
  return (
    <li className="py-3">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-start gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${v.name ? "bg-violet font-display text-[13px] font-bold text-white" : "bg-lavande text-violet"}`}>
          {v.name ? v.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase() : <DeviceIcon d={v.device} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <b className="text-[15px]">{who}</b>
            {v.known === "client" && <span className="rounded-full bg-violet/10 px-2 py-0.5 text-[11px] font-bold text-violet">Client</span>}
            {v.known === "devis" && <span className="rounded-full bg-spark/20 px-2 py-0.5 text-[11px] font-bold text-[#8a5300]">A demandé un devis</span>}
            {!v.detailed && <span className="rounded-full bg-nuit/5 px-2 py-0.5 text-[11px] font-semibold text-nuit/55">Anonyme</span>}
          </span>
          <span className="mt-0.5 block truncate text-[14px]">
            sur <b className="text-violet">{pageName(v.current)}</b> <span className="text-nuit/45">{v.current !== "/" && pageName(v.current) !== v.current ? v.current : ""}</span>
          </span>
          <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[12.5px] text-nuit/60">
            <span>{v.source === "Direct" ? "Lien direct" : `Depuis ${v.source}`}</span>
            <span className="flex items-center gap-1"><DeviceIcon d={v.device} className="h-3.5 w-3.5" />{v.device} · {v.browser} · {v.os}</span>
            {v.country && <span className="flex items-center gap-1"><Globe className="h-3.5 w-3.5" aria-hidden />{v.country}</span>}
            {v.email && <span className="break-all">{v.email}</span>}
            {v.ip && <span className="font-mono text-[11.5px]">IP {v.ip}</span>}
          </span>
        </span>
        <span className="shrink-0 text-right text-[12.5px] tabular-nums text-nuit/60">
          <span className="block font-semibold text-nuit">{since(v.started_at, nowMs)}</span>
          {v.pages} page{v.pages > 1 ? "s" : ""}
          <ChevronDown className={`ml-auto mt-1 h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </span>
      </button>
      {open && (
        <ol className="ml-[52px] mt-2 space-y-1 border-l-2 border-violet-100 pl-4 text-[13px]">
          {v.trail.map((t, i) => (
            <li key={i} className="flex gap-3"><span className="w-12 shrink-0 tabular-nums text-nuit/50">{hour(t.at)}</span><span className="min-w-0 break-all">{pageName(t.path)}{pageName(t.path) !== t.path && <span className="text-nuit/45"> · {t.path}</span>}</span></li>
          ))}
        </ol>
      )}
    </li>
  );
}

export function AudienceView() {
  const [period, setPeriod] = useState<Period>("today");
  const [data, setData] = useState<Audience | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const req = useRef(0);

  const load = useCallback(async (p: Period) => {
    const n = ++req.current;
    try {
      const res = await fetch(`/api/audience?period=${p}`, { cache: "no-store" });
      const j = (await res.json().catch(() => ({}))) as Audience & { error?: string };
      if (n !== req.current) return; // une réponse plus récente est déjà arrivée
      if (!res.ok) throw new Error(j.error || "Les statistiques n'ont pas pu être chargées.");
      setData(j);
      setErr("");
    } catch (e) {
      if (n === req.current) setErr(e instanceof Error ? e.message : "Connexion impossible.");
    } finally {
      if (n === req.current) setLoading(false);
    }
  }, []);

  // Chargement, puis mise à jour toutes les 5 s tant que l'onglet est visible.
  useEffect(() => {
    setLoading(true);
    void load(period);
    const t = window.setInterval(() => document.visibilityState === "visible" && void load(period), REFRESH_MS);
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearInterval(t);
      window.clearInterval(tick);
    };
  }, [period, load]);

  const cmp = PERIODS.find(([p]) => p === period)![2];
  const age = data ? Math.max(0, Math.round((nowMs - Date.parse(data.generated_at)) / 1000)) : 0;
  const t = data?.totals;
  const pv = data?.previous;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="Période" className="inline-flex rounded-xl bg-lavande p-1">
          {PERIODS.map(([p, l]) => (
            <button key={p} type="button" role="radio" aria-checked={period === p} onClick={() => setPeriod(p)}
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${period === p ? "bg-white text-violet shadow-sm" : "text-nuit/60 hover:text-violet"}`}>{l}</button>
          ))}
        </div>
        <p className="flex items-center gap-2 text-[13px] text-nuit/60" aria-live="off">
          <span className="relative flex h-2.5 w-2.5"><span className={`absolute inline-flex h-full w-full rounded-full ${err ? "bg-red-500" : "animate-ping bg-emerald-400 opacity-75"}`} /><span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${err ? "bg-red-600" : "bg-emerald-500"}`} /></span>
          {err ? "Mise à jour interrompue" : data ? `En direct · mis à jour il y a ${age} s` : "Connexion…"}
        </p>
      </div>

      {err && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>{err}</span>
          <button type="button" className="btn-ghost !px-3.5 !py-2 !text-[13px]" onClick={() => { setLoading(true); void load(period); }}><RefreshCw className="h-4 w-4" /> Réessayer</button>
        </div>
      )}

      {loading && !data ? <Skeleton /> : data && t && pv ? (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <div className="col-span-2 xl:col-span-4">
              <Stat live label="En ligne maintenant" icon={<span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" /></span>}
                value={nf(data.online.length)}
                sub={data.online.length ? (
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    {Object.entries(data.online.reduce<Record<string, number>>((m, o) => ({ ...m, [pageName(o.current)]: (m[pageName(o.current)] || 0) + 1 }), {}))
                      .sort((a, b) => b[1] - a[1]).slice(0, 6)
                      .map(([pg, n]) => <span key={pg} className="rounded-full bg-white/15 px-2.5 py-1 text-[12px] font-semibold text-white">{pg} · {n}</span>)}
                  </span>
                ) : "Personne pour l'instant"} />
            </div>
            <Stat label="Visiteurs" icon={<Users className="h-3.5 w-3.5" aria-hidden />} value={nf(t.visitors)} sub={<Delta cur={t.visitors} prev={pv.visitors} label={cmp} />} />
            <Stat label="Pages vues" icon={<Eye className="h-3.5 w-3.5" aria-hidden />} value={nf(t.views)} sub={<Delta cur={t.views} prev={pv.views} label={cmp} />} />
            <Stat label="Durée moyenne" icon={<Clock className="h-3.5 w-3.5" aria-hidden />} value={t.avg ? dur(t.avg) : "–"} sub={<Delta cur={t.avg} prev={pv.avg} label={cmp} />} />
            <Stat label="Demandes de devis" icon={<FileText className="h-3.5 w-3.5" aria-hidden />} value={nf(t.quotes)}
              sub={<span className="text-nuit/55">{t.visits ? `${(Math.round((t.quotes / t.visits) * 1000) / 10).toLocaleString("fr-FR")} % des ${nf(t.visits)} visites` : "Aucune visite"}</span>} />
          </div>

          <Card>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display font-bold">Sur le site en ce moment</h3>
              <p className="text-[13px] text-nuit/55">{data.online.length ? `${data.online.length} visiteur${data.online.length > 1 ? "s" : ""} · cliquez pour voir le parcours` : ""}</p>
            </div>
            {data.online.length === 0 ? (
              <p className="mt-3 text-[14px] text-nuit/55">Personne n&apos;est sur le site en ce moment. Les visiteurs apparaissent ici dès leur arrivée et disparaissent 45 secondes après avoir fermé la page.</p>
            ) : (
              <ul className="mt-1 divide-y divide-violet-100">{data.online.map((v) => <LiveRow key={v.id} v={v} nowMs={nowMs} />)}</ul>
            )}
          </Card>

          {t.visits === 0 ? (
            <Card>
              <h3 className="font-display font-bold">Aucune visite {period === "today" ? "aujourd'hui" : `sur les ${period === "7d" ? "7" : "30"} derniers jours`}</h3>
              <p className="mt-2 text-[14px] text-nuit/65">Les visites s&apos;affichent ici dès qu&apos;un visiteur ouvre le site. Vos propres visites, celles de l&apos;équipe connectée et celles des robots ne sont pas comptées.</p>
            </Card>
          ) : (
            <>
              <VisitorsChart data={data.chart} period={period} />
              <div className="grid gap-4 md:grid-cols-2">
                <Ranking title="Pages les plus vues" rows={data.pages} total={t.views} label={(k) => <>{pageName(k)}{pageName(k) !== k && <span className="text-nuit/45"> · {k}</span>}</>} empty="Aucune page vue." />
                <Ranking title="D'où viennent-ils ?" rows={data.sources} total={t.visits} label={(k) => (k === "Direct" ? "Lien direct ou favori" : k)} empty="Aucune provenance." />
                <Ranking title="Pays" rows={data.countries} total={t.visits} icon={() => <Globe className="h-4 w-4 shrink-0 text-violet/70" aria-hidden />} empty="Aucun pays." />
                <div className="space-y-4">
                  <Ranking title="Appareils" rows={data.devices} total={t.visits} icon={(k) => <DeviceIcon d={k} className="h-4 w-4 shrink-0 text-violet/70" />} empty="Aucun appareil." />
                  <Ranking title="Navigateurs" rows={data.browsers} total={t.visits} empty="Aucun navigateur." />
                </div>
              </div>
            </>
          )}
          <p className="text-[12px] leading-relaxed text-nuit/50">
            Comptage anonyme de tous les visiteurs ; adresse IP et visiteur qui revient seulement pour ceux qui acceptent les cookies. Votre équipe et les robots ne sont pas comptés. Données effacées après 13 mois.
            Pays : <a href="https://db-ip.com" target="_blank" rel="noopener noreferrer" className="underline">IP Geolocation by DB-IP</a>.
          </p>
        </>
      ) : null}
    </div>
  );
}
