"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Check, CreditCard, Eye, FileText, Folder, Home, Inbox, LayoutGrid, LogOut, MessageCircle, Plus, Printer,
  Receipt, Repeat, RotateCcw, Tag, User as UserIcon, Users, X,
} from "lucide-react";
import { whatsappUrl } from "@/lib/data";
import { CATS, STAGES, fcfa, unitLabel, type Cart } from "@/lib/platform";
import {
  addDays, fdate, initials, linesFromCart, nextId, pct, quoteTotals, seed, today,
  type DemoState, type Invoice, type Project, type Quote,
} from "@/lib/demo";
import { Configurator } from "./Configurator";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { Badge, Card, CardHead, Empty, Kpi, Progress, SM, Stages, Table, Timeline, Todo } from "./ui";
import { Widgets, type WidgetsData } from "./Verre";

const KEY = "euliorix-demo-espace";
/** Encaissements inventés des mois passés, comptés dans « Facturé » et « Encaissé » comme dans le graphique. */
const PAST = [240000, 310000, 420000, 385000];
const PAST_SUM = PAST.reduce((a, b) => a + b, 0);

type View = string;
type Modal =
  | { k: "sign"; id: string }
  | { k: "quote"; id: string }
  | { k: "pay"; id: string; step?: "wait" | "done" }
  | { k: "receipt"; id: string }
  | { k: "modifs"; pid: string; did: string }
  | { k: "deliver"; pid: string }
  | { k: "ticket" }
  | null;

