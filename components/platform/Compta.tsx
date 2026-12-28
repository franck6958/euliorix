"use client";
// Comptabilité de l'espace équipe : argent qui entre, argent qui sort, trésorerie, bilan et export.
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDownLeft, ArrowUpRight, Download, Pencil, Plus, Repeat, Search, Trash2, X } from "lucide-react";
import { ACCOUNTS, EXPENSE_CATS, INCOME_CATS, accountOf, type LedgerKind } from "@/lib/compta";
import { fcfa } from "@/lib/platform";
import { fdate } from "@/lib/demo";
import { Badge, Card, CardHead, Empty, Kpi, SM } from "./ui";

export type LedgerRow = {
  id: string; kind: LedgerKind; amount: number; category: string; label: string; method: string; date: string;
  client_id: string | null; note: string; recurring: boolean; created_at: string;
};
type Pay = { id: string; number: string | null; amount: number; method: string; status: string; created_at: string; verified_at: string | null };
type Inv = { id: string; number: string; client_id: string; label: string; amount: number; due: string; status: string; paid_at: string | null; method: string | null; paid: number; payments: Pay[] };

/** Une ligne du journal : saisie à la main, ou paiement client vérifié (ajouté automatiquement). */
type Op = Omit<LedgerRow, "created_at"> & { auto: boolean };

type Period = "mois" | "mois-1" | "annee" | "12m" | "tout";
const PERIODS: { v: Period; label: string }[] = [
  { v: "mois", label: "Ce mois" },
  { v: "mois-1", label: "Mois dernier" },
  { v: "annee", label: "Cette année" },
  { v: "12m", label: "12 derniers mois" },
  { v: "tout", label: "Tout" },
];

// Couleurs validées (daltonisme, écart de teinte) : entrées en violet, sorties en orange.
const IN = "var(--serie-in, #7d2e8e)";
const OUT = "#f08c00";

const ym = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const monthName = (key: string, long = false) =>
  new Date(`${key}-01T12:00:00`).toLocaleDateString("fr-FR", long ? { month: "long", year: "numeric" } : { month: "short" }).replace(".", "");
const short = (n: number) => (Math.abs(n) >= 1e6 ? `${(n / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} M` : Math.abs(n) >= 1e3 ? `${Math.round(n / 1e3)} k` : String(n));
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${fcfa(Math.abs(n))}`;

function range(p: Period): [string, string] {
  const d = new Date();
  const y = d.getFullYear();
  if (p === "mois") return [`${ym(d)}-01`, `${ym(d)}-31`];
  if (p === "mois-1") {
    const k = ym(new Date(y, d.getMonth() - 1, 1));
    return [`${k}-01`, `${k}-31`];
  }
  if (p === "annee") return [`${y}-01-01`, `${y}-12-31`];
  if (p === "12m") return [`${ym(new Date(y, d.getMonth() - 11, 1))}-01`, `${ym(d)}-31`];
  return ["0000-00-00", "9999-99-99"];
}

export function ComptaView({
  invoices, ledger, clients, busy, onSave, onDelete, onRecur, onOpenInvoices,
}: {
  invoices: Inv[];
  ledger: LedgerRow[];
  clients: { id: string; name: string }[];
  busy: boolean;
  onSave: (row: Record<string, unknown>) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  onRecur: () => Promise<boolean>;
  onOpenInvoices: () => void;
}) {
  const [period, setPeriod] = useState<Period>("mois");
  const [kind, setKind] = useState<"tout" | LedgerKind>("tout");
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Partial<Op> & { kind: LedgerKind } | null>(null);
  const [del, setDel] = useState<Op | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);

  const clientName = (id: string | null) => (id ? clients.find((c) => c.id === id)?.name ?? "Client" : "");

  /* ----- Toutes les opérations : saisies + paiements clients vérifiés ----- */
  const ops: Op[] = useMemo(() => {
    const auto: Op[] = invoices.flatMap((i) => {
      const ok = i.payments.filter((p) => p.status === "verifie");
      // Anciennes factures marquées payées sans paiement détaillé.
      const list = ok; // seul l'argent vérifié entre dans les comptes
      return list.map((p) => ({
        id: `pay-${p.id}`, kind: "entree" as const, amount: Number(p.amount), category: "Paiement client",
        label: `${i.number} · ${i.label}`, method: accountOf(p.method), date: (p.verified_at || p.created_at).slice(0, 10),
        client_id: i.client_id, note: p.number ? `Reçu ${p.number}` : "", recurring: false, auto: true,
      }));
    });
    const manual: Op[] = ledger.map((l) => ({ ...l, method: accountOf(l.method), auto: false }));
    return [...auto, ...manual].sort((a, b) => b.date.localeCompare(a.date));
  }, [invoices, ledger]);

  const [from, to] = range(period);
  const inP = ops.filter((o) => o.date >= from && o.date <= to);
  const sum = (xs: Op[], k: LedgerKind) => xs.filter((o) => o.kind === k).reduce((n, o) => n + o.amount, 0);
  const pin = sum(inP, "entree");
  const pout = sum(inP, "sortie");
  const result = pin - pout;
  const cash = sum(ops, "entree") - sum(ops, "sortie");
  const fromClients = inP.filter((o) => o.auto || o.category === "Paiement client").reduce((n, o) => n + o.amount, 0);

  /* ----- Graphique : 12 derniers mois ----- */
  const months = useMemo(() => {
    const d = new Date();
    return Array.from({ length: 12 }, (_, i) => ym(new Date(d.getFullYear(), d.getMonth() - 11 + i, 1))).map((k) => {
      const xs = ops.filter((o) => o.date.startsWith(k));
      return { k, in: sum(xs, "entree"), out: sum(xs, "sortie") };
    });
  }, [ops]);
  const max = Math.max(1, ...months.flatMap((m) => [m.in, m.out]));
  const step = (() => {
    const raw = max / 3;
    const p = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= raw) ?? raw;
  })();
  const top = step * 3;

  /* ----- Dépenses par catégorie (période) ----- */
  const byCat = Object.entries(
    inP.filter((o) => o.kind === "sortie").reduce<Record<string, number>>((m, o) => ({ ...m, [o.category]: (m[o.category] || 0) + o.amount }), {}),
  ).sort((a, b) => b[1] - a[1]);

  /* ----- Trésorerie par compte (tout l'historique) ----- */
  const accounts = ACCOUNTS.map((a) => ({ a, v: ops.filter((o) => o.method === a).reduce((n, o) => n + (o.kind === "entree" ? o.amount : -o.amount), 0) }));

  /* ----- Argent à venir : factures pas encore réglées ----- */
  const due = invoices.filter((i) => i.status !== "annulee" && i.amount - i.paid > 0).sort((a, b) => a.due.localeCompare(b.due));
  const dueSum = due.reduce((n, i) => n + (i.amount - i.paid), 0);
  const today = new Date().toISOString().slice(0, 10);

  /* ----- Charges fixes ----- */
  const month = ym(new Date());
  const fixed = Object.values(
    ledger.filter((l) => l.recurring).reduce<Record<string, LedgerRow>>((m, l) => {
      const key = `${l.category}|${l.label}`;
      if (!m[key] || m[key].date < l.date) m[key] = l;
      return m;
    }, {}),
  );
  const missing = fixed.filter((f) => !ledger.some((l) => l.label === f.label && l.category === f.category && l.date.startsWith(month)));

  /* ----- Journal filtré ----- */
  const needle = q.trim().toLowerCase();
  const rows = inP.filter((o) =>
    (kind === "tout" || o.kind === kind) && (!cat || o.category === cat) &&
    (!needle || `${o.label} ${o.category} ${o.note} ${clientName(o.client_id)} ${o.method}`.toLowerCase().includes(needle)),
  );
  const cats = [...new Set(inP.map((o) => o.category))].sort();

  function exportCsv() {
    // Un texte commençant par = + - @ serait exécuté comme une formule par Excel : on le neutralise avec une apostrophe.
    const esc = (v: string | number) => `"${(typeof v === "string" && /^[\s]*[=+\-@]/.test(v) ? `'${v}` : String(v)).replace(/"/g, '""')}"`;
    const head = ["Date", "Type", "Catégorie", "Libellé", "Compte", "Client", "Entrée (FCFA)", "Sortie (FCFA)", "Note"];
    const lines = rows.map((o) => [o.date, o.kind === "entree" ? "Entrée" : "Sortie", o.category, o.label, o.method, clientName(o.client_id), o.kind === "entree" ? o.amount : "", o.kind === "sortie" ? o.amount : "", o.note].map(esc).join(";"));
    const total = ["", "", "", "TOTAL", "", "", rows.filter((o) => o.kind === "entree").reduce((n, o) => n + o.amount, 0), rows.filter((o) => o.kind === "sortie").reduce((n, o) => n + o.amount, 0), ""].map(esc).join(";");
    const blob = new Blob(["﻿" + [head.map(esc).join(";"), ...lines, total].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `euliorix-comptabilite-${PERIODS.find((p) => p.v === period)!.label.toLowerCase().replace(/\s+/g, "-")}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const periodLabel = PERIODS.find((p) => p.v === period)!.label.toLowerCase();

  return (
    <div className="space-y-5">
      {/* Barre d'outils : période + actions, sur une ligne */}
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Période" className="flex flex-wrap gap-1 rounded-xl bg-white p-1 ring-1 ring-violet-100">
          {PERIODS.map((p) => (
            <button key={p.v} role="tab" aria-selected={period === p.v} onClick={() => setPeriod(p.v)}
              className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${period === p.v ? "bg-violet text-white" : "text-nuit/60 hover:bg-lavande hover:text-violet"}`}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <button className={`btn-violet ${SM}`} onClick={() => setEdit({ kind: "entree" })}><ArrowDownLeft className="h-4 w-4" /> Entrée</button>
          <button className={`btn-spark ${SM}`} onClick={() => setEdit({ kind: "sortie" })}><ArrowUpRight className="h-4 w-4" /> Dépense</button>
        </div>
      </div>

      {/* Indicateurs */}
      <div className="grid gap-3 @lg:grid-cols-2 @5xl:grid-cols-4">
        <Kpi accent label="Trésorerie" value={fcfa(cash)} sub="Argent disponible, tous comptes" />
        <Kpi label="Entrées" value={fcfa(pin)} sub={pin ? `dont ${fcfa(fromClients)} de clients` : periodLabel} />
        <Kpi label="Dépenses" value={fcfa(pout)} sub={pin ? `${Math.round((pout / pin) * 100)} % des entrées` : periodLabel} />
        <Kpi label="Résultat" value={<span className={result < 0 ? "text-red-700" : result > 0 ? "text-emerald-700" : ""}>{signed(result)}</span>} sub={result >= 0 ? `Bénéfice · ${periodLabel}` : `Perte · ${periodLabel}`} />
      </div>

      {/* Graphique des 12 derniers mois */}
      <Card>
        <CardHead
          title="Entrées et dépenses, 12 derniers mois"
          right={
            <div className="flex items-center gap-3">
              <span className="hidden items-center gap-3 text-[13px] text-nuit/70 sm:flex">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: IN }} /> Entrées</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: OUT }} /> Dépenses</span>
              </span>
              <button onClick={() => setAsTable((v) => !v)} className="rounded-lg bg-lavande px-2.5 py-1 text-[12px] font-semibold text-violet hover:bg-violet-100">{asTable ? "Graphique" : "Tableau"}</button>
            </div>
          }
        />
        <div className="mb-3 flex items-center gap-3 text-[13px] text-nuit/70 sm:hidden">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: IN }} /> Entrées</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: OUT }} /> Dépenses</span>
        </div>
        {asTable ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead><tr className="text-left font-display text-[11px] uppercase tracking-wider text-nuit/50"><th className="py-2">Mois</th><th className="py-2 text-right">Entrées</th><th className="py-2 text-right">Dépenses</th><th className="py-2 text-right">Résultat</th></tr></thead>
              <tbody className="[&_td]:border-t [&_td]:border-violet-100/70 [&_td]:py-2">
                {[...months].reverse().map((m) => (
                  <tr key={m.k}><td className="capitalize">{monthName(m.k, true)}</td><td className="text-right">{fcfa(m.in)}</td><td className="text-right">{fcfa(m.out)}</td><td className={`text-right font-semibold ${m.in - m.out < 0 ? "text-red-700" : ""}`}>{signed(m.in - m.out)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="relative pl-12" onMouseLeave={() => setHover(null)}>
            {/* Graduations discrètes */}
            <div className="pointer-events-none absolute inset-y-0 left-0 right-0 bottom-6">
              {[3, 2, 1, 0].map((t) => (
                <div key={t} className="absolute left-0 right-0 flex items-center" style={{ bottom: `${(t / 3) * 100}%` }}>
                  <span className="w-11 pr-2 text-right text-[11px] text-nuit/45">{short(step * t)}</span>
                  <span className={`h-px flex-1 ${t ? "bg-violet-100/70" : "bg-nuit/15"}`} />
                </div>
              ))}
            </div>
            <div className="relative grid h-56 grid-cols-12 gap-1 pb-6">
              {months.map((m, i) => (
                <button key={m.k} type="button" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                  aria-label={`${monthName(m.k, true)} : entrées ${fcfa(m.in)}, dépenses ${fcfa(m.out)}`}
                  className={`relative flex h-full items-end justify-center gap-[2px] rounded-md outline-none transition-colors focus-visible:ring-2 focus-visible:ring-violet ${hover === i ? "bg-lavande/60" : ""}`}>
                  <span className="w-[38%] max-w-4 rounded-t-[4px] transition-[height] duration-500" style={{ height: `${(m.in / top) * 100}%`, background: IN, minHeight: m.in ? 2 : 0 }} />
                  <span className="w-[38%] max-w-4 rounded-t-[4px] transition-[height] duration-500" style={{ height: `${(m.out / top) * 100}%`, background: OUT, minHeight: m.out ? 2 : 0 }} />
                  <span className={`absolute -bottom-6 text-[11px] capitalize ${m.k === month ? "font-bold text-nuit" : "text-nuit/50"}`}>{monthName(m.k)}</span>
                </button>
              ))}
            </div>
            {hover !== null && (
              <div role="status" className="pointer-events-none absolute top-0 z-10 w-56 whitespace-nowrap rounded-xl bg-nuit p-3 text-[13px] text-white shadow-xl"
                style={{ left: `calc(3rem + (100% - 3rem) * ${(hover + 0.5) / 12})`, transform: `translateX(${hover > 8 ? "-100%" : hover < 3 ? "0" : "-50%"})` }}>
                <b className="block capitalize">{monthName(months[hover].k, true)}</b>
                <span className="mt-1 flex justify-between gap-2"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: IN }} />Entrées</span>{fcfa(months[hover].in)}</span>
                <span className="flex justify-between gap-2"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: OUT }} />Dépenses</span>{fcfa(months[hover].out)}</span>
                <span className="mt-1 flex justify-between gap-2 border-t border-white/15 pt-1 font-semibold"><span>Résultat</span>{signed(months[hover].in - months[hover].out)}</span>
              </div>
            )}
          </div>
        )}
      </Card>

      <div className="grid gap-5 [&>*]:min-w-0 @5xl:grid-cols-2">
        {/* Où partent les dépenses */}
        <Card>
          <CardHead title="Où part l'argent" right={<span className="text-[13px] text-nuit/50">{periodLabel}</span>} />
          {byCat.length ? (
            <ul className="space-y-3">
              {byCat.slice(0, 7).map(([c, v]) => (
                <li key={c}>
                  <div className="flex justify-between gap-3 text-[13px]"><span className="truncate text-nuit/75">{c}</span><b className="whitespace-nowrap text-nuit">{fcfa(v)} <span className="font-medium text-nuit/45">· {Math.round((v / pout) * 100)} %</span></b></div>
                  <div className="mt-1 h-2 rounded-full bg-lavande"><div className="h-full rounded-full" style={{ width: `${(v / byCat[0][1]) * 100}%`, background: OUT }} /></div>
                </li>
              ))}
            </ul>
          ) : <Empty>Aucune dépense sur cette période.</Empty>}
        </Card>

        {/* Où se trouve l'argent */}
        <Card>
          <CardHead title="Où se trouve l'argent" right={<span className="text-[13px] text-nuit/50">aujourd&apos;hui</span>} />
          <div className="grid grid-cols-2 gap-2.5">
            {accounts.map(({ a, v }) => (
              <div key={a} className="rounded-xl bg-lavande/60 p-3">
                <p className="text-[12px] font-semibold text-nuit/55">{a}</p>
                <p className={`mt-0.5 font-display text-lg font-extrabold ${v < 0 ? "text-red-700" : "text-nuit"}`}>{fcfa(v)}</p>
              </div>
            ))}
          </div>
          {accounts.some((x) => x.v < 0) && <p className="mt-3 text-[12px] text-red-700">Un compte est négatif : une entrée (solde de départ, apport…) n&apos;a sans doute pas encore été saisie.</p>}
        </Card>

        {/* Argent à venir */}
        <Card>
          <CardHead title="Argent à venir" right={<b className="font-display text-[15px] text-violet">{fcfa(dueSum)}</b>} />
          {due.length ? (
            <ul className="space-y-2">
              {due.slice(0, 5).map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 rounded-xl bg-lavande/40 px-3 py-2 text-[13px]">
                  <span className="min-w-0"><b className="block truncate text-nuit">{clientName(i.client_id)} · {i.number}</b><span className="text-nuit/55">avant le {fdate(i.due)}</span></span>
                  <span className="flex shrink-0 items-center gap-2"><b>{fcfa(i.amount - i.paid)}</b>{i.due < today && <Badge tone="err">En retard</Badge>}</span>
                </li>
              ))}
              {due.length > 5 && <li><button onClick={onOpenInvoices} className="text-[13px] font-semibold text-violet hover:underline">Voir les {due.length} factures</button></li>}
            </ul>
          ) : <Empty>Toutes les factures sont réglées.</Empty>}
        </Card>

        {/* Charges fixes */}
        <Card>
          <CardHead title="Charges fixes du mois" right={missing.length > 0 && <button disabled={busy} onClick={onRecur} className={`btn-violet ${SM}`}><Repeat className="h-4 w-4" /> {missing.length > 1 ? `Saisir les ${missing.length}` : "Saisir la charge"}</button>} />
          {fixed.length ? (
            <ul className="space-y-2">
              {fixed.map((f) => {
                const done = !missing.includes(f);
                return (
                  <li key={f.id} className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="min-w-0 truncate"><b className="text-nuit">{f.label}</b> <span className="text-nuit/50">· {f.category}</span></span>
                    <span className="flex shrink-0 items-center gap-2"><b>{fcfa(f.amount)}</b>{done ? <Badge tone="ok">Saisie</Badge> : <Badge tone="warn">À saisir</Badge>}</span>
                  </li>
                );
              })}
            </ul>
          ) : <Empty>Loyer, internet, abonnements… Cochez « tous les mois » en saisissant une dépense pour la retrouver ici chaque mois.</Empty>}
        </Card>
      </div>

      {/* Journal */}
      <Card className="!p-0">
        <div className="flex flex-wrap items-center gap-2 p-4">
          <h3 className="mr-auto font-display text-base font-bold">Journal des opérations</h3>
          <div className="flex gap-1 rounded-lg bg-lavande p-0.5">
            {([["tout", "Tout"], ["entree", "Entrées"], ["sortie", "Dépenses"]] as const).map(([v, l]) => (
              <button key={v} onClick={() => setKind(v)} className={`rounded-md px-2.5 py-1 text-[12px] font-semibold ${kind === v ? "bg-white text-violet shadow-sm" : "text-nuit/60"}`}>{l}</button>
            ))}
          </div>
          <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Catégorie" className="field !w-auto !py-1.5 !text-[13px]">
            <option value="">Toutes les catégories</option>
            {cats.map((c) => <option key={c}>{c}</option>)}
          </select>
          <label className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-nuit/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher" aria-label="Rechercher une opération" className="field !w-44 !py-1.5 !pl-8 !text-[13px]" />
          </label>
          <button onClick={exportCsv} disabled={!rows.length} className={`btn-ghost ${SM}`}><Download className="h-4 w-4" /> Excel</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr>{["Date", "Opération", "Compte", "Entrée", "Dépense", ""].map((h, i) => <th key={i} className={`border-y border-violet-100 px-4 py-2.5 font-display text-[11px] font-bold uppercase tracking-wider text-nuit/50 ${i >= 3 && i <= 4 ? "text-right" : ""}`}>{h}</th>)}</tr>
            </thead>
            <tbody className="[&_td]:border-b [&_td]:border-violet-100/70 [&_td]:px-4 [&_td]:py-2.5 [&_tr:hover_td]:bg-lavande/40">
              {rows.slice(0, 300).map((o) => (
                <tr key={o.id}>
                  <td className="whitespace-nowrap text-nuit/70">{fdate(o.date)}</td>
                  <td>
                    <span className="flex items-center gap-2">
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${o.kind === "entree" ? "bg-violet-100/70 text-violet" : "bg-spark/15 text-[#8a5300]"}`}>
                        {o.kind === "entree" ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                      </span>
                      <span className="min-w-0">
                        <b className="block text-nuit">{o.label}</b>
                        <span className="block text-[12px] text-nuit/55">{o.category}{o.client_id ? ` · ${clientName(o.client_id)}` : ""}{o.recurring ? " · tous les mois" : ""}{o.note ? ` · ${o.note}` : ""}</span>
                      </span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-nuit/70">{o.method}</td>
                  <td className="whitespace-nowrap text-right font-semibold text-violet">{o.kind === "entree" ? fcfa(o.amount) : ""}</td>
                  <td className="whitespace-nowrap text-right font-semibold text-[#8a5300]">{o.kind === "sortie" ? fcfa(o.amount) : ""}</td>
                  <td className="whitespace-nowrap text-right">
                    {o.auto ? <Badge tone="info">Auto</Badge> : (
                      <span className="flex justify-end gap-1">
                        <button onClick={() => setEdit(o)} aria-label="Modifier" title="Modifier" className="flex h-8 w-8 items-center justify-center rounded-lg text-nuit/55 hover:bg-lavande hover:text-violet"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => setDel(o)} aria-label="Supprimer" title="Supprimer" className="flex h-8 w-8 items-center justify-center rounded-lg text-nuit/55 hover:bg-red-50 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr className="bg-lavande/50 font-display text-[13px] font-bold">
                  <td className="px-4 py-3" colSpan={3}>Total · {rows.length} opération{rows.length > 1 ? "s" : ""}</td>
                  <td className="px-4 py-3 text-right text-violet">{fcfa(sum(rows, "entree"))}</td>
                  <td className="px-4 py-3 text-right text-[#8a5300]">{fcfa(sum(rows, "sortie"))}</td>
                  <td className="px-4 py-3 text-right">{signed(sum(rows, "entree") - sum(rows, "sortie"))}</td>
                </tr>
              </tfoot>
            )}
          </table>
          {!rows.length && <Empty>Aucune opération {needle || cat || kind !== "tout" ? "ne correspond à ces filtres" : "sur cette période"}. Les paiements clients vérifiés s&apos;ajoutent tout seuls ; le reste se saisit avec « Entrée » ou « Dépense ».</Empty>}
        </div>
      </Card>

      {edit && <OpForm op={edit} clients={clients} busy={busy} onClose={() => setEdit(null)} onSave={(r) => onSave(r).then((ok) => ok && setEdit(null))} />}
      {del && (
        <Modal title="Supprimer cette opération ?" onClose={() => setDel(null)}>
          <p className="text-[15px] text-nuit/70"><b className="text-nuit">{del.label}</b> · {fcfa(del.amount)} · {fdate(del.date)}</p>
          <p className="mt-2 text-[13px] text-nuit/55">Elle disparaîtra des comptes. Cette action est définitive.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button className={`btn-ghost ${SM}`} onClick={() => setDel(null)}>Annuler</button>
            <button disabled={busy} className={`${SM} inline-flex items-center gap-1.5 rounded-lg bg-red-600 font-semibold text-white hover:bg-red-700`} onClick={() => onDelete(del.id).then((ok) => ok && setDel(null))}><Trash2 className="h-4 w-4" /> Supprimer</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  // Affichée hors du tableau de bord, pour passer devant tout le reste de la page.
  return createPortal(
    <div className="es-fade verre-voile fixed inset-0 z-[60] grid place-items-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="verre verre-fenetre max-h-[90vh] w-full max-w-lg overflow-auto rounded-3xl">
        <div className="flex items-center justify-between gap-4 px-6 pt-5">
          <h3 className="font-display text-lg font-bold">{title}</h3>
          <button onClick={onClose} aria-label="Fermer" className="flex h-9 w-9 items-center justify-center rounded-xl bg-lavande transition-colors hover:bg-violet-100"><X className="h-4 w-4" /></button>
        </div>
        <div className="px-6 pb-6 pt-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** Formulaire d'une opération : simple, avec les catégories en tuiles. */
function OpForm({ op, clients, busy, onClose, onSave }: {
  op: Partial<Op> & { kind: LedgerKind };
  clients: { id: string; name: string }[];
  busy: boolean;
  onClose: () => void;
  onSave: (r: Record<string, unknown>) => void;
}) {
  const [kind, setKind] = useState<LedgerKind>(op.kind);
  const [category, setCategory] = useState(op.category ?? "");
  const list = kind === "entree" ? INCOME_CATS : EXPENSE_CATS;
  const isIn = kind === "entree";
  return (
    <Modal title={op.id ? "Modifier l'opération" : isIn ? "Nouvelle entrée d'argent" : "Nouvelle dépense"} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          onSave({ id: op.id, kind, category, label: d.label, amount: d.amount, method: d.method, date: d.date, client: d.client || null, note: d.note, recurring: d.recurring === "on" });
        }}
        className="space-y-4"
      >
        {!op.id && (
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-lavande p-1">
            {(["entree", "sortie"] as const).map((k) => (
              <button key={k} type="button" onClick={() => { setKind(k); setCategory(""); }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold ${kind === k ? (k === "entree" ? "bg-violet text-white" : "bg-spark text-nuit") : "text-nuit/60"}`}>
                {k === "entree" ? <><ArrowDownLeft className="h-4 w-4" /> Argent reçu</> : <><ArrowUpRight className="h-4 w-4" /> Argent dépensé</>}
              </button>
            ))}
          </div>
        )}
        <label className="block text-sm font-semibold">Montant (FCFA)
          <input name="amount" type="number" inputMode="numeric" min={1} step={1} required defaultValue={op.amount} autoFocus placeholder="Par exemple : 25000" className="field mt-1.5 !text-lg !font-bold" />
        </label>
        <fieldset>
          <legend className="text-sm font-semibold">Catégorie</legend>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {list.map((c) => (
              <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}
                className={`rounded-full px-3 py-1.5 text-[13px] font-medium ring-1 transition-colors ${category === c ? (isIn ? "bg-violet text-white ring-violet" : "bg-spark text-nuit ring-spark") : "bg-white text-nuit/70 ring-violet-100 hover:bg-lavande"}`}>
                {c}
              </button>
            ))}
          </div>
          {!category && <p className="mt-1.5 text-[12px] text-nuit/50">Touchez une catégorie.</p>}
        </fieldset>
        <label className="block text-sm font-semibold">Description
          <input name="label" required maxLength={200} defaultValue={op.label} placeholder={isIn ? "Par exemple : Site vitrine pour M. Ndzi" : "Par exemple : Abonnement internet de décembre"} className="field mt-1.5" />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">{isIn ? "Reçu sur" : "Payé avec"}
            <select name="method" defaultValue={op.method ?? "Espèces"} className="field mt-1.5">
              {ACCOUNTS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold">Date
            <input name="date" type="date" required defaultValue={op.date ?? new Date().toISOString().slice(0, 10)} className="field mt-1.5" />
          </label>
        </div>
        <label className="block text-sm font-semibold">Client concerné <span className="font-normal text-nuit/50">(facultatif)</span>
          <select name="client" defaultValue={op.client_id ?? ""} className="field mt-1.5">
            <option value="">Aucun</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">Note <span className="font-normal text-nuit/50">(facultatif)</span>
          <input name="note" maxLength={500} defaultValue={op.note} placeholder="Référence, numéro de reçu…" className="field mt-1.5" />
        </label>
        {!isIn && (
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-lavande/60 p-3 text-sm">
            <input type="checkbox" name="recurring" defaultChecked={op.recurring} className="h-4 w-4 accent-violet" />
            <span><b>Tous les mois</b> <span className="text-nuit/55">(loyer, internet, abonnement…)</span></span>
          </label>
        )}
        <button disabled={busy || !category} className={`${isIn ? "btn-violet" : "btn-spark"} w-full disabled:opacity-60`}>
          <Plus className="h-4 w-4" /> {op.id ? "Enregistrer" : isIn ? "Ajouter l'entrée" : "Ajouter la dépense"}
        </button>
      </form>
    </Modal>
  );
}