/* ---------- Composant principal ---------- */
export function ClientSpace() {
  const [S, setS] = useState<DemoState>(seed);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<View>("dash");
  const [modal, setModal] = useState<Modal>(null);
  const [toastMsg, setToast] = useState<string | null>(null);
  const [ticketSel, setTicketSel] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ msg: string; ok: string; onYes: () => void } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<number>(0);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved?.v === 1) setS(saved);
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(S));
  }, [S, ready]);

  const T = today();
  const me = S.users.find((u) => u.id === S.session);
  const isTeam = me?.role === "equipe";
  const user = (id: string) => S.users.find((u) => u.id === id)!;
  const item = (id: string) => S.catalog.find((x) => x.id === id);

  function update(fn: (s: DemoState) => void) {
    setS((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
  }
  function toast(m: string) {
    setToast(m);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }
  function go(v: View) {
    setView(v);
    setModal(null);
    const el = top.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ----- Actions ----- */
  function login(role: "client" | "equipe") {
    update((s) => { s.session = role === "equipe" ? "e1" : "c1"; });
    go("dash");
  }
  function reset() {
    setAsk({
      msg: "Remettre la démo à zéro ?",
      ok: "Remettre à zéro",
      onYes: () => {
        setS(seed());
        setView("dash");
        setModal(null);
        toast("Démo remise à zéro");
      },
    });
  }
  function createQuote(cart: Cart) {
    if (!me) return;
    let id = "";
    update((s) => {
      const q: Quote = { id: nextId(s, "DEV"), client: me.id, date: T, status: "a_signer", lines: linesFromCart(cart, s.catalog) };
      s.quotes.push(q);
      id = q.id;
    });
    setView("devis");
    setTimeout(() => {
      setModal({ k: "sign", id });
      toast(`Devis ${id} créé dans votre espace`);
    }, 50);
  }
  function signQuote(id: string, signer: string) {
    let invId = "";
    update((s) => {
      const q = s.quotes.find((x) => x.id === id)!;
      const u = s.users.find((x) => x.id === q.client)!;
      const t = quoteTotals(q);
      q.status = "signe";
      q.signedAt = T;
      q.signer = signer;
      const cat = (lid: string) => s.catalog.find((x) => x.id === lid);
      const main = q.lines.find((l) => cat(l.id)?.base) || q.lines.find((l) => l.unit !== "mois");
      const amount = t.deposit + t.month;
      if (amount > 0) {
        const inv: Invoice = {
          id: nextId(s, "FAC"), client: q.client, quote: q.id,
          label: (t.once ? `Acompte 50 % · ${main ? main.name : "Commande"}` : "Abonnement") + (t.month && t.once ? " + 1er mois" : ""),
          amount, date: T, due: addDays(T, 7), status: "a_payer",
        };
        s.invoices.push(inv);
        invId = inv.id;
      }
      if (main && t.once) {
        const days = Math.max(...q.lines.map((l) => cat(l.id)?.days || 14));
        s.seq.P = (s.seq.P || 0) + 1;
        const p: Project = { id: `p${s.seq.P + 10}`, client: q.client, name: `${main.name} · ${u.company || u.name}`, offer: main.id, stage: 0, start: T, eta: addDays(T, days), modsLeft: 2, deliverables: [], events: [{ d: T, t: `Devis ${q.id} signé en ligne` }] };
        s.projects.push(p);
        q.project = p.id;
      }
      q.lines.filter((l) => l.unit === "mois").forEach((l) => {
        if (!s.subs.some((x) => x.client === q.client && x.item === l.id && x.status === "actif"))
          s.subs.push({ id: `ABO-${String(s.subs.length + 1).padStart(3, "0")}`, client: q.client, item: l.id, since: T, status: "actif" });
      });
    });
    toast("Devis signé, merci !");
    setModal(null);
    setTimeout(() => { if (invId) setModal({ k: "pay", id: invId }); }, 400);
  }
  function payInvoice(id: string, method: string) {
    update((s) => {
      const i = s.invoices.find((x) => x.id === id)!;
      i.status = "payee";
      i.paidAt = T;
      i.method = method;
      const projId = s.quotes.find((q) => q.id === i.quote)?.project;
      const p = s.projects.find((x) => x.id === projId);
      if (p) p.events.push({ d: T, t: i.label.startsWith("Acompte") ? "Acompte reçu, le projet démarre" : `Paiement reçu (${i.id})` });
    });
  }
  function moveStage(pid: string, d: number) {
    let name = "";
    update((s) => {
      const p = s.projects.find((x) => x.id === pid)!;
      p.stage = Math.min(STAGES.length - 1, Math.max(0, p.stage + d));
      name = STAGES[p.stage];
      p.events.push({ d: T, t: `Étape « ${name} » commencée` });
    });
    toast("Étape mise à jour, le client est prévenu");
  }

  /* ----- Écran de connexion ----- */
  if (!me) {
    return (
      <div ref={top} className="verre verre-panneau verre-centre overflow-hidden md:grid md:grid-cols-2">
        <div className="relative min-w-0 bg-violet p-8 text-white sm:p-12">
          <p className="tag !text-spark">Démonstration</p>
          <h2 className="mt-3 text-2xl font-bold !text-white sm:text-3xl">Essayez l&apos;espace client</h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/80">
            Les personnes et les projets que vous allez voir sont inventés. Vous pouvez tout manipuler : signer un devis, payer une facture,
            valider une maquette. Rien n&apos;est envoyé, tout reste dans votre navigateur.
          </p>
          <ul className="mt-6 space-y-2 text-[14px] text-white/85">
            {["Avancement du projet, étape par étape", "Maquettes à valider ou à corriger", "Devis signés en ligne, factures et reçus", "Échanges avec l'équipe"].map((x) => (
              <li key={x} className="flex gap-2.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-spark" strokeWidth={3} />{x}</li>
            ))}
          </ul>
        </div>
        <div className="flex min-w-0 flex-col justify-center bg-white p-8 sm:p-12">
          <h3 className="font-display text-lg font-bold">Choisissez un compte de démonstration</h3>
          <div className="mt-5 grid gap-3">
            <button type="button" onClick={() => login("client")} className="group flex items-center gap-4 rounded-2xl p-4 text-left ring-2 ring-violet-100 transition-all hover:-translate-y-0.5 hover:ring-violet">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-spark font-display font-extrabold text-nuit">AM</span>
              <span className="flex-1"><b className="block font-display text-violet">Je suis client</b><span className="text-[13px] text-nuit/60">Aïcha, gérante d&apos;une boulangerie à Douala</span></span>
              <ArrowRight className="h-5 w-5 text-violet transition-transform group-hover:translate-x-1" />
            </button>
            <button type="button" onClick={() => login("equipe")} className="group flex items-center gap-4 rounded-2xl p-4 text-left ring-2 ring-violet-100 transition-all hover:-translate-y-0.5 hover:ring-violet">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet font-display font-extrabold text-white">EX</span>
              <span className="flex-1"><b className="block font-display text-violet">Côté équipe Euliorix</b><span className="text-[13px] text-nuit/60">Ce que nous voyons de notre côté</span></span>
              <ArrowRight className="h-5 w-5 text-violet transition-transform group-hover:translate-x-1" />
            </button>
          </div>
          <p className="mt-6 text-[13px] text-nuit/55">
            Vous avez déjà un projet avec nous ? Votre accès personnel vous est envoyé au démarrage du projet.
          </p>
        </div>
      </div>
    );
  }

  /* ----- Navigation ----- */
  const cnt = isTeam
    ? { leads: S.leads.filter((l) => l.status === "nouveau").length }
    : {
        devis: S.quotes.filter((q) => q.client === me.id && q.status === "a_signer").length,
        factures: S.invoices.filter((i) => i.client === me.id && i.status !== "payee").length,
        projets: S.projects.filter((p) => p.client === me.id).reduce((n, p) => n + p.deliverables.filter((d) => d.status === "a_valider").length, 0),
      };
  const navItems: { v: string; icon: React.ReactNode; label: string; n?: number }[] = isTeam
    ? [
        { v: "dash", icon: <LayoutGrid className="h-[18px] w-[18px]" />, label: "Tableau de bord" },
        { v: "demandes", icon: <Inbox className="h-[18px] w-[18px]" />, label: "Demandes", n: cnt.leads },
        { v: "projets", icon: <Folder className="h-[18px] w-[18px]" />, label: "Projets" },
        { v: "clients", icon: <Users className="h-[18px] w-[18px]" />, label: "Clients" },
        { v: "devis", icon: <FileText className="h-[18px] w-[18px]" />, label: "Devis" },
        { v: "factures", icon: <Receipt className="h-[18px] w-[18px]" />, label: "Factures" },
        { v: "catalogue", icon: <Tag className="h-[18px] w-[18px]" />, label: "Tarifs" },
      ]
    : [
        { v: "dash", icon: <Home className="h-[18px] w-[18px]" />, label: "Accueil" },
        { v: "projets", icon: <Folder className="h-[18px] w-[18px]" />, label: "Mes projets", n: cnt.projets },
        { v: "devis", icon: <FileText className="h-[18px] w-[18px]" />, label: "Devis", n: cnt.devis },
        { v: "factures", icon: <Receipt className="h-[18px] w-[18px]" />, label: "Factures", n: cnt.factures },
        { v: "abos", icon: <Repeat className="h-[18px] w-[18px]" />, label: "Abonnements" },
        { v: "support", icon: <MessageCircle className="h-[18px] w-[18px]" />, label: "Assistance" },
        { v: "commander", icon: <Plus className="h-[18px] w-[18px]" />, label: "Commander" },
        { v: "compte", icon: <UserIcon className="h-[18px] w-[18px]" />, label: "Mon compte" },
      ];
  const section = view.split(":")[0];

  /** Colonne de droite, comme dans l'espace réel. Les mois passés sont inventés, comme toute la démonstration. */
  function widgets(): WidgetsData {
    const mine = S.invoices.filter((i) => isTeam || i.client === me!.id);
    const past = (list: number[]) => list.map((n, k) => ({ d: new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth() - 6 + k, 15)).toISOString(), n }));
    const i = mine.filter((x) => x.status !== "payee").sort((a, b) => a.due.localeCompare(b.due))[0];
    const p = S.projects.find((x) => x.client === me!.id && x.stage < STAGES.length - 1) || S.projects.find((x) => x.client === me!.id);
    return {
      fmt: fcfa,
      money: { title: isTeam ? "Argent reçu par mois" : "Vos paiements", items: [...mine.filter((x) => x.status === "payee").map((x) => ({ d: x.paidAt || x.date, n: x.amount })), ...(isTeam ? past(PAST) : [])] },
      next: {
        title: isTeam ? "Prochain paiement attendu" : "Prochaine échéance",
        value: i ? fcfa(i.amount) : "Aucun",
        sub: i ? `${isTeam ? `${user(i.client).company} · ` : ""}${i.due < T ? "en retard depuis" : "avant"} le ${fdate(i.due)}` : "Tout est payé",
        action: i ? (isTeam ? { label: "Voir les factures", run: () => go("factures") } : { label: "Payer cette facture", run: () => setModal({ k: "pay", id: i.id }) }) : undefined,
      },
      leads: isTeam ? [...S.leads.map((l) => ({ d: l.date, n: 1 })), ...past([2, 4, 3, 5, 3, 4])] : undefined,
      project: p ? { name: p.name, pct: pct(p) } : null,
    };
  }

  /* ----- Vues côté client ----- */
  function clientDash() {
    const projs = S.projects.filter((p) => p.client === me!.id);
    const qs = S.quotes.filter((q) => q.client === me!.id && q.status === "a_signer");
    const inv = S.invoices.filter((i) => i.client === me!.id && i.status !== "payee");
    const dels = projs.flatMap((p) => p.deliverables.filter((d) => d.status === "a_valider").map((d) => ({ p, d })));
    const monthly = S.subs.filter((s) => s.client === me!.id && s.status === "actif").reduce((n, s) => n + (item(s.item)?.price || 0), 0);
    const p = projs.find((x) => x.stage < STAGES.length - 1) || projs[0];
    const events = projs.flatMap((x) => x.events.map((e) => ({ ...e, p: x }))).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 5);
    const todos = [
      ...dels.map(({ p, d }) => <Todo key={d.id} tone="v" icon={<Eye className="h-5 w-5" />} title={`À valider : ${d.name}`} sub={`Déposé le ${fdate(d.date)}`} action={<button className={`btn-violet ${SM}`} onClick={() => go(`projet:${p.id}`)}>Voir</button>} />),
      ...qs.map((q) => <Todo key={q.id} tone="o" icon={<FileText className="h-5 w-5" />} title={`Devis ${q.id} à signer`} sub={q.lines.map((l) => l.name).join(", ")} action={<button className={`btn-violet ${SM}`} onClick={() => setModal({ k: "sign", id: q.id })}>Signer</button>} />),
      ...inv.map((i) => <Todo key={i.id} tone="o" icon={<CreditCard className="h-5 w-5" />} title={i.label} sub={`À régler avant le ${fdate(i.due)}`} action={<button className={`btn-spark ${SM}`} onClick={() => setModal({ k: "pay", id: i.id })}>Payer</button>} />),
    ];
    return (
      <>
        <div className="grid gap-3 @lg:grid-cols-2 @5xl:grid-cols-4">
          <Kpi accent label="Projet en cours" value={p ? `${pct(p)} %` : "Aucun"} sub={p ? STAGES[p.stage] : undefined} />
          <Kpi label="À payer" value={fcfa(inv.reduce((n, i) => n + i.amount, 0))} sub={`${inv.length} facture${inv.length > 1 ? "s" : ""}`} />
          <Kpi label="Devis à signer" value={qs.length} sub="Signature en ligne" />
          <Kpi label="Abonnements" value={fcfa(monthly)} sub="par mois" />
        </div>
        <div className="mt-5 grid gap-5 [&>*]:min-w-0 @5xl:grid-cols-[1.25fr_1fr]">
          <Card>
            <CardHead title="À faire de votre côté" right={<Badge tone={todos.length ? "warn" : "ok"}>{todos.length ? `${todos.length} action${todos.length > 1 ? "s" : ""}` : "À jour"}</Badge>} />
            <div className="space-y-2.5">{todos.length ? todos : <Empty>Rien à faire pour l&apos;instant. Nous vous prévenons dès que quelque chose attend votre avis.</Empty>}</div>
          </Card>
          <Card>
            {p ? (
              <>
                <CardHead title={p.name} right={<button className="text-sm font-semibold text-violet hover:underline" onClick={() => go(`projet:${p.id}`)}>Détails</button>} />
                <div className="mb-1.5 flex justify-between text-sm"><span className="text-nuit/55">Avancement</span><b>{pct(p)} %</b></div>
                <Progress value={pct(p)} />
                <Stages stage={p.stage} />
                <div className="mt-5 flex justify-between text-sm"><span className="text-nuit/55">Livraison prévue</span><b>{fdate(p.eta)}</b></div>
              </>
            ) : (
              <Empty>Aucun projet pour l&apos;instant.</Empty>
            )}
          </Card>
        </div>
        <Card className="mt-5">
          <CardHead title="Ce qui s'est passé récemment" />
          <Timeline events={events.map((e) => ({ d: e.d, t: e.t, sub: e.p.name }))} />
        </Card>
      </>
    );
  }

  function projectsList(team = false) {
    const projs = team ? S.projects : S.projects.filter((p) => p.client === me!.id);
    if (team) {
      return (
        <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
          {STAGES.map((st, i) => {
            const ps = projs.filter((p) => p.stage === i);
            return (
              <div key={st} className="min-h-48 w-56 shrink-0 rounded-2xl bg-lavande p-2.5">
                <h4 className="flex justify-between px-1.5 pb-2.5 pt-1 font-display text-[11px] font-bold uppercase tracking-wider text-nuit/55">{st}<span>{ps.length}</span></h4>
                {ps.map((p) => (
                  <div key={p.id} className="es-pop mb-2 rounded-xl bg-white p-3 text-[13px] ring-1 ring-violet-100">
                    <button className="text-left" onClick={() => go(`projet:${p.id}`)}>
                      <b className="block text-sm text-violet hover:underline">{p.name.split(" · ")[0]}</b>
                      <span className="text-nuit/60">{user(p.client).company}</span>
                    </button>
                    <p className="mt-1.5 text-[12px] text-nuit/50">Livraison {fdate(p.eta)}{p.deliverables.some((d) => d.status === "a_valider") ? " · en attente du client" : ""}</p>
                    <div className="mt-2.5 flex gap-1.5">
                      <button aria-label="Étape précédente" disabled={i === 0} onClick={() => moveStage(p.id, -1)} className="rounded-lg px-2 py-1 ring-1 ring-violet-100 hover:bg-lavande disabled:opacity-30">←</button>
                      <button disabled={i === STAGES.length - 1} onClick={() => moveStage(p.id, 1)} className="flex-1 rounded-lg px-2 py-1 text-xs font-semibold ring-1 ring-violet-100 hover:bg-lavande disabled:opacity-30">Étape suivante →</button>
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      );
    }
    return projs.length ? (
      <div className="grid gap-4 @2xl:grid-cols-2">
        {projs.map((p) => (
          <button key={p.id} onClick={() => go(`projet:${p.id}`)} className="es-pop rounded-2xl bg-white p-5 text-left ring-1 ring-violet-100 transition-all hover:-translate-y-0.5 hover:ring-violet">
            <div className="mb-3 flex items-start justify-between gap-3">
              <h3 className="font-display font-bold">{p.name}</h3>
              {p.stage >= STAGES.length - 1 ? <Badge tone="ok">Livré, en suivi</Badge> : <Badge tone="info">{STAGES[p.stage]}</Badge>}
            </div>
            <Progress value={pct(p)} />
            <div className="mt-3 flex justify-between text-[13px] text-nuit/55"><span>Démarré le {fdate(p.start)}</span><span>Livraison {fdate(p.eta)}</span></div>
            {p.deliverables.some((d) => d.status === "a_valider") && <div className="mt-3"><Badge tone="warn">Une maquette attend votre avis</Badge></div>}
          </button>
        ))}
      </div>
    ) : (
      <Card><Empty>Pas encore de projet. Il démarre dès qu&apos;un devis est signé.</Empty></Card>
    );
  }

  function projectDetail(id: string) {
    const p = S.projects.find((x) => x.id === id);
    if (!p) return projectsList(isTeam);
    return (
      <div className="grid gap-5 [&>*]:min-w-0 @5xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Card>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold">{p.name}</h3>
                <p className="text-[13px] text-nuit/55">Démarré le {fdate(p.start)} · livraison prévue le {fdate(p.eta)}</p>
              </div>
              <b className="font-display text-2xl text-violet">{pct(p)} %</b>
            </div>
            <Progress value={pct(p)} />
            <Stages stage={p.stage} />
            {isTeam && (
              <div className="mt-5 flex flex-wrap gap-2">
                <button className={`btn-ghost ${SM}`} disabled={p.stage === 0} onClick={() => moveStage(p.id, -1)}>← Étape précédente</button>
                <button className={`btn-violet ${SM}`} disabled={p.stage >= STAGES.length - 1} onClick={() => moveStage(p.id, 1)}>
                  Passer à « {STAGES[Math.min(p.stage + 1, STAGES.length - 1)]} »
                </button>
              </div>
            )}
          </Card>
          <Card>
            <CardHead
              title="Maquettes et versions de test"
              right={isTeam
                ? <button className={`btn-ghost ${SM}`} onClick={() => setModal({ k: "deliver", pid: p.id })}><Plus className="h-4 w-4" /> Déposer</button>
                : <span className="text-[13px] text-nuit/55">{p.modsLeft} série{p.modsLeft > 1 ? "s" : ""} de modifications restante{p.modsLeft > 1 ? "s" : ""}</span>}
            />
            {p.deliverables.length ? (
              <div className="space-y-2.5">
                {p.deliverables.slice().reverse().map((d) => (
                  <div key={d.id} className="es-pop flex flex-wrap items-center gap-3.5 rounded-xl p-3 ring-1 ring-violet-100">
                    <span className="h-10 w-14 shrink-0 rounded-lg bg-gradient-to-br from-violet-100 to-spark/30" />
                    <div className="min-w-[12rem] flex-1">
                      <b className="block text-sm">{d.name}</b>
                      <span className="text-[13px] text-nuit/55">Déposé le {fdate(d.date)}{d.note ? ` · « ${d.note} »` : ""}</span>
                    </div>
                    {d.status === "valide" ? <Badge tone="ok">Validé</Badge>
                      : d.status === "modifs" ? <Badge tone="warn">Modifications demandées</Badge>
                      : isTeam ? <Badge tone="info">En attente du client</Badge>
                      : (
                        <div className="flex gap-2">
                          <button className={`btn-ghost ${SM}`} disabled={p.modsLeft <= 0} onClick={() => setModal({ k: "modifs", pid: p.id, did: d.id })}>Demander des changements</button>
                          <button className={`btn-violet ${SM}`} onClick={() => {
                            update((s) => {
                              const pp = s.projects.find((x) => x.id === p.id)!;
                              const dd = pp.deliverables.find((x) => x.id === d.id)!;
                              dd.status = "valide";
                              pp.events.push({ d: T, t: `${dd.name} : validé par le client` });
                            });
                            toast("Merci ! L'équipe est prévenue.");
                          }}><Check className="h-4 w-4" /> Valider</button>
                        </div>
                      )}
                  </div>
                ))}
              </div>
            ) : (
              <Empty>Les maquettes et les versions de test apparaîtront ici.</Empty>
            )}
          </Card>
        </div>
        <div className="space-y-5">
          <Card><CardHead title="Historique" /><Timeline events={p.events.slice().reverse()} /></Card>
          {!isTeam && (
            <Card>
              <h3 className="font-display font-bold">Une question sur ce projet ?</h3>
              <p className="mt-1 text-[13px] text-nuit/60">Écrivez-nous ici ou sur WhatsApp, nous répondons dans la journée.</p>
              <button className={`btn-ghost mt-3 ${SM}`} onClick={() => go("support")}><MessageCircle className="h-4 w-4" /> Écrire à l&apos;équipe</button>
            </Card>
          )}
        </div>
      </div>
    );
  }

  function quotesView(team = false) {
    const qs = (team ? S.quotes : S.quotes.filter((q) => q.client === me!.id)).slice().sort((a, b) => b.date.localeCompare(a.date));
    return (
      <Table head={team ? ["Numéro", "Client", "Services", "Date", "Montant", "Statut", ""] : ["Numéro", "Services", "Date", "Montant", "Statut", ""]} empty={!qs.length}>
        {qs.map((q) => {
          const t = quoteTotals(q);
          return (
            <tr key={q.id}>
              <td className="whitespace-nowrap font-mono text-[13px]">{q.id}</td>
              {team && <td>{user(q.client).company}</td>}
              <td>{q.lines.map((l) => l.name).join(", ")}</td>
              <td className="whitespace-nowrap">{fdate(q.date)}</td>
              <td className="whitespace-nowrap text-right"><b>{fcfa(t.once)}</b>{t.month > 0 && <div className="text-xs text-nuit/50">+ {fcfa(t.month)} / mois</div>}</td>
              <td>{q.status === "a_signer" ? <Badge tone="warn">À signer</Badge> : q.status === "signe" ? <Badge tone="ok">Signé</Badge> : <Badge tone="mut">Refusé</Badge>}</td>
              <td className="whitespace-nowrap text-right">
                <button className={`btn-ghost ${SM}`} onClick={() => setModal({ k: "quote", id: q.id })}>Voir</button>{" "}
                {!team && q.status === "a_signer" && <button className={`btn-violet ${SM}`} onClick={() => setModal({ k: "sign", id: q.id })}>Signer</button>}
              </td>
            </tr>
          );
        })}
      </Table>
    );
  }

  function invoiceBadge(i: Invoice) {
    return i.status === "payee" ? <Badge tone="ok">Payée</Badge> : i.due < T ? <Badge tone="err">En retard</Badge> : <Badge tone="warn">À payer</Badge>;
  }

  function invoicesView(team = false) {
    const inv = (team ? S.invoices : S.invoices.filter((i) => i.client === me!.id)).slice().sort((a, b) => b.date.localeCompare(a.date));
    const due = inv.filter((i) => i.status !== "payee").reduce((n, i) => n + i.amount, 0);
    const paid = inv.filter((i) => i.status === "payee").reduce((n, i) => n + i.amount, 0);
    return (
      <>
        {!team && (
          <div className="mb-5 grid gap-3 @2xl:grid-cols-3">
            <Kpi label="Reste à payer" value={fcfa(due)} />
            <Kpi label="Déjà réglé" value={fcfa(paid)} />
            <Kpi label="Moyens de paiement" value={<span className="text-base">Orange Money, MTN MoMo</span>} />
          </div>
        )}
        <Table head={team ? ["Facture", "Client", "Libellé", "Échéance", "Montant", "Statut", ""] : ["Facture", "Libellé", "Émise le", "Échéance", "Montant", "Statut", ""]} empty={!inv.length}>
          {inv.map((i) => (
            <tr key={i.id}>
              <td className="whitespace-nowrap font-mono text-[13px]">{i.id}</td>
              {team && <td>{user(i.client).company}</td>}
              <td>{i.label}</td>
              {!team && <td className="whitespace-nowrap">{fdate(i.date)}</td>}
              <td className="whitespace-nowrap">{fdate(i.due)}</td>
              <td className="whitespace-nowrap text-right"><b>{fcfa(i.amount)}</b></td>
              <td>{invoiceBadge(i)}{i.method && <div className="text-xs text-nuit/50">{i.method}</div>}</td>
              <td className="whitespace-nowrap text-right">
                {i.status === "payee" ? (
                  <button className={`btn-ghost ${SM}`} onClick={() => setModal({ k: "receipt", id: i.id })}>Reçu</button>
                ) : team ? (
                  <>
                    <button className={`btn-ghost ${SM}`} onClick={() => toast(`Relance envoyée à ${user(i.client).company} (WhatsApp et e-mail)`)}>Relancer</button>{" "}
                    <button className={`btn-violet ${SM}`} onClick={() => { payInvoice(i.id, "Espèces ou virement"); toast("Paiement enregistré"); }}>Encaisser</button>
                  </>
                ) : (
                  <button className={`btn-spark ${SM}`} onClick={() => setModal({ k: "pay", id: i.id })}>Payer</button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </>
    );
  }

  function subsView() {
    const subs = S.subs.filter((s) => s.client === me!.id);
    const avail = S.catalog.filter((x) => x.unit === "mois" && !subs.some((s) => s.item === x.id && s.status === "actif"));
    const add = (itemId: string) => {
      update((s) => {
        const ex = s.subs.find((x) => x.client === me!.id && x.item === itemId);
        if (ex) { ex.status = "actif"; ex.since = T; }
        else s.subs.push({ id: `ABO-${String(s.subs.length + 1).padStart(3, "0")}`, client: me!.id, item: itemId, since: T, status: "actif" });
      });
      toast(`${item(itemId)?.name} ajouté, facturé le 1er du mois`);
    };
    return (
      <>
        <div className="grid gap-4 @2xl:grid-cols-2">
          {subs.length ? subs.map((s) => {
            const it = item(s.item)!;
            return (
              <Card key={s.id}>
                <CardHead title={it.name} right={s.status === "actif" ? <Badge tone="ok">Actif</Badge> : <Badge tone="mut">Arrêté</Badge>} />
                <p className="text-[13px] text-nuit/60">{it.desc}</p>
                <div className="mt-3 flex items-center justify-between">
                  <b className="font-display text-xl">{fcfa(it.price)} <span className="text-sm font-medium text-nuit/50">/ mois</span></b>
                  {s.status === "actif" ? (
                    <button className="text-sm font-semibold text-violet hover:underline" onClick={() => {
                      setAsk({
                        msg: "Arrêter cet abonnement à la fin du mois ?",
                        ok: "Arrêter",
                        onYes: () => {
                          update((st) => { st.subs.find((x) => x.id === s.id)!.status = "resilie"; });
                          toast("Abonnement arrêté");
                        },
                      });
                    }}>Arrêter</button>
                  ) : (
                    <button className={`btn-ghost ${SM}`} onClick={() => add(s.item)}>Reprendre</button>
                  )}
                </div>
                <p className="mt-2 text-xs text-nuit/50">Depuis le {fdate(s.since)} · facturé le 1er de chaque mois</p>
              </Card>
            );
          }) : <Card><Empty>Aucun abonnement.</Empty></Card>}
        </div>
        {avail.length > 0 && (
          <>
            <h3 className="mb-3 mt-7 font-display font-bold">Ajouter un service mensuel</h3>
            <div className="grid gap-4 @2xl:grid-cols-2">
              {avail.map((it) => (
                <Card key={it.id}>
                  <CardHead title={it.name} right={<b>{fcfa(it.price)}<span className="text-sm font-medium text-nuit/50"> / mois</span></b>} />
                  <p className="text-[13px] text-nuit/60">{it.desc}</p>
                  <button className={`btn-violet mt-3 ${SM}`} onClick={() => add(it.id)}><Plus className="h-4 w-4" /> Ajouter</button>
                </Card>
              ))}
            </div>
          </>
        )}
      </>
    );
  }

  function supportView() {
    const ts = S.tickets.filter((t) => t.client === me!.id).sort((a, b) => b.date.localeCompare(a.date));
    const cur = ts.find((t) => t.id === ticketSel) || ts[0];
    return (
      <div className="grid gap-5 [&>*]:min-w-0 @3xl:grid-cols-[280px_1fr]">
        <Card className="!p-3">
          <button className={`btn-violet mb-2 w-full ${SM}`} onClick={() => setModal({ k: "ticket" })}><Plus className="h-4 w-4" /> Nouvelle demande</button>
          {ts.length ? ts.map((t) => (
            <button key={t.id} onClick={() => setTicketSel(t.id)} className={`block w-full rounded-xl px-3.5 py-3 text-left transition-colors ${cur?.id === t.id ? "bg-lavande" : "hover:bg-lavande/50"}`}>
              <b className="block text-sm">{t.subject}</b>
              <span className="mt-1 flex items-center justify-between text-xs text-nuit/50">{fdate(t.date)} {t.status === "ouvert" ? <Badge tone="info">En cours</Badge> : <Badge tone="ok">Réglé</Badge>}</span>
            </button>
          )) : <Empty>Aucune demande.</Empty>}
        </Card>
        <Card>
          {cur ? (
            <>
              <CardHead
                title={cur.subject}
                right={cur.status === "ouvert"
                  ? <button className={`btn-ghost ${SM}`} onClick={() => update((s) => { s.tickets.find((x) => x.id === cur.id)!.status = "resolu"; })}>C&apos;est réglé</button>
                  : <Badge tone="ok">Réglé</Badge>}
              />
              <Chat ticketId={cur.id} msgs={cur.msgs} />
              <form
                className="mt-4 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = e.currentTarget;
                  const txt = (new FormData(f).get("t") as string).trim();
                  if (!txt) return;
                  update((s) => { const t = s.tickets.find((x) => x.id === cur.id)!; t.msgs.push({ from: "client", d: T, t: txt }); t.status = "ouvert"; });
                  f.reset();
                  setTimeout(() => update((s) => { s.tickets.find((x) => x.id === cur.id)!.msgs.push({ from: "equipe", d: T, t: "Merci, c'est bien reçu. Nous regardons et nous revenons vers vous rapidement." }); }), 1500);
                }}
              >
                <input name="t" required autoComplete="off" placeholder="Votre message…" className="field !py-2.5" />
                <button className="btn-violet !px-4">Envoyer</button>
              </form>
            </>
          ) : <Empty>Choisissez ou créez une demande.</Empty>}
        </Card>
      </div>
    );
  }

  function accountView() {
    return (
      <div className="grid gap-5 @3xl:grid-cols-2">
        <Card>
          <h3 className="mb-4 font-display font-bold">Vos informations</h3>
          <form onSubmit={(e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            update((s) => Object.assign(s.users.find((u) => u.id === me!.id)!, { name: d.name, company: d.company, phone: d.phone, email: d.email }));
            toast("Informations enregistrées");
          }} className="space-y-3">
            {([["name", "Nom complet", me!.name], ["company", "Entreprise", me!.company], ["phone", "Téléphone (WhatsApp)", me!.phone || ""], ["email", "E-mail", me!.email]] as const).map(([n, l, v]) => (
              <label key={n} className="block text-sm font-semibold">{l}<input name={n} defaultValue={v} className="field mt-1.5" /></label>
            ))}
            <button className="btn-violet">Enregistrer</button>
          </form>
        </Card>
        <Card>
          <h3 className="mb-3 font-display font-bold">Comment vous prévenir</h3>
          {([["wa", "Messages WhatsApp (maquettes, factures)"], ["mail", "Récapitulatif par e-mail"]] as const).map(([k, l]) => (
            <label key={k} className="flex cursor-pointer items-center justify-between gap-4 py-2.5 text-[15px]">
              {l}
              <input type="checkbox" className="h-5 w-5 accent-violet" checked={!!me!.notif?.[k]} onChange={(e) => {
                const v = e.target.checked;
                update((s) => { const u = s.users.find((x) => x.id === me!.id)!; u.notif = { wa: !!u.notif?.wa, mail: !!u.notif?.mail, [k]: v }; });
                toast("Préférence enregistrée");
              }} />
            </label>
          ))}
        </Card>
      </div>
    );
  }

  /* ----- Vues côté équipe ----- */
  function teamDash() {
    const inv = S.invoices;
    const billed = PAST_SUM + inv.reduce((n, i) => n + i.amount, 0);
    const cashed = PAST_SUM + inv.filter((i) => i.status === "payee").reduce((n, i) => n + i.amount, 0);
    const late = inv.filter((i) => i.status !== "payee" && i.due < T);
    const mrr = S.subs.filter((s) => s.status === "actif").reduce((n, s) => n + (item(s.item)?.price || 0), 0);
    const pendingQ = S.quotes.filter((q) => q.status === "a_signer");
    const newLeads = S.leads.filter((l) => l.status === "nouveau");
    return (
      <>
        <div className="grid gap-3 @lg:grid-cols-2 @5xl:grid-cols-4">
          <Kpi accent label="Facturé" value={fcfa(billed)} sub="Sur les 7 derniers mois" />
          <Kpi label="Encaissé" value={fcfa(cashed)} sub={`${Math.round((cashed / billed) * 100)} % du facturé`} />
          <Kpi label="Abonnements" value={fcfa(mrr)} sub="par mois" />
          <Kpi label="Projets en cours" value={S.projects.filter((p) => p.stage < STAGES.length - 1).length} sub={`${newLeads.length} nouvelle${newLeads.length > 1 ? "s" : ""} demande${newLeads.length > 1 ? "s" : ""}`} />
        </div>
        <Card className="mt-5">
            <CardHead title="À surveiller" />
            <div className="space-y-2.5">
              {late.map((i) => <Todo key={i.id} tone="o" icon={<Receipt className="h-5 w-5" />} title={`${i.id} en retard`} sub={`${user(i.client).company} · ${fcfa(i.amount)}`} action={<button className={`btn-ghost ${SM}`} onClick={() => toast(`Relance envoyée à ${user(i.client).company}`)}>Relancer</button>} />)}
              {pendingQ.map((q) => <Todo key={q.id} tone="v" icon={<FileText className="h-5 w-5" />} title={`${q.id} pas encore signé`} sub={user(q.client).company} />)}
              {newLeads.map((l) => <Todo key={l.id} tone="g" icon={<Inbox className="h-5 w-5" />} title={`Nouvelle demande : ${l.name}`} sub={l.company || l.msg} action={<button className={`btn-ghost ${SM}`} onClick={() => go("demandes")}>Voir</button>} />)}
              {!late.length && !pendingQ.length && !newLeads.length && <Empty>Tout est à jour.</Empty>}
            </div>
        </Card>
      </>
    );
  }

  function leadsView() {
    const ls = S.leads.slice().sort((a, b) => b.date.localeCompare(a.date));
    return (
      <Table head={["Contact", "Demande", "Source", "Reçue le", "Statut", ""]}>
        {ls.map((l) => (
          <tr key={l.id}>
            <td><b>{l.name}</b><div className="text-xs text-nuit/50">{l.company || "Particulier"} · {l.phone}</div></td>
            <td className="max-w-xs">{l.msg}{l.total && <div className="text-xs text-nuit/50">Estimation : {fcfa(l.total)}</div>}</td>
            <td><span className="rounded-md bg-spark/15 px-2 py-0.5 text-xs font-semibold text-[#8a5300]">{l.source}</span></td>
            <td className="whitespace-nowrap">{fdate(l.date)}</td>
            <td>{l.status === "nouveau" ? <Badge tone="info">Nouveau</Badge> : l.status === "contacte" ? <Badge tone="warn">Contacté</Badge> : <Badge tone="ok">Devenu client</Badge>}</td>
            <td className="whitespace-nowrap text-right">
              {l.status !== "converti" && (
                <button className={`${l.status === "nouveau" ? "btn-ghost" : "btn-violet"} ${SM}`} onClick={() => update((s) => { s.leads.find((x) => x.id === l.id)!.status = l.status === "nouveau" ? "contacte" : "converti"; })}>
                  {l.status === "nouveau" ? "Marquer contacté" : "Devenu client"}
                </button>
              )}
            </td>
          </tr>
        ))}
      </Table>
    );
  }

  function clientsView() {
    const cs = S.users.filter((u) => u.role === "client");
    return (
      <Table head={["Client", "Contact", "Projets", "Facturé", "Reste dû", "Abonnements"]}>
        {cs.map((c) => {
          const inv = S.invoices.filter((i) => i.client === c.id);
          const due = inv.filter((i) => i.status !== "payee").reduce((n, i) => n + i.amount, 0);
          return (
            <tr key={c.id}>
              <td><div className="flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-spark text-[11px] font-extrabold text-nuit">{initials(c.company || c.name)}</span><div><b>{c.company}</b><div className="text-xs text-nuit/50">Client depuis le {fdate(c.since || T)}</div></div></div></td>
              <td>{c.name}<div className="text-xs text-nuit/50">{c.email}</div></td>
              <td>{S.projects.filter((p) => p.client === c.id).length}</td>
              <td className="whitespace-nowrap">{fcfa(inv.reduce((n, i) => n + i.amount, 0))}</td>
              <td className="whitespace-nowrap">{due ? <b className="text-[#8a5300]">{fcfa(due)}</b> : "Rien"}</td>
              <td>{S.subs.filter((s) => s.client === c.id && s.status === "actif").map((s) => item(s.item)?.name.split(" ")[0]).join(", ") || "Aucun"}</td>
            </tr>
          );
        })}
      </Table>
    );
  }

  function catalogView() {
    return (
      <form onSubmit={(e) => {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
        update((s) => s.catalog.forEach((x) => { if (d[x.id]) x.price = Math.max(0, Number(d[x.id])); }));
        toast("Tarifs enregistrés pour la démo");
      }}>
        <p className="mb-4 text-[15px] text-nuit/60">Dans la démo, un prix changé ici s&apos;applique tout de suite aux nouveaux devis. Les devis déjà envoyés gardent leur prix.</p>
        <div className="space-y-4">
          {CATS.map((c) => (
            <Card key={c.id}>
              <h3 className="mb-2 font-display font-bold">{c.name}</h3>
              {S.catalog.filter((x) => x.cat === c.id).map((x) => (
                <div key={x.id} className="flex flex-wrap items-center gap-3 border-t border-violet-100/70 py-3 first-of-type:border-0">
                  <div className="min-w-48 flex-1">
                    <b className="text-sm">{x.name}</b> {x.base && <Badge tone="info">Formule</Badge>} {x.toConfirm && <Badge tone="warn">Prix à confirmer</Badge>}
                    <div className="text-xs text-nuit/50">{x.desc}</div>
                  </div>
                  <span className="w-28 text-xs text-nuit/50">{x.from ? "à partir de " : ""}{unitLabel(x.unit)}</span>
                  <label className="flex items-center gap-2 text-sm text-nuit/50">
                    <input name={x.id} type="number" min={0} step={500} defaultValue={x.price} aria-label={`Prix : ${x.name}`} className="field w-36 !py-2 text-right" /> FCFA
                  </label>
                </div>
              ))}
            </Card>
          ))}
        </div>
        <button className="btn-violet mt-5">Enregistrer les tarifs</button>
      </form>
    );
  }

  /* ----- Titre et contenu ----- */
  const titles: Record<string, string> = isTeam
    ? { dash: "Tableau de bord", demandes: "Demandes reçues", projets: "Projets", projet: "Projet", clients: "Clients", devis: "Devis", factures: "Factures", catalogue: "Tarifs" }
    : { dash: `Bonjour ${me.name.split(" ")[0]}`, projets: "Mes projets", projet: "Projet", devis: "Devis", factures: "Factures et paiements", abos: "Abonnements", support: "Assistance", compte: "Mon compte", commander: "Commander un service" };

  let content: React.ReactNode;
  if (section === "projet") content = projectDetail(view.split(":")[1]);
  else if (isTeam) content = ({ dash: teamDash, demandes: leadsView, projets: () => projectsList(true), clients: clientsView, devis: () => quotesView(true), factures: () => invoicesView(true), catalogue: catalogView }[section] || teamDash)();
  else content = ({
    dash: clientDash, projets: () => projectsList(), devis: () => quotesView(), factures: () => invoicesView(), abos: subsView, support: supportView, compte: accountView,
    commander: () => (
      <>
        <p className="mb-5 text-[15px] text-nuit/60">Composez votre commande. Le devis arrive tout de suite dans votre espace, prêt à être signé.</p>
        <Configurator catalog={S.catalog} onSubmit={createQuote} submitLabel="Créer mon devis" dark />
      </>
    ),
  }[section] || clientDash)();

  return (
    <div ref={top} className="scroll-mt-24">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-nuit/60 px-4 py-2.5 text-[13px] text-white/85 ring-1 ring-white/15">
        <span>Démonstration : personnes et projets inventés, rien n&apos;est envoyé.</span>
        <button onClick={reset} className="inline-flex items-center gap-1.5 font-semibold text-spark hover:underline"><RotateCcw className="h-3.5 w-3.5" /> Remettre à zéro</button>
      </div>
      <div className={`grid gap-3 [&>*]:min-w-0 lg:grid-cols-[230px_minmax(0,1fr)] ${section === "dash" ? "xl:grid-cols-[230px_minmax(0,1fr)_250px]" : ""}`}>
        <aside className="verre-panneau verre-menu self-start p-3 text-white/80 lg:flex lg:flex-col lg:p-4">
          <div className="mb-4 flex items-center justify-center rounded-xl bg-white px-4 py-3">
            <img src="/logo-euliorix-site.png" alt="Euliorix" width={1729} height={418} className="h-8 w-auto" />
          </div>
          <nav aria-label="Menu de l'espace" className="snap-row -mx-3 flex gap-1 overflow-x-auto px-3 lg:mx-0 lg:flex-1 lg:flex-col lg:overflow-visible lg:px-0">
            {navItems.map((n) => {
              const on = section === n.v || (n.v === "projets" && section === "projet");
              return (
                <button
                  key={n.v}
                  onClick={() => go(n.v)}
                  aria-current={on ? "page" : undefined}
                  className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${on ? "bg-spark/15 text-white [&_svg]:text-spark" : "text-white/70 hover:bg-white/5 hover:text-white"}`}
                >
                  {n.icon} {n.label}
                  {!!n.n && <span className="ml-auto rounded-full bg-spark px-1.5 font-mono text-[11px] font-bold text-nuit">{n.n}</span>}
                </button>
              );
            })}
          </nav>
          <div className="mt-3 border-t border-white/10 pt-3">
            <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-white/60 hover:bg-white/5 hover:text-white"><WhatsAppIcon className="h-[18px] w-[18px]" /> WhatsApp</a>
            <div className="mt-1 flex items-center gap-3 rounded-xl bg-white/5 p-2.5 ring-1 ring-white/10">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-spark/15 font-display text-xs font-extrabold text-spark ring-2 ring-spark/40">{initials(isTeam ? me.name : me.company)}</span>
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[13.5px] leading-tight text-white">{isTeam ? me.name : me.company}</b>
                <span className="mt-0.5 block text-[11.5px] text-white/50">{isTeam ? "Espace équipe" : "Espace client"}</span>
              </div>
            </div>
            <button onClick={() => { update((s) => { s.session = null; }); setView("dash"); }} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-violet px-3 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-spark hover:text-nuit"><LogOut className="h-3.5 w-3.5" /> Changer de compte</button>
          </div>
        </aside>
        <div className="verre verre-panneau verre-centre @container p-4 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center gap-3">
            {section === "projet" && (
              <button onClick={() => go("projets")} aria-label="Retour aux projets" className="flex h-9 w-9 items-center justify-center rounded-lg bg-white ring-1 ring-violet-100 hover:bg-lavande"><ArrowLeft className="h-4 w-4" /></button>
            )}
            <h2 className="flex-1 text-xl font-bold sm:text-2xl">{titles[section] || ""}</h2>
            {!isTeam && section === "dash" && <button className={`btn-spark ${SM}`} onClick={() => go("commander")}><Plus className="h-4 w-4" /> Nouveau service</button>}
          </div>
          <div key={view} className="es-view">{content}</div>
        </div>
        {section === "dash" && (
          <aside aria-label="En un coup d'œil" className="verre-cote grid gap-3 sm:grid-cols-3 lg:col-start-2 xl:col-start-3 xl:row-start-1 xl:flex xl:flex-col xl:self-start">
            <Widgets key={me.id} {...widgets()} />
          </aside>
        )}
      </div>

      {modal && ModalLayer({ modal, close: () => setModal(null) })}
      {ask && <ConfirmDialog msg={ask.msg} ok={ask.ok} onYes={() => { ask.onYes(); setAsk(null); }} onNo={() => setAsk(null)} />}
      {toastMsg && (
        <div role="status" className="es-toast fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-xl bg-nuit px-5 py-3 text-sm text-white shadow-2xl">{toastMsg}</div>
      )}
    </div>
  );

  /* ----- Fenêtres ----- */
  function ModalLayer({ modal, close }: { modal: NonNullable<Modal>; close: () => void }) {
    let title = "";
    let body: React.ReactNode = null;
    if (modal.k === "sign") {
      const q = S.quotes.find((x) => x.id === modal.id)!;
      const t = quoteTotals(q);
      title = `Signer le devis ${q.id}`;
      body = (
        <>
          {QuoteDoc({ q })}
          <form className="mt-5" onSubmit={(e) => { e.preventDefault(); signQuote(q.id, String(new FormData(e.currentTarget).get("sig"))); }}>
            <label className="block text-sm font-semibold">Signature : tapez votre nom complet
              <input name="sig" required placeholder={me!.name} className="field mt-1.5 !text-xl italic" style={{ fontFamily: "'Segoe Script','Brush Script MT',cursive" }} />
            </label>
            <label className="my-4 flex gap-2.5 text-[13px] text-nuit/65"><input type="checkbox" required className="mt-0.5 accent-violet" /> J&apos;accepte ce devis. Un acompte de {fcfa(t.deposit)}{t.month ? ` et ${fcfa(t.month)} pour le premier mois` : ""} sera à régler.</label>
            <button className="btn-violet w-full">Signer le devis</button>
          </form>
        </>
      );
    } else if (modal.k === "quote") {
      const q = S.quotes.find((x) => x.id === modal.id)!;
      title = `Devis ${q.id}`;
      body = (
        <>
          {QuoteDoc({ q })}
          <div className="mt-4 flex gap-2">
            <button className={`btn-ghost ${SM}`} onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer</button>
            {q.status === "a_signer" && !isTeam && <button className={`btn-violet ${SM}`} onClick={() => setModal({ k: "sign", id: q.id })}>Signer</button>}
          </div>
        </>
      );
    } else if (modal.k === "pay") {
      const i = S.invoices.find((x) => x.id === modal.id)!;
      title = "Payer la facture";
      body = modal.step === "wait" ? (
        <div className="py-6 text-center">
          <div className="mx-auto mb-4 h-11 w-11 animate-spin rounded-full border-4 border-lavande border-t-violet" />
          <b>En attente de la confirmation sur votre téléphone…</b>
          <p className="mt-1 text-sm text-nuit/55">Ne fermez pas cette fenêtre.</p>
        </div>
      ) : modal.step === "done" ? (
        <div className="py-4 text-center">
          <div className="es-pop mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><Check className="h-7 w-7" strokeWidth={3} /></div>
          <h4 className="font-display text-lg font-bold">Paiement confirmé</h4>
          <p className="mt-1 text-sm text-nuit/60">Le reçu est disponible dans vos factures.</p>
          <button className="btn-violet mt-4" onClick={() => setModal({ k: "receipt", id: i.id })}>Voir le reçu</button>
        </div>
      ) : (
        <PayForm i={i} onPay={(m) => {
          setModal({ k: "pay", id: i.id, step: "wait" });
          setTimeout(() => { payInvoice(i.id, m); setModal({ k: "pay", id: i.id, step: "done" }); }, 1800);
        }} />
      );
    } else if (modal.k === "receipt") {
      const i = S.invoices.find((x) => x.id === modal.id)!;
      const rows: [string, string][] = [["Client", user(i.client).company], ["Objet", i.label], ["Payé le", fdate(i.paidAt || T)], ["Moyen", i.method || ""], ["Montant", fcfa(i.amount)]];
      title = "Reçu de paiement";
      body = (
        <>
          <div className="rounded-xl p-5 ring-1 ring-violet-100">
            <div className="mb-3 flex items-center justify-between"><b className="font-display text-violet">Euliorix</b><Badge tone="ok">Payé</Badge></div>
            <p className="mb-3 font-mono text-xs text-nuit/50">Reçu · {i.id}</p>
            {rows.map(([k, v]) => <div key={k} className="flex justify-between border-t border-violet-100/70 py-2 text-sm"><span className="text-nuit/55">{k}</span><b>{v}</b></div>)}
          </div>
          <button className={`btn-ghost mt-4 ${SM}`} onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer</button>
        </>
      );
    } else if (modal.k === "modifs") {
      const p = S.projects.find((x) => x.id === modal.pid)!;
      const d = p.deliverables.find((x) => x.id === modal.did)!;
      title = "Demander des changements";
      body = (
        <form onSubmit={(e) => {
          e.preventDefault();
          const note = String(new FormData(e.currentTarget).get("note"));
          update((s) => {
            const pp = s.projects.find((x) => x.id === p.id)!;
            const dd = pp.deliverables.find((x) => x.id === d.id)!;
            dd.status = "modifs";
            dd.note = note;
            pp.modsLeft--;
            pp.events.push({ d: T, t: `Changements demandés sur « ${dd.name} »` });
          });
          close();
          toast("Demande envoyée à l'équipe");
        }}>
          <p className="mb-3 text-[13px] text-nuit/60">{d.name} · il vous reste {p.modsLeft} série{p.modsLeft > 1 ? "s" : ""} de modifications incluse{p.modsLeft > 1 ? "s" : ""}.</p>
          <label className="block text-sm font-semibold">Qu&apos;est-ce qui doit changer ?
            <textarea name="note" required rows={4} placeholder="Par exemple : agrandir le logo, changer la photo d'accueil…" className="field mt-1.5" />
          </label>
          <button className="btn-violet mt-4 w-full">Envoyer à l&apos;équipe</button>
        </form>
      );
    } else if (modal.k === "deliver") {
      title = "Déposer une maquette ou une version de test";
      body = (
        <form onSubmit={(e) => {
          e.preventDefault();
          const name = String(new FormData(e.currentTarget).get("name"));
          update((s) => {
            const p = s.projects.find((x) => x.id === modal.pid)!;
            p.deliverables.push({ id: `d${Date.now().toString(36)}`, name, date: T, status: "a_valider" });
            p.events.push({ d: T, t: `Nouveau dépôt : ${name}` });
          });
          close();
          toast("Déposé, le client est prévenu");
        }}>
          <label className="block text-sm font-semibold">Nom<input name="name" required placeholder="Par exemple : version de test du site" className="field mt-1.5" /></label>
          <label className="mt-3 block text-sm font-semibold">Lien<input name="url" placeholder="https://" className="field mt-1.5" /></label>
          <button className="btn-violet mt-4 w-full">Déposer et demander l&apos;avis du client</button>
        </form>
      );
    } else if (modal.k === "ticket") {
      title = "Nouvelle demande";
      body = (
        <form onSubmit={(e) => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          let id = "";
          update((s) => {
            id = nextId(s, "T");
            s.tickets.push({ id, client: me!.id, subject: d.subject, status: "ouvert", date: T, msgs: [{ from: "client", d: T, t: d.t }] });
          });
          setTimeout(() => setTicketSel(id), 0);
          close();
          toast("Demande envoyée");
        }}>
          <label className="block text-sm font-semibold">Sujet<input name="subject" required className="field mt-1.5" /></label>
          <label className="mt-3 block text-sm font-semibold">Message<textarea name="t" required rows={4} className="field mt-1.5" /></label>
          <button className="btn-violet mt-4 w-full">Envoyer</button>
        </form>
      );
    }
    return (
      <div className="es-fade verre-voile fixed inset-0 z-[60] grid place-items-center p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
        <div role="dialog" aria-modal="true" aria-label={title} className="verre verre-fenetre max-h-[90vh] w-full max-w-lg overflow-auto rounded-3xl">
          <div className="flex items-center justify-between gap-4 px-6 pt-5">
            <h3 className="font-display text-lg font-bold">{title}</h3>
            <button onClick={close} aria-label="Fermer" className="flex h-9 w-9 items-center justify-center rounded-xl bg-lavande transition-colors hover:bg-violet-100"><X className="h-4 w-4" /></button>
          </div>
          <div className="px-6 pb-6 pt-4">{body}</div>
        </div>
      </div>
    );
  }

  function QuoteDoc({ q }: { q: Quote }) {
    const t = quoteTotals(q);
    const c = user(q.client);
    return (
      <div className="rounded-xl p-5 text-sm ring-1 ring-violet-100">
        <div className="mb-4 flex justify-between gap-4">
          <div><b className="font-display text-violet">Euliorix</b><div className="font-mono text-xs text-nuit/50">Devis {q.id} · {fdate(q.date)}</div></div>
          <div className="text-right"><b>{c.company}</b><div className="text-nuit/55">{c.name}</div></div>
        </div>
        {q.lines.map((l) => (
          <div key={l.id} className="flex justify-between gap-4 border-t border-violet-100/70 py-2">
            <span>{l.name}{l.q > 1 ? ` × ${l.q}` : ""}{l.from && <span className="text-xs text-nuit/50"> (à partir de)</span>}</span>
            <span className="whitespace-nowrap">{fcfa(l.price * l.q)}{l.unit === "mois" ? " / mois" : ""}</span>
          </div>
        ))}
        <div className="flex justify-between border-t-2 border-violet-100 py-2"><b>Total du projet</b><b>{fcfa(t.once)}</b></div>
        {t.month > 0 && <div className="flex justify-between py-1"><span>Abonnement</span><span>{fcfa(t.month)} / mois</span></div>}
        <div className="flex justify-between py-1"><span>Acompte à la commande (50 %)</span><b className="text-violet">{fcfa(t.deposit)}</b></div>
        <p className="mt-3 text-xs text-nuit/50">Prix en FCFA, valables 30 jours. Solde à la livraison. Deux séries de modifications incluses.{q.signer ? ` Signé en ligne par ${q.signer} le ${fdate(q.signedAt || T)}.` : ""}</p>
      </div>
    );
  }
}

function Chat({ ticketId, msgs }: { ticketId: string; msgs: { from: "client" | "equipe"; d: string; t: string }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [msgs.length, ticketId]);
  return (
    <div ref={ref} className="flex max-h-96 flex-col gap-2.5 overflow-auto p-1">
      {msgs.map((m, k) => (
        <div key={k} className={`es-pop max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${m.from === "client" ? "self-end rounded-br-md bg-violet text-white" : "self-start rounded-bl-md bg-lavande"}`}>
          {m.t}
          <small className="mt-1 block text-[11px] opacity-65">{m.from === "client" ? "Vous" : "Équipe Euliorix"} · {fdate(m.d)}</small>
        </div>
      ))}
    </div>
  );
}

function PayForm({ i, onPay }: { i: Invoice; onPay: (method: string) => void }) {
  const [m, setM] = useState("Orange Money");
  const [tel, setTel] = useState("");
  const [wait, setWait] = useState(false);
  const telOk = /^6\d{8}$/.test(tel.replace(/\D/g, ""));
  const opts: [string, string, number][] = [
    ["Orange Money", "/paiement/orange-money.png", 160],
    ["MTN MoMo", "/paiement/mtn-mobile-money.png", 261],
  ];
  return (
    wait ? (
      <div className="py-4 text-center" aria-live="polite">
        <p className="font-display text-lg font-bold">Validez sur votre téléphone</p>
        <p className="mt-1 text-[14px] text-nuit/70">Une demande {m} de <b>{fcfa(i.amount)}</b> vient d&apos;être envoyée. Confirmez-la avec votre code secret : cette fenêtre se met à jour toute seule.</p>
        <p className="mt-4 text-[13px] font-semibold text-violet">En attente de confirmation…</p>
        <p className="mt-3 text-xs text-nuit/45">Démonstration : aucun paiement réel.</p>
      </div>
    ) : (
    <form onSubmit={(e) => { e.preventDefault(); if (!telOk) return; setWait(true); window.setTimeout(() => onPay(m), 2200); }}>
      <div className="mb-4 flex items-center justify-between gap-4 rounded-xl bg-lavande p-4">
        <span className="text-sm">{i.label}<span className="block font-mono text-xs text-nuit/50">{i.id}</span></span>
        <b className="whitespace-nowrap font-display text-xl">{fcfa(i.amount)}</b>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Moyen de paiement">
        {opts.map(([v, img, w]) => (
          <button key={v} type="button" role="radio" aria-checked={m === v} onClick={() => setM(v)} className={`rounded-xl border-2 px-2 py-3 text-center text-[13px] font-semibold transition-colors ${m === v ? "border-violet bg-lavande/60" : "border-violet-100 hover:border-violet-300"}`}>
            <img src={img} alt="" width={w} height={160} className="mx-auto mb-2 h-14 w-auto rounded-lg" />
            {v}
          </button>
        ))}
      </div>
      <label className="block text-sm font-semibold">Numéro {m}
        <div className="mt-1.5 flex overflow-hidden rounded-xl border border-violet-200 bg-white focus-within:border-violet">
          <span className="flex items-center bg-lavande px-3 font-semibold text-nuit/70">+237</span>
          <input value={tel} onChange={(e) => setTel(e.target.value)} inputMode="tel" placeholder="6 70 00 00 00" className="min-w-0 flex-1 px-3 py-2.5 outline-none" />
        </div>
      </label>
      <p className="mt-3 text-[13px] text-nuit/55">Vous restez sur le site : la demande arrive sur votre téléphone et vous la validez avec votre code secret, jamais demandé ici.</p>
      <button disabled={!telOk} className="btn-spark mt-4 w-full disabled:opacity-50">Payer {fcfa(i.amount)}</button>
      <p className="mt-3 text-center text-xs text-nuit/45">Démonstration : aucun paiement réel.</p>
    </form>
    )
  );
}

/* ---------- Confirmation aux couleurs du site ---------- */
function ConfirmDialog({ msg, ok, onYes, onNo }: { msg: string; ok: string; onYes: () => void; onNo: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onNo();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onNo]);
  return (
    <div className="es-fade verre-voile fixed inset-0 z-[80] grid place-items-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onNo()}>
      <div role="alertdialog" aria-modal="true" aria-label={msg} className="verre verre-fenetre w-full max-w-sm rounded-3xl p-6">
        <div className="flex items-start gap-4">
          <span className="verre-icone flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
            <RotateCcw className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-display text-lg font-bold">Confirmation</h3>
            <p className="mt-1 text-[15px] text-nuit/70">{msg}</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onNo} className="btn-ghost px-5 py-2.5">Annuler</button>
          <button onClick={onYes} autoFocus className="btn-violet px-5 py-2.5">{ok}</button>
        </div>
      </div>
    </div>
  );
}
