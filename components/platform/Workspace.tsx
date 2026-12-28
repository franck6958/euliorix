"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity, ArrowLeft, ArrowRight, Ban, Camera, Check, Clock, CreditCard, ExternalLink, Eye, FileText, Folder, Home, Inbox, LayoutGrid, LogOut, Mail, MessageCircle,
  Pencil, Phone, PiggyBank, Plus, Printer, Receipt, RefreshCw, Repeat, RotateCcw, Search, Send, ShieldCheck, Sparkles, Trash2, User as UserIcon, Users, Wallet, X,
} from "lucide-react";
import { site, whatsappUrl } from "@/lib/data";
import { STAGES, defaultCatalog, fcfa, linesTotals, nextMonth, quoteDeadline, quoteExpired, quoteLines, quotePlan, type Cart, type QuoteLine } from "@/lib/platform";
import { fdate, initials } from "@/lib/demo";
import { Configurator } from "./Configurator";
import { QuoteEditor } from "./QuoteEditor";
import { ComptaView, type LedgerRow } from "./Compta";
import { Badge, Card, CardHead, Empty, Kpi, Progress, SM, Stages, Table, Timeline, Todo } from "./ui";
import { Widgets, type WidgetsData } from "./Verre";
import { SecurityView } from "./Security";
import { AudienceView } from "./Audience";
import { act, nice, post, signOut } from "./api";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { NotificationBell, useNotifications } from "./Notifications";

/* ---------- Types des données en base ---------- */
type Profile = { id: string; email: string; full_name: string; company: string; phone: string; role: "client" | "equipe"; notif_wa: boolean; notif_mail: boolean; created_at: string; deleted_at: string | null; avatar?: string | null };
type PEvent = { id: string; project_id: string; body: string; created_at: string };
type Deliverable = { id: string; project_id: string; name: string; url: string; status: "a_valider" | "valide" | "modifs"; note: string; created_at: string };
type Project = { id: string; client_id: string; name: string; stage: number; start_date: string; eta: string | null; mods_left: number; created_at: string; project_events: PEvent[]; deliverables: Deliverable[] };
type Quote = { id: string; number: string; client_id: string; status: "demande" | "a_signer" | "signe" | "refuse"; lines: QuoteLine[]; signer: string | null; signed_at: string | null; project_id: string | null; created_at: string; sent_at?: string | null; note?: string };
type Payment = { id: string; number: string | null; invoice_id: string; client_id: string; amount: number; method: string; channel: string; status: "en_attente" | "verifie" | "refuse"; note: string; reference?: string | null; created_at: string; verified_at: string | null };
type Invoice = { id: string; number: string; client_id: string; quote_id: string | null; kind?: "acompte" | "solde" | "abonnement" | null; subscription_id?: string | null; label: string; amount: number; due: string; status: "a_payer" | "payee" | "annulee"; cancelled_at?: string | null; cancel_reason?: string; paid_at: string | null; method: string | null; created_at: string; paid: number; payments: Payment[] };
type Subscription = { id: string; client_id: string; quote_id: string; project_id: string | null; label: string; amount: number; status: "attente" | "actif" | "pause" | "arrete"; start_date: string | null; next_date: string | null; end_date: string | null };
type Msg = { id: string; ticket_id: string; author_id: string; from_team: boolean; body: string; created_at: string };
type Ticket = { id: string; client_id: string; subject: string; status: "ouvert" | "resolu"; created_at: string; messages: Msg[] };
type Lead = { id: string; name: string; email: string; phone: string; project_type: string; budget: string; delay: string; message: string; status: "nouveau" | "contacte" | "converti"; created_at: string; deleted_at?: string | null };
type Draft = { id: string; client_id: string; kind: string; facts: string; subject: string; body: string; status: "brouillon" | "envoye" | "ignore"; by_ai: number; created_at: string; sent_at: string | null };
export type Data = { profiles: Profile[]; projects: Project[]; quotes: Quote[]; invoices: Invoice[]; subscriptions: Subscription[]; tickets: Ticket[]; leads: Lead[]; online: boolean; testKey?: boolean; drafts?: Draft[]; ai?: boolean; ledger?: LedgerRow[] };

type Modal =
  | { k: "sign"; id: string }
  | { k: "quote"; id: string }
  | { k: "editquote"; id: string }
  | { k: "decline"; id: string }
  | { k: "cash"; id: string }
  | { k: "substart"; id: string }
  | { k: "substop"; id: string }
  | { k: "cancelinv"; id: string }
  | { k: "howpay"; id: string }
  | { k: "receipt"; id: string }
  | { k: "payments"; id: string }
  | { k: "modifs"; id: string }
  | { k: "deliver"; pid: string }
  | { k: "note"; pid: string }
  | { k: "ticket" }
  | { k: "invoice"; client?: string }
  | { k: "newquote"; client: string; lines?: QuoteLine[] }
  | { k: "editclient"; id: string }
  | { k: "delclients"; ids: string[]; purge?: boolean }
  | { k: "purgelead"; id: string }
  | null;

const today = () => new Date().toISOString().slice(0, 10);
const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : "");
const sumOf = (xs: { amount: number }[]) => xs.reduce((n, x) => n + x.amount, 0);
/** Total payé (paiements vérifiés) et reste à payer. */
const paidOf = (xs: Invoice[]) => xs.reduce((n, x) => n + x.paid, 0);
const leftOf = (i: Invoice) => i.status === "annulee" ? 0 : Math.max(0, i.amount - i.paid);
const leftSum = (xs: Invoice[]) => xs.reduce((n, x) => n + leftOf(x), 0);
/** Moyens de paiement en ligne (SasPay) et hors ligne. */
const ONLINE = [
  { v: "Orange Money", img: "/paiement/orange-money.png", w: 160 },
  { v: "MTN MoMo", img: "/paiement/mtn-mobile-money.png", w: 261 },
] as const;
/** Dépôts que le client peut signaler (avec la référence de la transaction). */
const DEPOSIT = ["Orange Money", "MTN MoMo", "Virement"];

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="es-fade verre-voile fixed inset-0 z-[60] grid place-items-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="verre verre-fenetre max-h-[90vh] w-full max-w-lg overflow-auto rounded-3xl">
        <div className="flex items-center justify-between gap-4 px-6 pt-5">
          <h3 className="font-display text-lg font-bold">{title}</h3>
          <button onClick={onClose} aria-label="Fermer" className="flex h-9 w-9 items-center justify-center rounded-xl bg-lavande transition-colors hover:bg-violet-100"><X className="h-4 w-4" /></button>
        </div>
        <div className="px-6 pb-6 pt-4">{children}</div>
      </div>
    </div>
  );
}

export default function Workspace({ uid, initial }: { uid: string; initial: Data }) {
  const [data, setData] = useState<Data | null>(initial);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState("dash");
  // Après un rechargement via le bouton, on revient sur la même rubrique.
  useEffect(() => {
    const v = sessionStorage.getItem("es-view");
    if (v) {
      sessionStorage.removeItem("es-view");
      setView(v);
    }
  }, []);
  const [modal, setModal] = useState<Modal>(null);
  const [toastMsg, setToast] = useState<string | null>(null);
  const [openLead, setOpenLead] = useState<string | null>(null);
  const [aTab, setATab] = useState<Draft["status"]>("envoye");
  const [aEdit, setAEdit] = useState<Record<string, { subject: string; body: string }>>({});
  // Retour de la page de paiement SasPay : message, puis ouverture du reçu.
  const payBack = useRef(false);
  useEffect(() => {
    if (!data || payBack.current) return;
    const q = new URLSearchParams(window.location.search);
    const st = q.get("paiement");
    if (!st) return;
    payBack.current = true;
    const recu = q.get("recu");
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    setView("factures");
    if (st === "ok") {
      setToast("Paiement confirmé. Merci ! Voici votre reçu.");
      if (recu && data.invoices.some((i) => i.payments.some((p) => p.id === recu))) setModal({ k: "receipt", id: recu });
    } else if (st === "echec") setToast("Le paiement n'a pas abouti. Aucun montant n'a été validé, vous pouvez réessayer.");
    else setToast("Votre paiement est en cours de confirmation. Actualisez dans quelques instants.");
    window.setTimeout(() => setToast(null), 6000);
  }, [data]);
  // Hauteur animée du contenu : le cadre garde la taille du menu et ne grandit que si la rubrique est plus grande.
  const [bodyH, setBodyH] = useState<number | null>(null);
  const bodyObs = useRef<ResizeObserver | null>(null);
  const bodyRef = useCallback((el: HTMLDivElement | null) => {
    bodyObs.current?.disconnect();
    bodyObs.current = null;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      setBodyH(el.offsetHeight);
    });
    ro.observe(el);
    bodyObs.current = ro;
  }, []);
  const [stageFilter, setStageFilter] = useState<number | null>(null);
  const [quoteFilter, setQuoteFilter] = useState<Quote["status"] | "tous">("tous");
  const [busy, setBusy] = useState(false);
  const [ticketSel, setTicketSel] = useState<string | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [cTab, setCTab] = useState<"actifs" | "corbeille">("actifs");
  const [lTab, setLTab] = useState<"actives" | "corbeille">("actives");
  const [cQuery, setCQuery] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/espace", { cache: "no-store" });
      const j = (await r.json()) as { user: { id: string } | null; data?: Data; error?: string };
      if (!j.user) return window.location.reload(); // session expirée
      if (!r.ok || !j.data) throw new Error(j.error || "Erreur serveur");
      setLoadError(null);
      setData(j.data);
    } catch (e) {
      setLoadError(nice(e));
    }
  }, []);
  // Notifications : cloche, compteurs du menu et son. Une nouvelle notification recharge aussi les données.
  const notif = useNotifications(load);
  const [refreshing, setRefreshing] = useState(false);
  /** Bouton « Actualiser » : recharge tout le site (page, données, notifications). */
  function refreshAll() {
    if (refreshing) return;
    setRefreshing(true);
    try { sessionStorage.setItem("es-view", view); } catch {}
    window.location.reload();
  }

  function toast(m: string) {
    setToast(m);
    window.setTimeout(() => setToast((t) => (t === m ? null : t)), 3500);
  }
  /** Exécute une action, affiche l'erreur éventuelle, puis recharge les données. */
  async function run(fn: () => PromiseLike<{ error: unknown }> | Promise<{ error: unknown }>, ok?: string) {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) {
      toast(`Oups : ${nice(error)}`);
      return false;
    }
    if (ok) toast(ok);
    await load();
    return true;
  }
  /** Paiement en ligne confirmé : on recharge les factures puis on ouvre le reçu. */
  const onPaid = useCallback((id: string) => {
    window.setTimeout(async () => {
      await load();
      setView("factures");
      setModal({ k: "receipt", id });
    }, 1400);
  }, [load]);
  function go(v: string) {
    setView(v);
    setModal(null);
    // Ouvrir une rubrique marque ses notifications comme lues.
    const sec = v.split(":")[0] === "projet" ? "projets" : v.split(":")[0];
    if (notif.unread[sec]) notif.mark({ section: sec });
  }

  if (loadError) {
    return (
      <Card className="text-center">
        <p className="text-nuit/70">Impossible de charger votre espace : {loadError}</p>
        <div className="mt-4 flex justify-center gap-2">
          <button className="btn-violet" onClick={load}><RefreshCw className="h-4 w-4" /> Réessayer</button>
          <button className="btn-ghost" onClick={signOut}>Se déconnecter</button>
        </div>
      </Card>
    );
  }
  if (!data) {
    return <div className="flex h-64 items-center justify-center rounded-3xl bg-lavande/60"><div className="h-9 w-9 animate-spin rounded-full border-4 border-violet-100 border-t-violet" /></div>;
  }

  const me = data.profiles.find((p) => p.id === uid);
  if (!me) {
    return <Card><Empty>Votre profil est en cours de création. <button className="font-semibold text-violet underline" onClick={load}>Actualiser</button></Empty></Card>;
  }
  const isTeam = me.role === "equipe";
  const T = today();
  const who = (id: string) => data.profiles.find((p) => p.id === id);
  const label = (id: string) => { const p = who(id); return p ? p.company || p.full_name || p.email : "Client"; };
  const section = view.split(":")[0];
  const param = view.split(":")[1];

  /* ----- Actions partagées ----- */
  const moveStage = async (p: Project, d: number) => {
    const stage = Math.min(STAGES.length - 1, Math.max(0, p.stage + d));
    let balance: unknown;
    const ok = await run(async () => { const r = await act("project.stage", { id: p.id, stage }); balance = r.balance; return r; }, `Projet passé à « ${STAGES[stage]} »`);
    if (ok && balance === "creee") toast(`Projet passé à « ${STAGES[stage]} » : la facture de solde est envoyée au client`);
    if (ok && balance === "manuelle") toast("Une facture de solde faite à la main existe déjà : aucun solde n'a été ajouté");
  };

  /* ----- Navigation ----- */
  const ic = "h-[18px] w-[18px]";
  const n = isTeam
    ? {
        leads: data.leads.filter((l) => l.status === "nouveau" && !l.deleted_at).length,
        devis: data.quotes.filter((q) => q.status === "demande").length,
        support: data.tickets.filter((t) => t.status === "ouvert" && !t.messages.at(-1)?.from_team).length,
      }
    : {
        devis: data.quotes.filter((q) => q.status === "a_signer").length,
        factures: data.invoices.filter((i) => i.status === "a_payer").length,
        projets: data.projects.reduce((k, p) => k + p.deliverables.filter((d) => d.status === "a_valider").length, 0),
      };
  const nav: { v: string; icon: React.ReactNode; label: string; n?: number }[] = isTeam
    ? [
        { v: "dash", icon: <LayoutGrid className={ic} />, label: "Tableau de bord" },
        { v: "audience", icon: <Activity className={ic} />, label: "Audience" },
        { v: "demandes", icon: <Inbox className={ic} />, label: "Demandes du site", n: (n as { leads: number }).leads },
        { v: "clients", icon: <Users className={ic} />, label: "Clients" },
        { v: "projets", icon: <Folder className={ic} />, label: "Projets" },
        { v: "devis", icon: <FileText className={ic} />, label: "Devis", n: n.devis },
        { v: "factures", icon: <Receipt className={ic} />, label: "Factures" },
        { v: "abonnements", icon: <Repeat className={ic} />, label: "Abonnements" },
        { v: "compta", icon: <PiggyBank className={ic} />, label: "Comptabilité" },
        { v: "support", icon: <MessageCircle className={ic} />, label: "Messages", n: (n as { support: number }).support },
        { v: "assistant", icon: <Sparkles className={ic} />, label: "Assistant IA" },
        { v: "securite", icon: <ShieldCheck className={ic} />, label: "Sécurité" },
      ]
    : [
        { v: "dash", icon: <Home className={ic} />, label: "Accueil" },
        { v: "projets", icon: <Folder className={ic} />, label: "Mes projets", n: (n as { projets: number }).projets },
        { v: "devis", icon: <FileText className={ic} />, label: "Devis", n: n.devis },
        { v: "factures", icon: <Receipt className={ic} />, label: "Factures", n: (n as { factures: number }).factures },
        ...(data.subscriptions.length ? [{ v: "abonnements", icon: <Repeat className={ic} />, label: "Abonnements" }] : []),
        { v: "support", icon: <MessageCircle className={ic} />, label: "Messages" },
        { v: "commander", icon: <Plus className={ic} />, label: "Demander un devis" },
        { v: "compte", icon: <UserIcon className={ic} />, label: "Mon compte" },
      ];

  // Le nombre affiché devant chaque rubrique = ses notifications non lues.
  for (const it of nav) it.n = notif.unread[it.v] || 0;

  /** Factures encore valables : les annulées ne comptent dans aucun total. */
  const live = data.invoices.filter((i) => i.status !== "annulee");
  const invoiceBadge = (i: Invoice) =>
    i.status === "annulee" ? <Badge tone="mut">Annulée</Badge>
      : i.status === "payee" ? <Badge tone="ok">Payée</Badge>
      : pendingOf(i).length > 0 ? <Badge tone="warn">{isTeam ? "À vérifier" : "En vérification"}</Badge>
      : onlineNow(i) ? <Badge tone="info">Paiement en cours</Badge>
      : i.due < T ? <Badge tone="err">En retard</Badge>
      : i.paid > 0 ? <Badge tone="info">Payée en partie</Badge>
      : <Badge tone="warn">{isTeam ? "En attente de paiement" : "À payer"}</Badge>;
  /** Demande envoyée sur le téléphone du client il y a moins de 5 minutes, pas encore validée. */
  const onlineNow = (i: Invoice) => i.payments.some((p) => p.status === "en_attente" && p.channel === "saspay" && Date.now() - Date.parse(p.created_at) < 5 * 60e3);
  /** Le devis de ce projet est signé, mais son acompte n'est pas encore entièrement reçu. */
  const awaitsDeposit = (p: Project) => {
    const q = data.quotes.find((x) => x.project_id === p.id);
    const i = q && data.invoices.find((x) => x.quote_id === q.id && x.kind !== "solde");
    return Boolean(i && i.status !== "payee");
  };
  const depositOff = (p: Project) => {
    const q = data.quotes.find((x) => x.project_id === p.id);
    return Boolean(q && data.invoices.some((x) => x.quote_id === q.id && x.kind !== "solde" && x.status === "annulee"));
  };
  /** Où en est le solde du devis de ce projet, une fois en ligne : pas encore facturé, facturé mais pas reçu, ou rien à signaler. */
  const balanceState = (p: Project): "a_facturer" | "a_payer" | null => {
    const q = data.quotes.find((x) => x.project_id === p.id && x.status === "signe");
    if (!q || p.stage < STAGES.indexOf("Mise en ligne") || quotePlan(q.lines).balance <= 0) return null;
    const i = data.invoices.find((x) => x.quote_id === q.id && x.kind === "solde");
    return !i ? "a_facturer" : i.status === "a_payer" ? "a_payer" : null;
  };
  /** Abonnement que l'équipe doit démarrer ou débloquer elle-même : en pause, ou signé avant la facturation automatique. */
  const subToHandle = (s: Subscription) => {
    if (s.status === "pause") return true;
    if (s.status !== "attente") return false;
    const p = data.projects.find((x) => x.id === s.project_id);
    return p ? p.stage >= STAGES.indexOf("Mise en ligne") : data.invoices.some((i) => i.quote_id === s.quote_id && i.status === "payee");
  };
  const pendingOf = (i: Invoice) => i.payments.filter((p) => p.status === "en_attente" && p.channel === "manuel");

  /* ----- Vues ----- */
  function clientDash() {
    const qs = data!.quotes.filter((q) => q.status === "a_signer" && !quoteExpired(q));
    const inv = data!.invoices.filter((i) => i.status === "a_payer");
    const dels = data!.projects.flatMap((p) => p.deliverables.filter((d) => d.status === "a_valider").map((d) => ({ p, d })));
    const p = data!.projects.find((x) => x.stage < STAGES.length - 1) || data!.projects[0];
    const events = data!.projects.flatMap((x) => x.project_events.map((e) => ({ d: e.created_at, t: e.body, sub: x.name }))).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 6);
    const todos = [
      ...dels.map(({ p, d }) => <Todo key={d.id} tone="v" icon={<Eye className="h-5 w-5" />} title={`À valider : ${d.name}`} sub={`Déposé le ${fdate(d.created_at)}`} action={<button className={`btn-violet ${SM}`} onClick={() => go(`projet:${p.id}`)}>Voir</button>} />),
      ...qs.map((q) => <Todo key={q.id} tone="o" icon={<FileText className="h-5 w-5" />} title={`Devis ${q.number} à signer`} sub={q.lines.map((l) => l.name).join(", ")} action={<button className={`btn-violet ${SM}`} onClick={() => setModal({ k: "sign", id: q.id })}>Signer</button>} />),
      ...inv.map((i) => <Todo key={i.id} tone="o" icon={<CreditCard className="h-5 w-5" />} title={i.label} sub={`${i.paid > 0 ? `Reste ${fcfa(leftOf(i))}` : fcfa(i.amount)} · avant le ${fdate(i.due)}`} action={<button className={`btn-spark ${SM}`} onClick={() => setModal({ k: "howpay", id: i.id })}>Payer</button>} />),
    ];
    const isNew = !data!.projects.length && !data!.quotes.length;
    return (
      <>
        {isNew && (
          <div className="es-pop mb-5 rounded-2xl bg-violet p-6 text-white">
            <h3 className="font-display text-lg font-bold !text-white">Bienvenue{me!.full_name ? `, ${me!.full_name.split(" ")[0]}` : ""} !</h3>
            <p className="mt-1.5 max-w-xl text-[15px] text-white/80">Votre espace est prêt. Composez votre projet pour recevoir un devis, ou écrivez-nous si vous préférez en parler d&apos;abord.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn-spark" onClick={() => go("commander")}>Composer mon projet <ArrowRight className="h-4 w-4" /></button>
              <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="btn-ghost-dark"><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>
            </div>
          </div>
        )}
        <div className="grid gap-3 @lg:grid-cols-2 @5xl:grid-cols-4">
          <Kpi accent label="Projet en cours" value={p ? `${Math.round((p.stage / (STAGES.length - 1)) * 100)} %` : "Aucun"} sub={p ? STAGES[p.stage] : "Démarre à la signature"} />
          <Kpi label="À payer" value={fcfa(leftSum(inv))} sub={`${inv.length} facture${inv.length > 1 ? "s" : ""}`} />
          <Kpi label="Devis à signer" value={qs.length} sub="Signature en ligne" />
          <Kpi label="Déjà réglé" value={fcfa(paidOf(data!.invoices))} />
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
                <Progress value={Math.round((p.stage / (STAGES.length - 1)) * 100)} />
                <Stages stage={p.stage} />
                {p.eta && <div className="mt-5 flex justify-between text-sm"><span className="text-nuit/55">Livraison prévue</span><b>{fdate(p.eta)}</b></div>}
              </>
            ) : <Empty>Votre projet apparaîtra ici dès la signature du devis.</Empty>}
          </Card>
        </div>
        {events.length > 0 && <Card className="mt-5"><CardHead title="Ce qui s'est passé récemment" /><Timeline events={events} /></Card>}
      </>
    );
  }

  /** Colonne de droite : tendance des paiements, prochaine échéance, puis demandes du site (équipe) ou avancement (client). */
  function widgets(): WidgetsData {
    const items = data!.invoices.flatMap((i) => i.payments.filter((p) => p.status === "verifie").map((p) => ({ d: p.verified_at || p.created_at, n: p.amount })));
    const i = live.filter((x) => x.status !== "payee").sort((a, b) => a.due.localeCompare(b.due))[0];
    const p = data!.projects[0];
    return {
      fmt: fcfa,
      money: { title: isTeam ? "Argent reçu par mois" : "Vos paiements", items },
      next: {
        title: isTeam ? "Prochain paiement attendu" : "Prochaine échéance",
        value: i ? fcfa(leftOf(i)) : "Aucun",
        sub: i ? `${isTeam ? `${label(i.client_id)} · ` : ""}${i.due < T ? "en retard depuis" : "avant"} le ${fdate(i.due)}` : "Tout est payé",
        action: i ? (isTeam ? { label: "Voir les factures", run: () => go("factures") } : { label: "Payer cette facture", run: () => setModal({ k: "howpay", id: i.id }) }) : undefined,
      },
      leads: isTeam ? data!.leads.filter((l) => !l.deleted_at).map((l) => ({ d: l.created_at, n: 1 })) : undefined,
      project: p ? { name: p.name, pct: Math.round((p.stage / (STAGES.length - 1)) * 100) } : null,
    };
  }

  function teamDash() {
    const billed = sumOf(live);
    const cashed = paidOf(data!.invoices);
    const late = data!.invoices.filter((i) => i.status === "a_payer" && i.due < T);
    const deposits = data!.invoices.filter((i) => pendingOf(i).length > 0);
    const toPrepare = data!.quotes.filter((q) => q.status === "demande");
    const newLeads = data!.leads.filter((l) => l.status === "nouveau" && !l.deleted_at);
    const waiting = data!.tickets.filter((t) => t.status === "ouvert" && !t.messages.at(-1)?.from_team);
    const unpaid = live.filter((i) => i.status !== "payee").sort((a, b) => a.due.localeCompare(b.due));
    const open = data!.projects.filter((p) => p.stage < STAGES.length - 1);
    const held = open.filter(awaitsDeposit).length;
    const subs = data!.subscriptions.filter(subToHandle);
    const nothing = !subs.length && !late.length && !deposits.length && !toPrepare.length && !newLeads.length && !waiting.length;
    return (
      <>
        {data!.testKey && <p role="alert" className="mb-4 rounded-xl bg-spark/15 px-4 py-3 text-sm"><b>Paiement en ligne désactivé :</b> la clé SasPay installée est une clé de test. Remplacez-la par votre clé réelle (sk_live_…) dans Hostinger.</p>}
        <div className="grid gap-3 @lg:grid-cols-2 @5xl:grid-cols-4">
          <Kpi accent label="Facturé" value={fcfa(billed)} sub={`${live.length} facture${live.length > 1 ? "s" : ""}, payées ou non`} />
          <Kpi label="Argent reçu" value={fcfa(cashed)} sub={cashed ? `Confirmé${billed ? ` · ${Math.round((cashed / billed) * 100)} % du facturé` : ""}` : "Aucun paiement confirmé"} />
          <Kpi label="Reste à recevoir" value={fcfa(leftSum(unpaid))} sub={late.length ? `${late.length} en retard` : unpaid.length ? `${unpaid.length} en attente, aucun retard` : "Tout est payé"} />
          <Kpi label="Projets en cours" value={open.length - held} sub={held ? `+ ${held} en attente d'acompte` : `${data!.profiles.filter((p) => p.role === "client" && !p.deleted_at).length} client(s)`} />
        </div>
        <Card className="mt-5">
          <CardHead title="À traiter" />
          <div className="space-y-2.5">
            {newLeads.map((l) => <Todo key={l.id} tone="g" icon={<Inbox className="h-5 w-5" />} title={`Demande du site : ${l.name}`} sub={`${l.project_type || "Projet"} · ${fdate(l.created_at)}`} action={<button className={`btn-ghost ${SM}`} onClick={() => go("demandes")}>Voir</button>} />)}
            {toPrepare.map((q) => <Todo key={q.id} tone="v" icon={<FileText className="h-5 w-5" />} title={`Devis ${q.number} demandé par ${label(q.client_id)}`} sub={q.lines.map((l) => l.name).join(", ")} action={<button className={`btn-violet ${SM}`} onClick={() => setModal({ k: "quote", id: q.id })}>Vérifier</button>} />)}
            {waiting.map((t) => <Todo key={t.id} tone="v" icon={<MessageCircle className="h-5 w-5" />} title={`Message de ${label(t.client_id)}`} sub={t.subject} action={<button className={`btn-ghost ${SM}`} onClick={() => { setTicketSel(t.id); go("support"); }}>Répondre</button>} />)}
            {deposits.map((i) => <Todo key={`d${i.id}`} tone="v" icon={<Receipt className="h-5 w-5" />} title={`Paiement à vérifier, non confirmé · ${i.number}`} sub={`${label(i.client_id)} · ${fcfa(pendingOf(i).reduce((n, p) => n + p.amount, 0))}`} action={<button className={`btn-violet ${SM}`} onClick={() => setModal({ k: "payments", id: i.id })}>Vérifier</button>} />)}
            {subs.map((s) => <Todo key={s.id} tone="o" icon={<Repeat className="h-5 w-5" />} title={s.status === "pause" ? `Abonnement en pause · ${label(s.client_id)}` : `Abonnement à démarrer · ${label(s.client_id)}`} sub={`${s.label} · ${fcfa(s.amount)} / mois`} action={<button className={`btn-ghost ${SM}`} onClick={() => go("abonnements")}>Voir</button>} />)}
            {late.map((i) => <Todo key={i.id} tone="o" icon={<Receipt className="h-5 w-5" />} title={`${i.number} en retard`} sub={`${label(i.client_id)} · reste ${fcfa(leftOf(i))} · rien à confirmer tant que le client n'a pas payé`} action={<button className={`btn-ghost ${SM}`} onClick={() => go("factures")}>Voir</button>} />)}
            {nothing && <Empty>Rien à faire pour le moment.</Empty>}
          </div>
        </Card>
        {unpaid.length > 0 && (
          <Card className="mt-5">
            <CardHead title="Paiements attendus" right={<button className={`btn-ghost ${SM}`} onClick={() => go("factures")}>Toutes les factures</button>} />
            <ul className="divide-y divide-violet-100">
              {unpaid.slice(0, 6).map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-3">
                  <span className="min-w-[10rem] flex-1"><b className="block text-sm">{label(i.client_id)}</b><span className="text-[13px] text-nuit/55">{i.number} · {i.label} · avant le {fdate(i.due)}</span></span>
                  <b className="whitespace-nowrap font-display text-sm">{fcfa(leftOf(i))}</b>
                  {invoiceBadge(i)}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </>
    );
  }

  function projectsView() {
    const ps = data!.projects;
    if (isTeam) {
      const shown = stageFilter === null ? ps : ps.filter((p) => p.stage === stageFilter);
      const last = STAGES.length - 1;
      return (
        <div className="space-y-5">
          {/* Suivi des étapes : une pastille par étape, reliées par une ligne */}
          <div className="rounded-2xl bg-white p-4 ring-1 ring-violet-100 sm:p-6">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="font-display text-[11px] font-bold uppercase tracking-wider text-nuit/50">Avancement des projets</p>
                <p className="mt-1 font-display text-lg font-bold text-nuit">
                  {ps.filter((p) => p.stage < last && !awaitsDeposit(p)).length} en cours
                  {ps.some((p) => p.stage < last && awaitsDeposit(p)) && <><span className="mx-2 text-nuit/20">·</span><span className="text-[#8a5300]">{ps.filter((p) => p.stage < last && awaitsDeposit(p)).length} en attente d&apos;acompte</span></>}
                  <span className="mx-2 text-nuit/20">·</span>
                  <span className="text-emerald-700">{ps.filter((p) => p.stage >= last).length} livré{ps.filter((p) => p.stage >= last).length > 1 ? "s" : ""}</span>
                </p>
              </div>
              {stageFilter !== null && (
                <button type="button" onClick={() => setStageFilter(null)} className="inline-flex items-center gap-1.5 rounded-full bg-lavande px-3 py-1.5 text-[13px] font-semibold text-violet hover:bg-violet-100">
                  {STAGES[stageFilter]} <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <ol className="relative grid grid-cols-6">
              <span aria-hidden className="absolute left-[8.33%] right-[8.33%] top-[18px] h-0.5 rounded-full bg-violet-100" />
              {STAGES.map((st, i) => {
                const n = ps.filter((p) => p.stage === i).length;
                const on = stageFilter === i;
                return (
                  <li key={st} className="relative flex flex-col items-center text-center">
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={`${st} : ${n} projet${n > 1 ? "s" : ""}`}
                      onClick={() => setStageFilter(on ? null : i)}
                      className={`relative flex h-9 w-9 items-center justify-center rounded-full font-display text-sm font-extrabold transition-all hover:scale-110 ${
                        on ? "bg-spark text-nuit ring-4 ring-spark/25" : n ? "bg-violet text-white ring-4 ring-violet/15" : "bg-white text-nuit/35 ring-2 ring-violet-100"
                      }`}
                    >
                      {n}
                    </button>
                    <span className={`mt-2 px-0.5 text-[10.5px] font-semibold leading-tight [overflow-wrap:anywhere] hyphens-auto sm:text-xs ${on ? "text-nuit" : n ? "text-violet" : "text-nuit/45"}`}>{st}</span>
                  </li>
                );
              })}
            </ol>
          </div>

          {shown.length ? (
            <div className="grid gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
              {shown.map((p) => {
                const pct = Math.round((p.stage / last) * 100);
                return (
                  <div key={p.id} className="es-pop flex flex-col rounded-2xl bg-white p-4 ring-1 ring-violet-100 transition-shadow hover:shadow-lg hover:shadow-violet/10">
                    <div className="flex items-start justify-between gap-3">
                      <button className="min-w-0 text-left" onClick={() => go(`projet:${p.id}`)}>
                        <b className="block truncate font-display text-[15px] text-violet hover:underline">{p.name.split(" · ")[0]}</b>
                        <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-nuit/60">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-spark/20 text-[9px] font-extrabold text-[#8a5300]">{initials(label(p.client_id))}</span>
                          <span className="truncate">{label(p.client_id)}</span>
                        </span>
                        {awaitsDeposit(p) && <span className="mt-2 block"><Badge tone="warn">Acompte non reçu</Badge></span>}
                      </button>
                      {p.stage >= last ? <Badge tone="ok">{STAGES[p.stage]}</Badge> : <Badge tone="info">{STAGES[p.stage]}</Badge>}
                    </div>
                    <div className="mt-4">
                      <div className="mb-1.5 flex justify-between text-[11.5px] text-nuit/50"><span>Étape {p.stage + 1} sur {STAGES.length}</span><span className="font-semibold text-violet">{pct} %</span></div>
                      <Progress value={pct} />
                    </div>
                    <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-nuit/55"><Clock className="h-3.5 w-3.5" />{p.eta ? <>Livraison prévue le {fdate(p.eta)}</> : <>{awaitsDeposit(p) ? "Devis signé" : "Démarré"} le {fdate(p.start_date)}</>}</p>
                    <div className="mt-4 flex gap-2 border-t border-violet-100 pt-3">
                      <button aria-label="Revenir à l'étape précédente" title="Étape précédente" disabled={busy || p.stage === 0} onClick={() => moveStage(p, -1)} className="flex h-9 w-9 items-center justify-center rounded-lg ring-1 ring-violet-100 hover:bg-lavande disabled:opacity-30"><ArrowLeft className="h-4 w-4" /></button>
                      <button disabled={busy || p.stage >= last} onClick={() => moveStage(p, 1)} className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-violet text-[13px] font-semibold text-white transition-colors hover:bg-spark hover:text-nuit disabled:bg-lavande disabled:text-nuit/40">
                        {p.stage >= last ? "Projet terminé" : <>Passer à « {STAGES[p.stage + 1]} » <ArrowRight className="h-3.5 w-3.5" /></>}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-violet-100 bg-white/60 px-6 py-12 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lavande text-violet"><Folder className="h-6 w-6" /></span>
              {stageFilter === null ? (
                <>
                  <h3 className="mt-4 font-display text-lg font-bold">Aucun projet pour l&apos;instant</h3>
                  <p className="mt-1.5 max-w-sm text-[14px] text-nuit/60">Un projet est créé automatiquement dès qu&apos;un client signe un devis. Il apparaîtra ici, à l&apos;étape « Cadrage ».</p>
                  <button type="button" onClick={() => go("devis")} className={`btn-violet mt-5 ${SM}`}><FileText className="h-4 w-4" /> Voir les devis</button>
                </>
              ) : (
                <>
                  <h3 className="mt-4 font-display text-lg font-bold">Aucun projet à l&apos;étape « {STAGES[stageFilter]} »</h3>
                  <button type="button" onClick={() => setStageFilter(null)} className="mt-3 text-sm font-semibold text-violet hover:underline">Voir tous les projets</button>
                </>
              )}
            </div>
          )}
        </div>
      );
    }
    return ps.length ? (
      <div className="grid gap-4 @2xl:grid-cols-2">
        {ps.map((p) => (
          <button key={p.id} onClick={() => go(`projet:${p.id}`)} className="es-pop rounded-2xl bg-white p-5 text-left ring-1 ring-violet-100 transition-all hover:-translate-y-0.5 hover:ring-violet">
            <div className="mb-3 flex items-start justify-between gap-3">
              <h3 className="font-display font-bold">{p.name}</h3>
              {p.stage >= STAGES.length - 1 ? <Badge tone="ok">Livré, en suivi</Badge> : <Badge tone="info">{STAGES[p.stage]}</Badge>}
            </div>
            <Progress value={Math.round((p.stage / (STAGES.length - 1)) * 100)} />
            <div className="mt-3 flex justify-between text-[13px] text-nuit/55"><span>{awaitsDeposit(p) ? "Devis signé" : "Démarré"} le {fdate(p.start_date)}</span>{p.eta && <span>Livraison {fdate(p.eta)}</span>}</div>
            {p.deliverables.some((d) => d.status === "a_valider") && <div className="mt-3"><Badge tone="warn">Une maquette attend votre avis</Badge></div>}
          </button>
        ))}
      </div>
    ) : <Card><Empty>Pas encore de projet. Il apparaît dès qu&apos;un devis est signé, et démarre à la réception de l&apos;acompte.</Empty></Card>;
  }

  function projectDetail(id: string) {
    const p = data!.projects.find((x) => x.id === id);
    if (!p) return projectsView();
    return (
      <div className="grid gap-5 [&>*]:min-w-0 @5xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <Card>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold">{p.name}</h3>
                <p className="text-[13px] text-nuit/55">{isTeam ? `${label(p.client_id)} · ` : ""}{awaitsDeposit(p) ? "Devis signé" : "Démarré"} le {fdate(p.start_date)}{p.eta ? ` · livraison prévue le ${fdate(p.eta)}` : ""}</p>
              </div>
              <b className="font-display text-2xl text-violet">{Math.round((p.stage / (STAGES.length - 1)) * 100)} %</b>
            </div>
            <Progress value={Math.round((p.stage / (STAGES.length - 1)) * 100)} />
            <Stages stage={p.stage} />
            {awaitsDeposit(p) && <p className="mt-5 rounded-xl bg-spark/15 px-4 py-3 text-[13px]">{depositOff(p) ? <><b>Facture d&apos;acompte annulée.</b> {isTeam ? "Le projet est bloqué. Pour le relancer, réactivez la facture dans « Factures »." : "Le projet est en attente. Écrivez-nous pour en parler."}</> : isTeam ? <><b>Acompte non reçu.</b> Le devis est signé, mais le client n&apos;a pas encore payé. Le projet pourra avancer dès que son paiement sera confirmé.</> : <><b>Votre projet démarre dès réception de l&apos;acompte.</b> Vous pouvez le payer dans « Factures ».</>}</p>}
            {balanceState(p) === "a_payer" && <p className="mt-5 rounded-xl bg-spark/15 px-4 py-3 text-[13px]">{isTeam ? <><b>Solde non reçu.</b> La facture est envoyée, le client ne l&apos;a pas encore réglée en entier.</> : <><b>Il reste le solde à régler.</b> Vous pouvez le payer dans « Factures ».</>}</p>}
            {isTeam && balanceState(p) === "a_facturer" && (
              <div className="mt-5 rounded-xl bg-spark/15 px-4 py-3 text-[13px]">
                <p><b>Aucune facture de solde n&apos;est reliée à ce projet.</b> Si vous l&apos;avez déjà facturé à la main, ne faites rien.</p>
                <button className={`btn-violet mt-2.5 ${SM}`} disabled={busy} onClick={() => run(() => act("project.balance", { id: p.id }), "Facture de solde envoyée au client")}><Receipt className="h-4 w-4" /> Facturer le solde</button>
              </div>
            )}
            {isTeam && (
              <div className="mt-5 flex flex-wrap gap-2">
                <button className={`btn-ghost ${SM}`} disabled={busy || p.stage === 0} onClick={() => moveStage(p, -1)}>← Étape précédente</button>
                <button className={`btn-violet ${SM}`} disabled={busy || p.stage >= STAGES.length - 1 || awaitsDeposit(p)} onClick={() => moveStage(p, 1)}>Passer à « {STAGES[Math.min(p.stage + 1, STAGES.length - 1)]} »</button>
                <button className={`btn-ghost ${SM}`} onClick={() => setModal({ k: "note", pid: p.id })}><Plus className="h-4 w-4" /> Ajouter une nouvelle</button>
              </div>
            )}
          </Card>
          <Card>
            <CardHead
              title="Maquettes et versions de test"
              right={isTeam
                ? <button className={`btn-ghost ${SM}`} onClick={() => setModal({ k: "deliver", pid: p.id })}><Plus className="h-4 w-4" /> Déposer</button>
                : <span className="text-[13px] text-nuit/55">{p.mods_left} série{p.mods_left > 1 ? "s" : ""} de modifications restante{p.mods_left > 1 ? "s" : ""}</span>}
            />
            {p.deliverables.length ? (
              <div className="space-y-2.5">
                {p.deliverables.slice().reverse().map((d) => (
                  <div key={d.id} className="es-pop flex flex-wrap items-center gap-3.5 rounded-xl p-3 ring-1 ring-violet-100">
                    <span className="h-10 w-14 shrink-0 rounded-lg bg-gradient-to-br from-violet-100 to-spark/30" />
                    <div className="min-w-[12rem] flex-1">
                      <b className="block text-sm">{d.name}</b>
                      <span className="text-[13px] text-nuit/55">Déposé le {fdate(d.created_at)}{d.note ? ` · « ${d.note} »` : ""}</span>
                      {safeUrl(d.url) && <a href={safeUrl(d.url)} target="_blank" rel="noopener noreferrer" className="ml-2 inline-flex items-center gap-1 text-[13px] font-semibold text-violet hover:underline">Ouvrir <ExternalLink className="h-3 w-3" /></a>}
                    </div>
                    {d.status === "valide" ? <Badge tone="ok">Validé</Badge>
                      : d.status === "modifs" ? <Badge tone="warn">Modifications demandées</Badge>
                      : isTeam ? <Badge tone="info">En attente du client</Badge>
                      : (
                        <div className="flex gap-2">
                          <button className={`btn-ghost ${SM}`} disabled={busy || p.mods_left <= 0} onClick={() => setModal({ k: "modifs", id: d.id })}>Demander des changements</button>
                          <button className={`btn-violet ${SM}`} disabled={busy} onClick={() => run(() => act("deliverable.validate", { id: d.id }),"Merci ! L'équipe est prévenue.")}><Check className="h-4 w-4" /> Valider</button>
                        </div>
                      )}
                  </div>
                ))}
              </div>
            ) : <Empty>Les maquettes et les versions de test apparaîtront ici.</Empty>}
          </Card>
        </div>
        <div className="space-y-5">
          <Card><CardHead title="Historique" /><Timeline events={p.project_events.slice().reverse().map((e) => ({ d: e.created_at, t: e.body }))} /></Card>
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

  function quotesView(clientId?: string) {
    const all = data!.quotes.filter((q) => !clientId || q.client_id === clientId);
    const full = !clientId; // page Devis complète (et non la liste dans la fiche d'un client)
    const qs = full && quoteFilter !== "tous" ? all.filter((q) => q.status === quoteFilter) : all;
    const sum = (st: Quote["status"]) => all.filter((q) => q.status === st).reduce((n, q) => n + linesTotals(q.lines).once, 0);
    const count = (st: Quote["status"]) => all.filter((q) => q.status === st).length;
    const decided = count("signe") + count("refuse");

    const table = (
      <Table head={isTeam ? ["Devis", "Client", "Services", "Montant", "Progression", ""] : ["Devis", "Services", "Montant", "Progression", ""]} empty={!qs.length} emptyText={quoteFilter === "tous" ? "Aucun devis pour le moment." : "Aucun devis avec ce statut."}>
        {qs.map((q) => {
          const t = linesTotals(q.lines);
          const more = q.lines.length - 2;
          return (
            <tr key={q.id}>
              <td className="whitespace-nowrap">
                <b className="block font-mono text-[13px] text-nuit">{q.number}</b>
                <span className="text-xs text-nuit/50">{fdate(q.created_at)}</span>
              </td>
              {isTeam && (
                <td className="max-w-[180px]">
                  <span className="flex items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-spark/20 text-[10px] font-extrabold text-[#8a5300]">{initials(label(q.client_id))}</span>
                    <span className="truncate text-[13.5px] font-semibold text-nuit">{label(q.client_id)}</span>
                  </span>
                </td>
              )}
              <td>
                <div className="flex flex-wrap gap-1.5">
                  {q.lines.slice(0, 2).map((l, k) => <span key={k} className="max-w-[200px] truncate rounded-md bg-lavande px-2 py-0.5 text-xs font-medium text-violet">{l.name}</span>)}
                  {more > 0 && <span title={q.lines.slice(2).map((l) => l.name).join(", ")} className="rounded-md bg-violet-100/60 px-2 py-0.5 text-xs font-semibold text-violet">+{more}</span>}
                </div>
              </td>
              <td className="whitespace-nowrap text-right">
                <b className="font-display text-[15px] text-nuit">{fcfa(t.once)}</b>
                {t.month > 0 && <div className="text-xs text-nuit/50">+ {fcfa(t.month)} / mois</div>}
              </td>
              <td><QuoteSteps status={q.status} team={isTeam} />{quoteExpired(q) && <span className="mt-1.5 block"><Badge tone="err">Expiré</Badge></span>}</td>
              <td>
                <div className="flex items-center justify-end gap-2">
                  <button className={`${isTeam && q.status === "demande" ? "btn-violet" : "btn-ghost"} ${SM} whitespace-nowrap`} onClick={() => setModal({ k: "quote", id: q.id })}>
                    {isTeam && q.status === "demande" ? "Préparer" : <><Eye className="h-4 w-4" /> Voir</>}
                  </button>
                  {!isTeam && q.status === "a_signer" && !quoteExpired(q) && <button className={`btn-violet ${SM}`} onClick={() => setModal({ k: "sign", id: q.id })}>Signer</button>}
                </div>
              </td>
            </tr>
          );
        })}
      </Table>
    );
    if (!full) return table;

    return (
      <div className="space-y-5">
        {/* Progression des devis : demande, envoi, signature */}
        <div className="rounded-2xl bg-white p-4 ring-1 ring-violet-100 sm:p-5">
          <ol className="grid gap-3 @2xl:grid-cols-3 @2xl:gap-0">
            {([
              ["demande", isTeam ? "Demandes à préparer" : "Demandes en préparation", count("demande") ? `${count("demande")} en attente` : "Rien en attente"],
              ["a_signer", "Envoyés, à signer", fcfa(sum("a_signer"))],
              ["signe", "Signés", fcfa(sum("signe"))],
            ] as const).map(([st, l, sub], i) => {
              const on = quoteFilter === st;
              const n = count(st);
              return (
                <li key={st} className="relative @2xl:px-2 first:@2xl:pl-0 last:@2xl:pr-0">
                  {i > 0 && <span aria-hidden className="absolute -left-1.5 top-1/2 z-10 hidden h-3 w-3 -translate-y-1/2 rotate-45 border-r-2 border-t-2 border-violet-200 @2xl:block" />}
                  <button type="button" aria-pressed={on} onClick={() => setQuoteFilter(on ? "tous" : st)}
                    className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition-all ${on ? "bg-violet text-white shadow-lg shadow-violet/20" : "bg-lavande/60 hover:bg-lavande"}`}>
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-lg font-extrabold ${on ? "bg-white text-violet" : n ? "bg-violet text-white" : "bg-white text-nuit/30 ring-1 ring-violet-100"}`}>{n}</span>
                    <span className="min-w-0">
                      <span className={`block text-[11px] font-bold uppercase tracking-wider ${on ? "text-white/70" : "text-nuit/50"}`}>{i + 1}. {l}</span>
                      <span className={`block truncate font-display text-[15px] font-bold ${on ? "text-white" : "text-nuit"}`}>{sub}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="mt-4 border-t border-violet-100 pt-4">
            <div className="mb-1.5 flex flex-wrap justify-between gap-2 text-xs text-nuit/55">
              <span>Taux de signature : <b className="text-violet">{decided ? `${Math.round((count("signe") / decided) * 100)} %` : "—"}</b>{decided ? ` (${count("signe")} signé${count("signe") > 1 ? "s" : ""} sur ${decided})` : ""}</span>
              <span className="flex items-center gap-3">
                <button type="button" onClick={() => setQuoteFilter(quoteFilter === "refuse" ? "tous" : "refuse")} className={`font-semibold hover:underline ${quoteFilter === "refuse" ? "text-violet" : ""}`}>{count("refuse")} refusé{count("refuse") > 1 ? "s" : ""}</button>
                {quoteFilter !== "tous" && <button type="button" onClick={() => setQuoteFilter("tous")} className="font-semibold text-violet hover:underline">Voir tous les devis ({all.length})</button>}
              </span>
            </div>
            <div className="flex h-2 overflow-hidden rounded-full bg-lavande">
              {all.length > 0 && (["signe", "a_signer", "demande", "refuse"] as const).map((st) => (
                <span key={st} title={st} style={{ width: `${(count(st) / all.length) * 100}%` }} className={st === "signe" ? "bg-emerald-500" : st === "a_signer" ? "bg-spark" : st === "demande" ? "bg-violet" : "bg-nuit/20"} />
              ))}
            </div>
          </div>
        </div>

        {!isTeam && <div className="flex justify-end"><button type="button" onClick={() => go("commander")} className={`btn-violet ${SM}`}><Plus className="h-4 w-4" /> Demander un devis</button></div>}

        {table}
      </div>
    );
  }

  function invoicesView(clientId?: string) {
    const inv = data!.invoices.filter((i) => !clientId || i.client_id === clientId);
    const toCheck = inv.flatMap(pendingOf);
    return (
      <>
        {!isTeam && (
          <div className="mb-5 grid gap-3 @2xl:grid-cols-3">
            <Kpi accent label="Reste à payer" value={fcfa(leftSum(inv))} />
            <Kpi label="Déjà réglé" value={fcfa(paidOf(inv))} />
            <Kpi label="Payez comme vous voulez" value={<span className="flex flex-wrap gap-1.5 pt-1">{ONLINE.map((o) => <img key={o.v} src={o.img} alt={o.v} width={o.w} height={160} className="h-7 w-auto rounded-md" />)}<span className="rounded-md bg-lavande px-2 py-1 font-display text-[11px] font-extrabold text-violet">Espèces</span></span>} />
          </div>
        )}
        {isTeam && toCheck.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-spark/15 px-4 py-3 text-sm">
            <span className="flex-1"><b>{toCheck.length} paiement{toCheck.length > 1 ? "s" : ""} à vérifier</b> : signalé{toCheck.length > 1 ? "s" : ""} par le client, <b>pas encore compté</b> comme payé. Confirmez seulement si l&apos;argent est arrivé.</span>
          </div>
        )}
        {isTeam && !clientId && <button className={`btn-violet mb-4 ${SM}`} onClick={() => setModal({ k: "invoice" })}><Plus className="h-4 w-4" /> Nouvelle facture</button>}
        <Table head={isTeam ? ["Facture", "Client", "Montant", "Argent reçu", "Statut", ""] : ["Facture", "Montant", "Réglé", "Statut", ""]} empty={!inv.length}>
          {inv.map((i) => {
            const left = leftOf(i);
            const pct = i.amount ? Math.min(100, Math.round((i.paid / i.amount) * 100)) : 0;
            const pend = pendingOf(i);
            const ok = i.payments.filter((p) => p.status === "verifie");
            const off = i.status === "annulee";
            return (
              <tr key={i.id}>
                <td className="min-w-[180px]">
                  <b className="block font-mono text-[13px] text-nuit">{i.number}</b>
                  <span className="block text-[13px] text-nuit/70">{i.label}</span>
                  <span className="text-xs text-nuit/45">{off ? <>Annulée le {fdate(i.cancelled_at!)}{i.cancel_reason && <> · {i.cancel_reason}</>}</> : <>À payer avant le {fdate(i.due)}</>}</span>
                </td>
                {isTeam && <td className="max-w-[160px] truncate">{label(i.client_id)}</td>}
                <td className="whitespace-nowrap text-right"><b className={`font-display ${off ? "line-through opacity-60" : ""}`}>{fcfa(i.amount)}</b></td>
                <td className="min-w-[150px]">
                  <div className="h-2 overflow-hidden rounded-full bg-lavande"><div className={`h-full rounded-full ${i.status === "payee" ? "bg-emerald-500" : "bg-violet"}`} style={{ width: `${pct}%` }} /></div>
                  <div className="mt-1 text-xs text-nuit/60">{i.paid > 0 ? `${fcfa(i.paid)} reçu` : off ? "Rien à payer" : isTeam ? "Rien reçu" : "Rien payé"}{left > 0 && <> · <b className="text-nuit">reste {fcfa(left)}</b></>}</div>
                </td>
                <td>
                  {invoiceBadge(i)}
                  {i.paid > (off ? 0 : i.amount) && <div className="mt-1 text-xs font-semibold text-red-700">Trop-perçu : {fcfa(i.paid - (off ? 0 : i.amount))}</div>}
                  {pend.length > 0 && <div className="mt-1 text-xs font-semibold text-[#8a5300]">{fcfa(sumOf(pend))} signalé{pend.length > 1 ? "s" : ""}, non confirmé{pend.length > 1 ? "s" : ""}</div>}
                </td>
                <td>
                  <div className={isTeam ? "flex flex-col items-stretch gap-1.5" : "flex items-center justify-end gap-2"}>
                    {(ok.length > 0 || pend.length > 0) && (
                      <button className={`btn-ghost ${SM} whitespace-nowrap`} onClick={() => setModal({ k: "payments", id: i.id })}>
                        <Receipt className="h-4 w-4" /> {isTeam && pend.length ? "Vérifier" : ok.length > 1 ? `Reçus (${ok.length})` : "Reçu"}
                      </button>
                    )}
                    {left > 0 && isTeam && <button className={`btn-ghost ${SM} whitespace-nowrap`} onClick={() => setModal({ k: "cash", id: i.id })}><Wallet className="h-4 w-4" /> Espèces reçues</button>}
                    {left > 0 && isTeam && !ok.length && !pend.length && !onlineNow(i) && <button className={`btn-ghost ${SM} whitespace-nowrap`} onClick={() => setModal({ k: "cancelinv", id: i.id })}><Ban className="h-4 w-4" /> Annuler</button>}
                    {off && isTeam && <button disabled={busy} className={`btn-ghost ${SM} whitespace-nowrap`} onClick={() => run(() => act("invoice.restore", { id: i.id }), "Facture réactivée, le client est prévenu")}><RotateCcw className="h-4 w-4" /> Réactiver</button>}
                    {left > 0 && !isTeam && <button className={`btn-spark ${SM} whitespace-nowrap`} onClick={() => setModal({ k: "howpay", id: i.id })}>Payer</button>}
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      </>
    );
  }

  function subsView() {
    const subs = data!.subscriptions;
    const active = subs.filter((s) => s.status === "actif");
    const next = active.map((s) => s.next_date || "").filter(Boolean).sort()[0];
    const unpaid = live.filter((i) => i.kind === "abonnement" && i.status !== "payee");
    const state = (s: Subscription) =>
      s.status === "actif" ? <>Prochaine facture le <b className="text-nuit">{fdate(s.next_date!)}</b></>
        : s.status === "pause" ? <>Plus rien n&apos;est facturé pour le moment</>
        : s.status === "arrete" ? <>{s.end_date! > T ? "Se termine" : "Terminé"} le {fdate(s.end_date!)}</>
        : subToHandle(s) ? <>{isTeam ? "Choisissez la date de la prochaine facture" : "Date de la prochaine facture à venir"}</>
        : <>{s.project_id ? "Commence à la mise en ligne du projet" : "Commence au paiement du premier mois"}</>;
    return (
      <>
        <div className="mb-5 grid gap-3 @2xl:grid-cols-3">
          <Kpi accent label={isTeam ? "Abonnements actifs" : "Par mois"} value={isTeam ? active.length : fcfa(sumOf(active))} sub={isTeam ? `${fcfa(sumOf(active))} par mois` : "Sans engagement"} />
          <Kpi label="Prochaine facture" value={next ? fdate(next) : "Aucune"} sub="Créée et envoyée automatiquement" />
          <Kpi label="Mensualités à payer" value={fcfa(leftSum(unpaid))} sub={`${unpaid.length} facture${unpaid.length > 1 ? "s" : ""}`} />
        </div>
        <Table head={isTeam ? ["Abonnement", "Client", "Par mois", "Statut", ""] : ["Abonnement", "Par mois", "Statut", ""]} empty={!subs.length} emptyText="Aucun abonnement. Il est créé à la signature d'un devis qui contient un service mensuel.">
          {subs.map((s) => (
            <tr key={s.id}>
              <td className="min-w-[180px]"><b className="block text-[14px] text-nuit">{s.label}</b>{s.start_date && <span className="text-xs text-nuit/50">Depuis le {fdate(s.start_date)}</span>}</td>
              {isTeam && <td className="max-w-[160px] truncate">{label(s.client_id)}</td>}
              <td className="whitespace-nowrap text-right"><b className="font-display">{fcfa(s.amount)}</b></td>
              <td>
                {s.status === "actif" ? <Badge tone="ok">Actif</Badge> : s.status === "pause" ? <Badge tone="err">En pause</Badge> : s.status === "arrete" ? <Badge tone="mut">Arrêté</Badge> : <Badge tone="warn">{isTeam && subToHandle(s) ? "À démarrer" : "Pas commencé"}</Badge>}
                <div className="mt-1 text-xs text-nuit/60">{state(s)}</div>
              </td>
              <td>
                <div className="flex items-center justify-end gap-2">
                  {isTeam && (s.status === "attente" || s.status === "pause") && <button className={`${subToHandle(s) ? "btn-violet" : "btn-ghost"} ${SM} whitespace-nowrap`} onClick={() => setModal({ k: "substart", id: s.id })}>{s.status === "pause" ? "Reprendre" : "Démarrer"}</button>}
                  {(s.status === "actif" || s.status === "pause" || (isTeam && s.status === "attente")) && <button className={`btn-ghost ${SM}`} onClick={() => setModal({ k: "substop", id: s.id })}>Arrêter</button>}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </>
    );
  }

  function supportView() {
    const ts = data!.tickets;
    const cur = ts.find((t) => t.id === ticketSel) || ts[0];
    return (
      <div className="grid gap-5 [&>*]:min-w-0 @3xl:grid-cols-[280px_1fr]">
        <Card className="!p-3">
          {!isTeam && <button className={`btn-violet mb-2 w-full ${SM}`} onClick={() => setModal({ k: "ticket" })}><Plus className="h-4 w-4" /> Nouveau message</button>}
          {ts.length ? ts.map((t) => (
            <button key={t.id} onClick={() => setTicketSel(t.id)} className={`block w-full rounded-xl px-3.5 py-3 text-left transition-colors ${cur?.id === t.id ? "bg-lavande" : "hover:bg-lavande/50"}`}>
              <b className="block text-sm">{t.subject}</b>
              <span className="mt-1 flex items-center justify-between gap-2 text-xs text-nuit/50">
                {isTeam ? label(t.client_id) : fdate(t.created_at)} {t.status === "ouvert" ? <Badge tone="info">En cours</Badge> : <Badge tone="ok">Réglé</Badge>}
              </span>
            </button>
          )) : <Empty>Aucun message pour l&apos;instant.</Empty>}
        </Card>
        <Card>
          {cur ? (
            <>
              <CardHead
                title={cur.subject}
                right={cur.status === "ouvert"
                  ? <button className={`btn-ghost ${SM}`} disabled={busy} onClick={() => run(() => act("ticket.resolve", { id: cur.id }))}>C&apos;est réglé</button>
                  : <Badge tone="ok">Réglé</Badge>}
              />
              <div className="flex max-h-96 flex-col gap-2.5 overflow-auto p-1">
                {cur.messages.map((m) => {
                  const mine = m.author_id === uid;
                  return (
                    <div key={m.id} className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${mine ? "self-end rounded-br-md bg-violet text-white" : "self-start rounded-bl-md bg-lavande"}`}>
                      {m.body}
                      <small className="mt-1 block text-[11px] opacity-65">{mine ? "Vous" : m.from_team ? "Équipe Euliorix" : label(m.author_id)} · {fdate(m.created_at)}</small>
                    </div>
                  );
                })}
              </div>
              <form className="mt-4 flex gap-2" onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                const body = String(new FormData(f).get("t")).trim();
                if (!body) return;
                const ok = await run(async () => {
                  return act("ticket.reply", { id: cur.id, body });
                });
                if (ok) f.reset();
              }}>
                <input name="t" required maxLength={3000} autoComplete="off" placeholder="Votre message…" className="field !py-2.5" />
                <button disabled={busy} className="btn-violet !px-4">Envoyer</button>
              </form>
            </>
          ) : <Empty>{isTeam ? "Les messages des clients apparaîtront ici." : "Une question ? Écrivez-nous, nous répondons ici et sur WhatsApp."}</Empty>}
        </Card>
      </div>
    );
  }

  function accountView() {
    return (
      <div className="grid gap-5 @3xl:grid-cols-2">
        <Card>
          <h3 className="mb-4 font-display font-bold">Vos informations</h3>
          <form className="space-y-3" onSubmit={(e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            run(() => act("profile.update", { full_name: d.full_name, company: d.company, phone: d.phone }),"Informations enregistrées");
          }}>
            {([["full_name", "Nom complet", me!.full_name], ["company", "Entreprise", me!.company], ["phone", "Téléphone (WhatsApp)", me!.phone]] as const).map(([k, l, v]) => (
              <label key={k} className="block text-sm font-semibold">{l}<input name={k} defaultValue={v} className="field mt-1.5" /></label>
            ))}
            <label className="block text-sm font-semibold">E-mail<input value={me!.email} disabled className="field mt-1.5 opacity-60" /></label>
            <button disabled={busy} className="btn-violet">Enregistrer</button>
          </form>
        </Card>
        <Card>
          <h3 className="mb-3 font-display font-bold">Comment vous prévenir</h3>
          {([["notif_wa", "Messages WhatsApp (maquettes, factures)"], ["notif_mail", "Récapitulatif par e-mail"]] as const).map(([k, l]) => (
            <label key={k} className="flex cursor-pointer items-center justify-between gap-4 py-2.5 text-[15px]">
              {l}
              <input type="checkbox" className="h-5 w-5 accent-violet" checked={me![k]} onChange={(e) => run(() => act("profile.notif", { key: k, value: e.target.checked }),"Préférence enregistrée")} />
            </label>
          ))}
        </Card>
      </div>
    );
  }

  function leadsView() {
    const trash = data!.leads.filter((l) => l.deleted_at);
    const inTrash = lTab === "corbeille";
    const list = inTrash ? trash : data!.leads.filter((l) => !l.deleted_at);
    const leadBtn = "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ring-violet-100 transition-colors";
    return (
      <>
        <div role="tablist" className="mb-4 flex w-full rounded-full bg-lavande p-1 sm:inline-flex sm:w-auto">
          {(["actives", "corbeille"] as const).map((t) => {
            const on = lTab === t;
            const count = t === "actives" ? data!.leads.length - trash.length : trash.length;
            return (
              <button key={t} role="tab" aria-selected={on} onClick={() => setLTab(t)} className={`inline-flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2 font-display text-sm font-semibold transition-colors sm:flex-none ${on ? "bg-violet text-white" : "text-violet hover:bg-white/70"}`}>
                {t === "actives" ? <Inbox className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                {t === "actives" ? "Demandes" : "Corbeille"}
                <span className={`rounded-full px-1.5 text-[11px] font-bold ${on ? "bg-white/20" : "bg-white"}`}>{count}</span>
              </button>
            );
          })}
        </div>
        {inTrash && trash.length > 0 && <p className="mb-3 text-[13px] text-nuit/55">Restaurez une demande à tout moment, ou supprimez-la définitivement.</p>}
        <Table head={["Contact", "Projet", "Message", "Statut", ""]} empty={!list.length} emptyText={inTrash ? "La corbeille est vide." : "Aucune demande reçue pour le moment."}>
          {list.map((l) => {
            const open = openLead === l.id;
            const type = l.project_type.replace(/\s*\(.*\)\s*$/, "");
            return (
              <tr key={l.id} className={`[&>td]:!align-top ${inTrash ? "opacity-75" : ""}`}>
                <td className="w-[180px] max-w-[180px]">
                  <b className="block truncate text-[14px] text-nuit">{l.name}</b>
                  {l.email && <a href={`mailto:${l.email}`} className="mt-1 flex items-center gap-1.5 truncate text-xs text-nuit/55 hover:text-violet"><Mail className="h-3 w-3 shrink-0" />{l.email}</a>}
                  {l.phone && <span className="mt-0.5 flex items-center gap-1.5 text-xs text-nuit/55"><Phone className="h-3 w-3 shrink-0" />{l.phone}</span>}
                </td>
                <td className="min-w-[190px]">
                  {type && <span title={l.project_type} className="inline-block whitespace-nowrap rounded-md bg-lavande px-2 py-0.5 text-xs font-semibold text-violet">{type}</span>}
                  {l.budget && <span className="mt-1.5 flex items-center gap-1.5 whitespace-nowrap text-xs text-nuit/60"><Wallet className="h-3 w-3 shrink-0" />{l.budget}</span>}
                  {l.delay && <span className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-xs text-nuit/60"><Clock className="h-3 w-3 shrink-0" />{l.delay}</span>}
                </td>
                <td className="min-w-[220px]">
                  <p className={`whitespace-pre-line text-[13px] leading-relaxed text-nuit/80 ${open ? "" : "line-clamp-2"}`}>{l.message || "—"}</p>
                  {l.message && l.message.length > 90 && (
                    <button type="button" onClick={() => setOpenLead(open ? null : l.id)} className="mt-1 text-xs font-semibold text-violet hover:underline">
                      {open ? "Réduire" : "Lire tout"}
                    </button>
                  )}
                </td>
                <td className="whitespace-nowrap">
                  {l.status === "nouveau" ? <Badge tone="info">Nouveau</Badge> : l.status === "contacte" ? <Badge tone="warn">Contacté</Badge> : <Badge tone="ok">Devenu client</Badge>}
                  <span className="mt-1.5 block text-xs text-nuit/50">{inTrash ? `Supprimée le ${fdate(l.deleted_at!)}` : `Reçue le ${fdate(l.created_at)}`}</span>
                </td>
                <td>
                  <div className="flex items-center justify-end gap-2">
                    {l.phone && (
                      <a className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#128C7E] ring-1 ring-violet-100 transition-colors hover:bg-[#25D366]/10" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${l.phone.replace(/\D/g, "")}`} aria-label={`Écrire à ${l.name} sur WhatsApp`} title="WhatsApp">
                        <WhatsAppIcon className="h-4 w-4" />
                      </a>
                    )}
                    {inTrash ? (
                      <>
                        <button disabled={busy} className={`btn-ghost ${SM} whitespace-nowrap`} onClick={() => run(() => act("lead.restore", { ids: [l.id] }), "Demande restaurée")}><RotateCcw className="h-4 w-4" /> Restaurer</button>
                        <button disabled={busy} title="Supprimer définitivement" aria-label="Supprimer définitivement" className={`${leadBtn} text-red-600 hover:bg-red-50 hover:ring-red-200`} onClick={() => setModal({ k: "purgelead", id: l.id })}><Trash2 className="h-4 w-4" /></button>
                      </>
                    ) : l.status !== "converti" && (
                      <button className={`${l.status === "nouveau" ? "btn-ghost" : "btn-violet"} ${SM} whitespace-nowrap`} disabled={busy} onClick={() => run(() => act("lead.status", { id: l.id, status: l.status === "nouveau" ? "contacte" : "converti" }))}>
                        {l.status === "nouveau" ? "Marquer contacté" : "Devenu client"}
                      </button>
                    )}
                    {!inTrash && <button disabled={busy} title="Mettre à la corbeille" aria-label="Mettre à la corbeille" className={`${leadBtn} text-nuit/50 hover:bg-red-50 hover:text-red-600 hover:ring-red-200`} onClick={() => run(() => act("lead.trash", { ids: [l.id] }), "Demande mise à la corbeille")}><Trash2 className="h-4 w-4" /></button>}
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      </>
    );
  }

  function assistantView() {
    const KIND: Record<string, string> = {
      facture_retard: "Facture en retard", facture_echeance: "Échéance proche", devis_attente: "Devis non signé",
      validation_attente: "Élément à valider", suivi_livraison: "Prise de nouvelles",
    };
    const drafts = data!.drafts ?? [];
    const list = drafts.filter((d) => d.status === aTab);
    const count = (t: Draft["status"]) => drafts.filter((d) => d.status === t).length;
    const who = (id: string) => data!.profiles.find((p) => p.id === id);
    const val = (d: Draft) => aEdit[d.id] ?? { subject: d.subject, body: d.body };
    const set = (d: Draft, k: "subject" | "body", v: string) => setAEdit((e) => ({ ...e, [d.id]: { ...val(d), [k]: v } }));
    const field = "w-full rounded-lg bg-white px-3 py-2 text-[14px] text-nuit ring-1 ring-violet-100 outline-none focus:ring-2 focus:ring-violet disabled:bg-lavande/40";
    const tabs: [Draft["status"], string][] = [["envoye", "Envoyés"], ["brouillon", "En attente"], ["ignore", "Ignorés"]];
    return (
      <div className="space-y-4">
        <Card className="p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet text-white"><Sparkles className="h-5 w-5" /></span>
            <p className="flex-1 text-[13.5px] leading-relaxed text-nuit/70">
              L'assistant repère les clients à qui écrire (facture en retard ou proche de l'échéance, devis non signé, élément à valider, prise de nouvelles après la mise en ligne) puis rédige et envoie un message.
              <b className="text-nuit"> L'envoi est automatique</b> : le message arrive dans l'espace client et par e-mail. Tous les envois sont gardés ici.
            </p>
            <button className={`btn-violet ${SM} shrink-0 whitespace-nowrap`} disabled={busy}
              onClick={() => run(async () => { const r = await act("assistant.scan"); if (!r.error) { const c = Number((r as { sent?: number }).sent ?? 0); toast(c ? `${c} message${c > 1 ? "s" : ""} envoyé${c > 1 ? "s" : ""}` : "Aucun client à relancer pour le moment"); setATab("envoye"); } return r; })}>
              <RefreshCw className="h-4 w-4" /> Analyser maintenant
            </button>
          </div>
          {!data!.ai && (
            <p className="mt-3 rounded-lg bg-spark/15 px-3 py-2 text-[13px] text-[#8a5300]">
              L'IA n'est pas encore branchée (clé ANTHROPIC_API_KEY absente) : les messages proposés sont des modèles à personnaliser.
            </p>
          )}
        </Card>

        <div className="flex flex-wrap gap-1.5">
          {tabs.map(([t, l]) => (
            <button key={t} onClick={() => setATab(t)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 font-display text-[13px] font-semibold transition-colors ${aTab === t ? "bg-violet text-white" : "bg-white text-nuit/70 ring-1 ring-violet-100 hover:bg-lavande"}`}>
              {l}<span className={`rounded-full px-1.5 text-[11px] ${aTab === t ? "bg-white/20" : "bg-lavande text-violet"}`}>{count(t)}</span>
            </button>
          ))}
        </div>

        {!list.length && (
          <Card><Empty>{aTab === "brouillon" ? "Aucun message en attente. Un message n'arrive ici que si son envoi automatique a échoué." : aTab === "envoye" ? "Aucun message envoyé pour le moment. L'assistant analyse les comptes plusieurs fois par jour." : "Aucun message ignoré."}</Empty></Card>
        )}

        {list.map((d) => {
          const c = who(d.client_id);
          const v = val(d);
          const edit = d.status === "brouillon";
          const phone = (c?.phone || "").replace(/\D/g, "");
          return (
            <Card key={d.id} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <b className="font-display text-[15px] text-nuit">{c ? c.company || c.full_name || c.email : "Client supprimé"}</b>
                <Badge tone={d.kind === "facture_retard" ? "err" : d.kind === "suivi_livraison" ? "info" : "warn"}>{KIND[d.kind] ?? d.kind}</Badge>
                {!d.by_ai && <Badge tone="mut">Modèle</Badge>}
                <span className="ml-auto text-xs text-nuit/50">{d.status === "envoye" && d.sent_at ? `Envoyé le ${fdate(d.sent_at)}` : `Proposé le ${fdate(d.created_at)}`}</span>
              </div>
              {d.facts && <p className="mt-2 whitespace-pre-line rounded-lg bg-lavande/40 px-3 py-2 text-[12.5px] leading-relaxed text-nuit/65">{d.facts}</p>}
              <label className="mt-3 block text-xs font-semibold text-nuit/60">Objet
                <input className={`${field} mt-1`} value={v.subject} disabled={!edit} onChange={(e) => set(d, "subject", e.target.value)} />
              </label>
              <label className="mt-3 block text-xs font-semibold text-nuit/60">Message
                <textarea className={`${field} mt-1 min-h-[180px] resize-y leading-relaxed`} value={v.body} disabled={!edit} onChange={(e) => set(d, "body", e.target.value)} />
              </label>
              <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                {edit && (
                  <>
                    <button className={`btn-ghost ${SM}`} disabled={busy} onClick={() => run(() => act("assistant.ignore", { id: d.id }), "Message ignoré")}>Ignorer</button>
                    {phone && (
                      <a className={`btn-ghost ${SM} !text-[#128C7E]`} target="_blank" rel="noopener noreferrer" href={`https://wa.me/${phone}?text=${encodeURIComponent(v.body)}`} title="Ouvre WhatsApp avec le message prêt à envoyer">
                        <WhatsAppIcon className="h-4 w-4" /> WhatsApp
                      </a>
                    )}
                    <button className={`btn-violet ${SM}`} disabled={busy || !v.subject.trim() || !v.body.trim()}
                      onClick={() => run(async () => { const r = await act("assistant.send", { id: d.id, ...v }); if (!r.error) toast((r as { mailed?: boolean }).mailed ? "Message envoyé dans l'espace client et par e-mail" : "Message envoyé dans l'espace client"); return r; })}>
                      <Send className="h-4 w-4" /> Envoyer
                    </button>
                  </>
                )}
                {d.status === "ignore" && (
                  <button className={`btn-ghost ${SM}`} disabled={busy} onClick={() => run(() => act("assistant.restore", { id: d.id }), "Message remis à valider")}><RotateCcw className="h-4 w-4" /> Remettre à valider</button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    );
  }

  function clientsView() {
    const all = data!.profiles.filter((p) => p.role === "client");
    const trash = all.filter((p) => p.deleted_at);
    const inTrash = cTab === "corbeille";
    const q = cQuery.trim().toLowerCase();
    const cs = (inTrash ? trash : all.filter((p) => !p.deleted_at)).filter(
      (c) => !q || [c.company, c.full_name, c.email, c.phone].some((v) => v?.toLowerCase().includes(q)),
    );
    const picked = sel.filter((id) => cs.some((c) => c.id === id));
    const allPicked = cs.length > 0 && picked.length === cs.length;
    const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
    const tab = (t: "actifs" | "corbeille") => { setCTab(t); setSel([]); };
    const iconBtn = "inline-flex h-9 w-9 items-center justify-center rounded-lg ring-1 ring-violet-100 transition-colors";
    const box = "h-4 w-4 cursor-pointer rounded accent-violet";
    const emptyText = q ? "Aucun client ne correspond à cette recherche." : inTrash ? "La corbeille est vide." : "Aucun client pour le moment.";
    const name = (c: Profile) => c.company || c.full_name || "Sans nom";
    const since = (c: Profile) => (inTrash ? `Supprimé le ${fdate(c.deleted_at!)}` : `Depuis le ${fdate(c.created_at)}`);
    const stats = (c: Profile) => {
      const inv = live.filter((i) => i.client_id === c.id);
      return { projects: data!.projects.filter((p) => p.client_id === c.id).length, billed: sumOf(inv), due: leftSum(inv) };
    };
    const avatar = (c: Profile) => (
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-[11px] font-extrabold ${inTrash ? "bg-nuit/10 text-nuit/50" : "bg-spark text-nuit"}`}>{initials(c.company || c.full_name || c.email || "?")}</span>
    );
    /** Boutons texte d'une ligne. Sur carte (mobile), ils se partagent la largeur. */
    const actions = (c: Profile, card: boolean) => {
      const grow = card ? "flex-1 justify-center" : "";
      return inTrash ? (
        <button disabled={busy} className={`btn-ghost ${SM} ${grow}`} onClick={() => run(() => act("client.restore", { ids: [c.id] }), "Client restauré")}><RotateCcw className="h-4 w-4" /> Restaurer</button>
      ) : (
        <>
          <button title="Faire un devis" className={`btn-violet ${SM} ${grow}`} onClick={() => setModal({ k: "newquote", client: c.id })}><Plus className="h-4 w-4" /> Devis</button>
          <button title="Créer une facture" className={`btn-ghost ${SM} ${grow}`} onClick={() => setModal({ k: "invoice", client: c.id })}><Receipt className="h-4 w-4" /> Facturer</button>
        </>
      );
    };
    /** Boutons icônes : modifier, corbeille, suppression définitive. */
    const tools = (c: Profile) => (inTrash ? (
      <button disabled={busy} title="Supprimer définitivement" aria-label="Supprimer définitivement" className={`${iconBtn} text-red-600 hover:bg-red-50 hover:ring-red-200`} onClick={() => setModal({ k: "delclients", ids: [c.id], purge: true })}><Trash2 className="h-4 w-4" /></button>
    ) : (
      <>
        <button title="Modifier" aria-label="Modifier" className={`${iconBtn} text-violet hover:bg-lavande`} onClick={() => setModal({ k: "editclient", id: c.id })}><Pencil className="h-4 w-4" /></button>
        <button title="Mettre à la corbeille" aria-label="Mettre à la corbeille" className={`${iconBtn} text-nuit/50 hover:bg-red-50 hover:text-red-600 hover:ring-red-200`} onClick={() => setModal({ k: "delclients", ids: [c.id] })}><Trash2 className="h-4 w-4" /></button>
      </>
    ));

    return (
      <>
        <p className="mb-5 text-[15px] text-nuit/60">
          {inTrash
            ? "Les clients de la corbeille ne peuvent plus se connecter. Restaurez-les à tout moment, ou supprimez-les définitivement."
            : <>Un client apparaît ici dès qu&apos;il a créé son espace. Envoyez-lui le lien : <b className="font-semibold text-violet">{site.url.replace("https://", "")}/espace-client</b></>}
        </p>

        {/* Onglets + recherche */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" className="flex w-full rounded-full bg-lavande p-1 sm:inline-flex sm:w-auto">
            {(["actifs", "corbeille"] as const).map((t) => {
              const on = cTab === t;
              const count = t === "actifs" ? all.length - trash.length : trash.length;
              return (
                <button key={t} role="tab" aria-selected={on} onClick={() => tab(t)} className={`inline-flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2 font-display text-sm font-semibold transition-colors sm:flex-none ${on ? "bg-violet text-white" : "text-violet hover:bg-white/70"}`}>
                  {t === "actifs" ? <Users className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                  {t === "actifs" ? "Clients" : "Corbeille"}
                  <span className={`rounded-full px-1.5 text-[11px] font-bold ${on ? "bg-white/20" : "bg-white"}`}>{count}</span>
                </button>
              );
            })}
          </div>
          <label className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-nuit/40" />
            <span className="sr-only">Rechercher un client</span>
            <input value={cQuery} onChange={(e) => setCQuery(e.target.value)} placeholder="Rechercher un client…" className="field !py-2.5 !pl-10 !text-sm" />
          </label>
        </div>

        {/* Barre d'actions sur la sélection */}
        {picked.length > 0 && (
          <div className="es-pop mb-3 flex flex-wrap items-center gap-3 rounded-2xl bg-violet px-4 py-3 text-white shadow-lg shadow-violet/20">
            <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-spark px-2 font-display text-[13px] font-bold text-nuit">{picked.length}</span>
            <span className="text-sm font-semibold">{picked.length > 1 ? "clients sélectionnés" : "client sélectionné"}</span>
            <button onClick={() => setSel([])} className="text-[13px] text-white/70 underline-offset-2 hover:text-white hover:underline">Tout désélectionner</button>
            <span className="flex w-full flex-wrap gap-2 sm:ml-auto sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none">
              {inTrash ? (
                <>
                  <button disabled={busy} onClick={() => run(() => act("client.restore", { ids: picked }), picked.length > 1 ? `${picked.length} clients restaurés` : "Client restauré").then((ok) => ok && setSel([]))} className={`btn-ghost-dark ${SM}`}>
                    <RotateCcw className="h-4 w-4" /> Restaurer
                  </button>
                  <button disabled={busy} onClick={() => setModal({ k: "delclients", ids: picked, purge: true })} className={`btn ${SM} bg-white text-red-700 hover:bg-red-50`}>
                    <Trash2 className="h-4 w-4" /> Supprimer définitivement
                  </button>
                </>
              ) : (
                <button disabled={busy} onClick={() => setModal({ k: "delclients", ids: picked })} className={`btn ${SM} bg-white text-violet hover:bg-lavande`}>
                  <Trash2 className="h-4 w-4" /> Mettre à la corbeille
                </button>
              )}
            </span>
          </div>
        )}

        {/* Petits écrans (téléphone, tablette) : une carte par client, rien n'est coupé */}
        <div className="@5xl:hidden">
          {cs.length > 0 && (
            <label className="mb-3 flex w-fit cursor-pointer items-center gap-2.5 rounded-lg px-1 text-sm font-semibold text-nuit/70">
              <input type="checkbox" className={box} checked={allPicked} ref={(el) => { if (el) el.indeterminate = picked.length > 0 && !allPicked; }} onChange={() => setSel(allPicked ? [] : cs.map((c) => c.id))} />
              Tout sélectionner
            </label>
          )}
          {!cs.length && <div className="rounded-2xl bg-white ring-1 ring-violet-100"><Empty>{emptyText}</Empty></div>}
          <ul className="grid gap-3 @xl:grid-cols-2">
            {cs.map((c) => {
              const s = stats(c);
              const on = sel.includes(c.id);
              return (
                <li key={c.id} className={`min-w-0 rounded-2xl bg-white p-4 ring-1 transition-colors ${on ? "bg-lavande/60 ring-violet" : "ring-violet-100"}`}>
                  <div className="flex items-start gap-3">
                    <input type="checkbox" aria-label={`Sélectionner ${name(c)}`} className={`${box} mt-2.5 shrink-0`} checked={on} onChange={() => toggle(c.id)} />
                    {avatar(c)}
                    <div className="min-w-0 flex-1">
                      <b className={`block break-words font-display text-[15px] leading-snug ${inTrash ? "text-nuit/60" : ""}`}>{name(c)}</b>
                      <span className="block text-xs text-nuit/50">{since(c)}</span>
                    </div>
                    <span className="flex shrink-0 gap-1.5">{tools(c)}</span>
                  </div>
                  {(c.full_name || c.email || c.phone) && (
                    <div className="mt-3 space-y-0.5 border-t border-violet-100/70 pt-3 text-sm">
                      {c.full_name && <span className="block">{c.full_name}</span>}
                      {c.email && <span className="block break-all text-xs text-nuit/55">{c.email}</span>}
                      {c.phone && <span className="block text-xs text-nuit/55">{c.phone}</span>}
                    </div>
                  )}
                  <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-lavande/50 p-2.5 text-center">
                    {([["Projets", s.projects], ["Facturé", fcfa(s.billed)], ["Reste dû", s.due ? <b key="d" className="text-[#8a5300]">{fcfa(s.due)}</b> : "Rien"]] as const).map(([k, v]) => (
                      <div key={k} className="min-w-0">
                        <dt className="font-display text-[10px] font-bold uppercase tracking-wider text-nuit/45">{k}</dt>
                        <dd className="mt-0.5 break-words text-[13px] font-semibold text-nuit">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-3 flex flex-wrap items-center gap-2">{actions(c, true)}</div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Grands écrans : le tableau complet */}
        <div className="hidden @5xl:block">
          <Table
            dense
            empty={!cs.length}
            emptyText={emptyText}
            head={[
              <input key="all" type="checkbox" aria-label="Tout sélectionner" className={box} checked={allPicked} disabled={!cs.length}
                ref={(el) => { if (el) el.indeterminate = picked.length > 0 && !allPicked; }}
                onChange={() => setSel(allPicked ? [] : cs.map((c) => c.id))} />,
              "Client", "Contact", "Projets", "Facturé", "Reste dû", "",
            ]}
          >
            {cs.map((c) => {
              const s = stats(c);
              const on = sel.includes(c.id);
              return (
                <tr key={c.id} className={on ? "[&>td]:!bg-lavande/70" : ""}>
                  <td className="w-10"><input type="checkbox" aria-label={`Sélectionner ${name(c)}`} className={box} checked={on} onChange={() => toggle(c.id)} /></td>
                  <td>
                    <div className="flex items-center gap-3">
                      {avatar(c)}
                      <div className="min-w-0">
                        <b className={`block font-display text-[15px] ${inTrash ? "text-nuit/60" : ""}`}>{name(c)}</b>
                        <span className="block whitespace-nowrap text-xs text-nuit/50">{since(c)}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="block">{c.full_name || <span className="text-nuit/40">—</span>}</span>
                    {c.email && <span className="block max-w-[260px] break-all text-xs text-nuit/50">{c.email}</span>}
                    {c.phone && <span className="block whitespace-nowrap text-xs text-nuit/50">{c.phone}</span>}
                  </td>
                  <td>{s.projects}</td>
                  <td className="whitespace-nowrap">{fcfa(s.billed)}</td>
                  <td className="whitespace-nowrap">{s.due ? <b className="text-[#8a5300]">{fcfa(s.due)}</b> : <span className="text-nuit/50">Rien</span>}</td>
                  <td className="whitespace-nowrap"><div className="flex items-center justify-end gap-1.5">{actions(c, false)}{tools(c)}</div></td>
                </tr>
              );
            })}
          </Table>
        </div>
      </>
    );
  }

  function comptaView() {
    const clients = data!.profiles.filter((p) => p.role === "client").map((p) => ({ id: p.id, name: label(p.id) }));
    return (
      <ComptaView
        invoices={data!.invoices}
        ledger={data!.ledger ?? []}
        clients={clients}
        busy={busy}
        onSave={(r) => run(() => act("ledger.save", r), r.id ? "Opération modifiée" : r.kind === "entree" ? "Entrée enregistrée" : "Dépense enregistrée")}
        onDelete={(id) => run(() => act("ledger.delete", { id }), "Opération supprimée")}
        onRecur={() => run(() => act("ledger.recur"), "Charges fixes du mois ajoutées")}
        onOpenInvoices={() => go("factures")}
      />
    );
  }

  /* ----- Contenu ----- */
  const hello = `${new Date().getHours() < 18 ? "Bonjour" : "Bonsoir"}${me.full_name ? ` ${me.full_name.split(" ")[0]}` : ""}`;
  const titles: Record<string, string> = isTeam
    ? { dash: hello, audience: "Audience du site", demandes: "Demandes reçues par le site", clients: "Clients", projets: "Projets", projet: "Projet", devis: "Devis", factures: "Factures", abonnements: "Abonnements", compta: "Comptabilité", support: "Messages des clients", assistant: "Assistant IA", securite: "Sécurité" }
    : { dash: hello, projets: "Mes projets", projet: "Projet", devis: "Devis", factures: "Factures", abonnements: "Abonnements", support: "Messages", commander: "Demander un devis", compte: "Mon compte" };

  let content: React.ReactNode;
  if (section === "projet") content = projectDetail(param);
  else if (isTeam) content = ({ dash: teamDash, demandes: leadsView, clients: clientsView, projets: projectsView, devis: () => quotesView(), factures: () => invoicesView(), abonnements: subsView, compta: comptaView, support: supportView, assistant: assistantView, securite: () => <SecurityView />, audience: () => <AudienceView /> }[section] || teamDash)();
  else content = ({
    dash: clientDash, projets: projectsView, devis: () => quotesView(), factures: () => invoicesView(), abonnements: subsView, support: supportView, compte: accountView,
    commander: () => (
      <>
        <p className="mb-5 text-[15px] text-nuit/60">Composez votre projet et envoyez-le. Nous vérifions tout, puis le devis arrive ici, prêt à être signé. Pour le sur mesure, nous vous appelons d&apos;abord.</p>
        <Configurator onSubmit={(cart: Cart) => {
          const lines = quoteLines(cart, defaultCatalog());
          run(() => act("quote.request", { lines }),"Demande envoyée. Nous revenons vers vous avec le devis.").then((ok) => ok && go("devis"));
        }} submitLabel="Envoyer ma demande" dark />
      </>
    ),
  }[section] || clientDash)();

  /* ----- Fenêtres ----- */
  function modalLayer(m: NonNullable<Modal>) {
    const close = () => setModal(null);
    if (m.k === "sign" || m.k === "quote") {
      const q = data!.quotes.find((x) => x.id === m.id);
      if (!q) return null;
      const t = linesTotals(q.lines);
      return (
        <Dialog title={m.k === "sign" ? `Signer le devis ${q.number}` : `Devis ${q.number}`} onClose={close}>
          {!(isTeam && q.status === "demande") && <QuoteDoc q={q} client={who(q.client_id)} />}
          {q.status === "refuse" && q.note && <p className="mt-3 rounded-xl bg-lavande/60 px-4 py-3 text-[13px]"><b>Motif du refus :</b> {q.note}</p>}
          {quoteExpired(q) && <p className="mt-3 rounded-xl bg-spark/15 px-4 py-3 text-[13px]"><b>Ce devis a expiré le {fdate(quoteDeadline(q))}.</b> {isTeam ? "Renvoyez-le pour que le client puisse le signer." : "Écrivez-nous pour le renouveler."}</p>}
          {m.k === "sign" ? (
            <form className="mt-5" onSubmit={async (e) => {
              e.preventDefault();
              const signer = String(new FormData(e.currentTarget).get("sig"));
              const ok = await run(() => act("quote.sign", { id: q.id, signer, sent: q.sent_at ?? "" }), t.once > 0 ? "Devis signé, merci ! Votre projet démarre dès réception de l'acompte." : "Devis signé, merci !");
              if (ok) go("factures");
            }}>
              <label className="block text-sm font-semibold">Signature : tapez votre nom complet
                <input name="sig" required minLength={2} maxLength={100} placeholder={me!.full_name} className="field mt-1.5 !text-xl italic" style={{ fontFamily: "'Segoe Script','Brush Script MT',cursive" }} />
              </label>
              <label className="my-4 flex gap-2.5 text-[13px] text-nuit/65"><input type="checkbox" required className="mt-0.5 accent-violet" /> J&apos;accepte ce devis. {t.once > 0 ? <>Un acompte de {fcfa(t.deposit)}{t.month ? ` et ${fcfa(t.month)} pour le premier mois` : ""} sera à régler.</> : <>Le premier mois ({fcfa(t.month)}) sera à régler.</>}{t.month > 0 && <> Ensuite, une facture de {fcfa(t.month)} est créée chaque mois{t.once > 0 ? " à partir de la mise en ligne" : ""}. Sans engagement : vous arrêtez quand vous voulez.</>}</label>
              <button disabled={busy} className="btn-violet w-full">Signer le devis</button>
            </form>
          ) : isTeam && q.status === "demande" ? (
            <QuoteEditor lines={q.lines} busy={busy} onSend={(lines) => run(() => act("quote.revise", { id: q.id, lines }), "Devis envoyé, le client est prévenu").then((ok) => ok && close())}>
              <button type="button" className={`btn-ghost ${SM}`} disabled={busy} onClick={() => run(() => act("quote.status", { id: q.id, status: "refuse" }), "Demande refusée, le client est prévenu").then((ok) => ok && close())}>Refuser la demande</button>
            </QuoteEditor>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              <button className={`btn-ghost ${SM}`} onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer</button>
              {!isTeam && q.status === "a_signer" && !quoteExpired(q) && <button className={`btn-violet ${SM}`} onClick={() => setModal({ k: "sign", id: q.id })}>Signer</button>}
              {!isTeam && q.status === "a_signer" && <button className={`btn-ghost ${SM}`} onClick={() => setModal({ k: "decline", id: q.id })}>Refuser le devis</button>}
              {isTeam && (q.status === "a_signer" || q.status === "refuse") && <button className={`btn-violet ${SM}`} onClick={() => setModal({ k: "editquote", id: q.id })}><Pencil className="h-4 w-4" /> Modifier et renvoyer</button>}
            </div>
          )}
        </Dialog>
      );
    }
    if (m.k === "editquote") {
      const q = data!.quotes.find((x) => x.id === m.id);
      if (!q) return null;
      return (
        <Dialog title={`Modifier le devis ${q.number}`} onClose={close}>
          <QuoteEditor lines={q.lines} busy={busy} onSend={(lines) => run(() => act("quote.revise", { id: q.id, lines }), "Devis envoyé, le client est prévenu").then((ok) => ok && close())} />
        </Dialog>
      );
    }
    if (m.k === "decline") {
      const q = data!.quotes.find((x) => x.id === m.id);
      if (!q) return null;
      return (
        <Dialog title={`Refuser le devis ${q.number}`} onClose={close}>
          <form onSubmit={(e) => {
            e.preventDefault();
            const reason = String(new FormData(e.currentTarget).get("reason") || "");
            run(() => act("quote.decline", { id: q.id, reason }), "Devis refusé, l'équipe est prévenue").then((ok) => ok && close());
          }}>
            <label className="block text-sm font-semibold">Pourquoi ? (facultatif)
              <textarea name="reason" rows={3} maxLength={300} placeholder="Par exemple : le prix, le délai, une prestation à changer" className="field mt-1.5" />
            </label>
            <p className="mt-1.5 text-[12px] text-nuit/50">Nous pourrons vous renvoyer un devis adapté.</p>
            <button disabled={busy} className="btn-violet mt-4 w-full">Refuser le devis</button>
          </form>
        </Dialog>
      );
    }
    if (m.k === "cash") {
      const i = data!.invoices.find((x) => x.id === m.id);
      if (!i) return null;
      return <CashDialog inv={i} who={label(i.client_id)} busy={busy} onClose={close} onSave={(d) => run(() => act("payment.cash", { invoice: i.id, ...d }), "Espèces enregistrées, le reçu est disponible").then((ok) => ok && close())} />;
    }
    if (m.k === "substart") {
      const s = data!.subscriptions.find((x) => x.id === m.id);
      if (!s) return null;
      return (
        <Dialog title={s.status === "pause" ? "Reprendre l'abonnement" : "Démarrer l'abonnement"} onClose={close}>
          <p className="text-sm"><b>{label(s.client_id)}</b> · {s.label} · {fcfa(s.amount)} par mois</p>
          <form className="mt-4" onSubmit={(e) => {
            e.preventDefault();
            const next = String(new FormData(e.currentTarget).get("next"));
            run(() => act("sub.start", { id: s.id, next }), "Abonnement actif, le client est prévenu").then((ok) => ok && close());
          }}>
            <label className="block text-sm font-semibold">Date de la prochaine facture
              <input type="date" name="next" required min={T} defaultValue={s.status === "pause" ? T : nextMonth(T)} className="field mt-1.5" />
            </label>
            <p className="mt-3 rounded-xl bg-spark/15 px-4 py-3 text-[13px]">Une facture part ensuite chaque mois à cette date. {s.status === "pause" ? "Les mois passés en pause ne sont pas facturés." : "Le premier mois est déjà compris dans la facture d'acompte. Si vous avez facturé d'autres mois à la main, choisissez une date après le dernier mois facturé."}</p>
            <button disabled={busy} className="btn-violet mt-4 w-full">Activer la facturation</button>
          </form>
        </Dialog>
      );
    }
    if (m.k === "substop") {
      const s = data!.subscriptions.find((x) => x.id === m.id);
      if (!s) return null;
      const until = s.status === "actif" && s.next_date && s.next_date > T ? s.next_date : null;
      return (
        <Dialog title="Arrêter l'abonnement" onClose={close}>
          <p className="text-[15px]">{isTeam && <b>{label(s.client_id)} · </b>}{s.label}, {fcfa(s.amount)} par mois.</p>
          <p className="mt-3 rounded-xl bg-spark/15 px-4 py-3 text-[13px]">{until ? <>Le service continue jusqu&apos;au <b>{fdate(until)}</b>, puis s&apos;arrête.</> : <>L&apos;arrêt est immédiat.</>} Plus aucune facture ne sera créée. Les factures déjà envoyées restent à payer. Pour recommencer plus tard, il faudra un nouveau devis.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button disabled={busy} className="btn-violet" onClick={() => run(() => act("sub.stop", { id: s.id }), "Abonnement arrêté").then((ok) => ok && close())}>Arrêter l&apos;abonnement</button>
            <button className="btn-ghost" onClick={close}>Garder l&apos;abonnement</button>
          </div>
        </Dialog>
      );
    }
    if (m.k === "cancelinv") {
      const i = data!.invoices.find((x) => x.id === m.id);
      if (!i) return null;
      return (
        <Dialog title={`Annuler la facture ${i.number}`} onClose={close}>
          <InvoiceSummary inv={i} who={label(i.client_id)} />
          <form className="mt-4" onSubmit={(e) => {
            e.preventDefault();
            run(() => act("invoice.cancel", { id: i.id, reason: String(new FormData(e.currentTarget).get("reason") || "") }), "Facture annulée, le client est prévenu").then((ok) => ok && close());
          }}>
            <label className="block text-sm font-semibold">Motif, visible par le client
              <input name="reason" required minLength={3} maxLength={200} placeholder="Par exemple : geste commercial, erreur de montant" className="field mt-1.5" />
            </label>
            <p className="mt-3 rounded-xl bg-spark/15 px-4 py-3 text-[13px]">
              Le client n&apos;aura plus rien à payer pour cette facture. Elle reste dans la liste, et vous pourrez la réactiver.
              {i.kind === "abonnement" && <> L&apos;abonnement, lui, continue : la facture du mois suivant partira normalement.</>}
              {i.kind === "acompte" && <> C&apos;est un acompte : le projet restera bloqué tant qu&apos;elle est annulée.</>}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button disabled={busy} className="btn-violet">Annuler la facture</button>
              <button type="button" className="btn-ghost" onClick={close}>Garder la facture</button>
            </div>
          </form>
        </Dialog>
      );
    }
    if (m.k === "howpay") {
      const i = data!.invoices.find((x) => x.id === m.id);
      if (!i) return null;
      return <PayDialog inv={i} online={data!.online} phone={data!.profiles.find((p) => p.id === uid)?.phone || ""} onClose={close} onPaid={onPaid} busy={busy} onDeclare={(d) => run(() => act("payment.declare", { invoice: i.id, ...d }), "Merci ! Nous vérifions votre dépôt, puis votre reçu apparaît ici.").then(close)} />;
    }
    if (m.k === "payments") {
      const i = data!.invoices.find((x) => x.id === m.id);
      if (!i) return null;
      const list = i.payments.filter((p) => p.status !== "refuse" && !(p.channel !== "manuel" && p.status === "en_attente"));
      return (
        <Dialog title={`Paiements · ${i.number}`} onClose={close}>
          <InvoiceSummary inv={i} />
          {isTeam && pendingOf(i).length > 0 && (
            <p className="mt-4 rounded-xl bg-spark/15 px-4 py-3 text-[13px]">
              Cherchez chaque référence dans vos relevés Orange Money, MTN MoMo ou bancaires. Confirmez seulement si la transaction y apparaît avec le bon montant ; sinon, refusez.
            </p>
          )}
          <ul className="mt-4 space-y-2">
            {list.length ? list.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-xl p-3 ring-1 ring-violet-100">
                <span className="min-w-0 flex-1">
                  <b className="block font-display text-[15px]">{fcfa(p.amount)}</b>
                  <span className="text-xs text-nuit/55">{p.method} · {fdate(p.verified_at || p.created_at)}{p.note ? ` · ${p.note}` : ""}</span>
                  {p.channel === "manuel" && p.reference && <span className="mt-0.5 block text-xs">Réf. transaction : <b className="font-mono tracking-wide">{p.reference}</b></span>}
                </span>
                {p.status === "verifie" ? (
                  <button className={`btn-ghost ${SM}`} onClick={() => setModal({ k: "receipt", id: p.id })}><Receipt className="h-4 w-4" /> Reçu {p.number}</button>
                ) : isTeam ? (
                  <span className="flex gap-2">
                    <button disabled={busy} className={`btn-ghost ${SM}`} onClick={() => run(() => act("payment.reject", { id: p.id }), "Dépôt refusé, le client est prévenu")}>Pas reçu, refuser</button>
                  </span>
                ) : <Badge tone="warn">En vérification</Badge>}
                {isTeam && p.status === "en_attente" && (
                  <form className="flex w-full flex-wrap items-end gap-2 border-t border-violet-100 pt-3" onSubmit={(e) => {
                    e.preventDefault();
                    const received = Number(String(new FormData(e.currentTarget).get("received") || "").replace(/\D/g, ""));
                    run(() => act("payment.verify", { id: p.id, received }), "Paiement confirmé, le reçu est disponible");
                  }}>
                    <label className="min-w-[11rem] flex-1 text-[13px] font-semibold">Montant lu dans votre relevé (FCFA)<input name="received" required inputMode="numeric" autoComplete="off" className="field mt-1" /></label>
                    <button disabled={busy} className={`btn-violet ${SM}`}><Check className="h-4 w-4" /> L&apos;argent est arrivé</button>
                  </form>
                )}
              </li>
            )) : <Empty>Aucun paiement pour le moment.</Empty>}
          </ul>
        </Dialog>
      );
    }
    if (m.k === "receipt") {
      const p = data!.invoices.flatMap((x) => x.payments).find((x) => x.id === m.id);
      const i = p && data!.invoices.find((x) => x.id === p.invoice_id);
      if (!p || !i) return null;
      const client = data!.profiles.find((x) => x.id === i.client_id);
      return (
        <Dialog title="Reçu de paiement" onClose={close}>
          <ReceiptDoc p={p} inv={i} client={client} who={label(i.client_id)} />
          <div className="mt-4 flex flex-wrap gap-2">
            <button className={`btn-violet ${SM}`} onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer ou enregistrer en PDF</button>
            {!isTeam && leftOf(i) > 0 && <button className={`btn-spark ${SM}`} onClick={() => setModal({ k: "howpay", id: i.id })}>Payer le solde</button>}
          </div>
        </Dialog>
      );
    }
    if (m.k === "modifs") {
      return (
        <Dialog title="Demander des changements" onClose={close}>
          <form onSubmit={(e) => {
            e.preventDefault();
            const note = String(new FormData(e.currentTarget).get("note"));
            run(() => act("deliverable.changes", { id: m.id, note }),"Demande envoyée à l'équipe").then(close);
          }}>
            <EasyText
              name="note"
              label="Qu'est-ce qui doit changer ?"
              help="Écrivez comme vous le diriez à l'oral. Vous pouvez aussi toucher une phrase pour l'ajouter."
              placeholder="Par exemple : agrandir le logo, changer la photo d'accueil…"
              ideas={["Agrandir le logo.", "Changer la photo d'accueil.", "Corriger une faute dans un texte.", "Changer une couleur.", "Ajouter mon numéro WhatsApp.", "Déplacer une partie de la page."]}
            />
            <button disabled={busy} className="btn-violet mt-5 w-full !py-3.5 text-base">Envoyer à l&apos;équipe</button>
          </form>
        </Dialog>
      );
    }
    if (m.k === "deliver" || m.k === "note") {
      const isDel = m.k === "deliver";
      return (
        <Dialog title={isDel ? "Déposer une maquette ou une version de test" : "Ajouter une nouvelle au projet"} onClose={close}>
          <form onSubmit={(e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            run(() => isDel
              ? act("deliverable.add", { pid: m.pid, name: d.name, url: safeUrl(d.url.trim()) })
              : act("project.event", { pid: m.pid, body: d.name }),isDel ? "Déposé. Le client le voit dans son espace." : "Ajouté à l'historique").then(close);
          }}>
            <label className="block text-sm font-semibold">{isDel ? "Nom" : "Ce que le client doit savoir"}
              <input name="name" required maxLength={200} placeholder={isDel ? "Par exemple : maquettes de la page d'accueil" : "Par exemple : textes reçus, merci !"} className="field mt-1.5" />
            </label>
            {isDel && <label className="mt-3 block text-sm font-semibold">Lien (Figma, site de test…)<input name="url" type="url" placeholder="https://" className="field mt-1.5" /></label>}
            <button disabled={busy} className="btn-violet mt-4 w-full">{isDel ? "Déposer" : "Ajouter"}</button>
          </form>
        </Dialog>
      );
    }
    if (m.k === "ticket") {
      return (
        <Dialog title="Nouveau message" onClose={close}>
          <form onSubmit={(e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            run(async () => {
              const r = await act("ticket.create", { subject: d.subject, body: d.t });
              if (!r.error && typeof r.id === "string") setTicketSel(r.id);
              return r;
            },"Message envoyé. Nous vous répondons rapidement.").then(close);
          }}>
            <TopicPicker />
            <div className="mt-4">
              <EasyText name="t" label="Votre message" help="Expliquez simplement. Si c'est un problème, dites sur quelle page et ce que vous voyez." placeholder="Par exemple : je voudrais changer le numéro de téléphone sur la page Contact." />
            </div>
            <button disabled={busy} className="btn-violet mt-5 w-full !py-3.5 text-base">Envoyer mon message</button>
          </form>
        </Dialog>
      );
    }
    if (m.k === "editclient") {
      const c = who(m.id);
      if (!c) return null;
      return (
        <Dialog title="Modifier le client" onClose={close}>
          <form onSubmit={(e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            run(() => act("client.update", { id: c.id, ...d }), "Client mis à jour").then((ok) => ok && close());
          }} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-semibold">Nom complet<input name="full_name" defaultValue={c.full_name} maxLength={100} className="field mt-1.5" /></label>
              <label className="block text-sm font-semibold">Entreprise ou projet<input name="company" defaultValue={c.company} maxLength={100} className="field mt-1.5" /></label>
            </div>
            <label className="block text-sm font-semibold">Adresse e-mail<input name="email" type="email" defaultValue={c.email} maxLength={200} className="field mt-1.5" />
              <span className="mt-1 block text-xs font-normal text-nuit/50">C&apos;est l&apos;adresse qui sert à se connecter : prévenez le client si vous la changez.</span>
            </label>
            <label className="block text-sm font-semibold">Téléphone (WhatsApp)<input name="phone" defaultValue={c.phone} maxLength={30} inputMode="tel" className="field mt-1.5" /></label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-ghost" onClick={close}>Annuler</button>
              <button disabled={busy} className="btn-violet">Enregistrer</button>
            </div>
          </form>
        </Dialog>
      );
    }
    if (m.k === "purgelead") {
      const l = data!.leads.find((x) => x.id === m.id);
      if (!l) return null;
      return (
        <Dialog title="Supprimer définitivement" onClose={close}>
          <div className="flex gap-4">
            <span className="verre-icone verre-icone-rouge flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"><Trash2 className="h-5 w-5" /></span>
            <div className="text-[15px] text-nuit/75">
              <p>Supprimer définitivement la demande de « {l.name} » ?</p>
              <p className="mt-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">Ses coordonnées et son message seront effacés. Cette action est irréversible.</p>
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button className="btn-ghost" onClick={close}>Annuler</button>
            <button disabled={busy} autoFocus className="btn bg-red-600 text-white hover:bg-red-700"
              onClick={() => run(() => act("lead.purge", { ids: [l.id] }), "Demande supprimée").then((ok) => { if (ok) close(); })}>
              Supprimer définitivement
            </button>
          </div>
        </Dialog>
      );
    }
    if (m.k === "delclients") {
      const names = m.ids.map((id) => label(id));
      const many = m.ids.length > 1;
      const who_ = many ? `ces ${m.ids.length} clients` : `« ${names[0]} »`;
      return (
        <Dialog title={m.purge ? "Supprimer définitivement" : "Mettre à la corbeille"} onClose={close}>
          <div className="flex gap-4">
            <span className={`verre-icone flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${m.purge ? "verre-icone-rouge" : ""}`}><Trash2 className="h-5 w-5" /></span>
            <div className="text-[15px] text-nuit/75">
              {m.purge ? (
                <>
                  <p>Supprimer définitivement {who_} ?</p>
                  <p className="mt-2 rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">Leurs projets, devis, factures et messages seront effacés aussi. Cette action est irréversible.</p>
                </>
              ) : (
                <p>Mettre {who_} à la corbeille ? {many ? "Ils" : "Il"} ne pourr{many ? "ont" : "a"} plus se connecter. Vous pourrez {many ? "les" : "le"} restaurer à tout moment depuis la corbeille.</p>
              )}
              {many && <p className="mt-2 text-[13px] text-nuit/55">{names.join(", ")}</p>}
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <button className="btn-ghost" onClick={close}>Annuler</button>
            <button disabled={busy} autoFocus
              className={m.purge ? "btn bg-red-600 text-white hover:bg-red-700" : "btn-violet"}
              onClick={() => run(
                () => act(m.purge ? "client.purge" : "client.trash", { ids: m.ids }),
                m.purge ? (many ? `${m.ids.length} clients supprimés` : "Client supprimé") : (many ? `${m.ids.length} clients mis à la corbeille` : "Client mis à la corbeille"),
              ).then((ok) => { if (ok) { setSel([]); close(); } })}>
              {m.purge ? "Supprimer définitivement" : "Mettre à la corbeille"}
            </button>
          </div>
        </Dialog>
      );
    }
    if (m.k === "invoice") {
      const clients = data!.profiles.filter((p) => p.role === "client" && !p.deleted_at);
      return (
        <Dialog title="Nouvelle facture" onClose={close}>
          <form onSubmit={(e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
            run(() => act("invoice.create", { client: d.client, label: d.label, amount: d.amount, due: d.due }),"Facture créée, le client la voit dans son espace").then(close);
          }} className="space-y-3">
            <label className="block text-sm font-semibold">Client
              <select name="client" required defaultValue={m.client ?? ""} className="field mt-1.5">
                <option value="" disabled>Choisissez…</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.company || c.full_name || c.email}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold">Libellé<input name="label" required maxLength={200} placeholder="Par exemple : Solde · Site dynamique" className="field mt-1.5" /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-semibold">Montant (FCFA)<input name="amount" type="number" min={0} step={500} required className="field mt-1.5" /></label>
              <label className="block text-sm font-semibold">À payer avant le<input name="due" type="date" required defaultValue={new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)} className="field mt-1.5" /></label>
            </div>
            <button disabled={busy} className="btn-violet w-full">Créer la facture</button>
          </form>
        </Dialog>
      );
    }
    if (m.k === "newquote") {
      return (
        <div className="es-fade verre-voile fixed inset-0 z-[60] overflow-auto p-4" onMouseDown={(e) => e.target === e.currentTarget && close()}>
          <div role="dialog" aria-modal="true" aria-label="Nouveau devis" className="verre verre-fenetre mx-auto my-8 max-w-5xl rounded-3xl p-5 sm:p-8">
            <div className="mb-5 flex items-center justify-between gap-4">
              <h3 className="font-display text-lg font-bold">Devis pour {label(m.client)}</h3>
              <button onClick={close} aria-label="Fermer" className="flex h-9 w-9 items-center justify-center rounded-lg bg-white hover:bg-violet-100"><X className="h-4 w-4" /></button>
            </div>
            {m.lines ? (
              <QuoteEditor lines={m.lines} busy={busy} onSend={(lines) => run(() => act("quote.create", { client: m.client, lines }), "Devis envoyé, le client est prévenu").then((ok) => ok && close())}>
                <button type="button" className={`btn-ghost ${SM}`} onClick={() => setModal({ k: "newquote", client: m.client })}>Recommencer le choix</button>
              </QuoteEditor>
            ) : (
              <Configurator dark submitLabel="Continuer : vérifier les prix" onSubmit={(cart) => {
                const lines = quoteLines(cart, defaultCatalog());
                if (lines.length) setModal({ k: "newquote", client: m.client, lines });
              }} />
            )}
          </div>
        </div>
      );
    }
    return null;
  }

  return (
    <div>
      <div className={`grid gap-3 lg:grid-cols-[230px_minmax(0,1fr)] ${section === "dash" ? "xl:grid-cols-[230px_minmax(0,1fr)_250px]" : ""} 2xl:grid-cols-[230px_minmax(0,1fr)_270px]`}>
        <aside className="verre-panneau verre-menu min-w-0 self-start p-3 text-white/80 lg:flex lg:flex-col lg:p-4">
          <div className="mb-4 flex items-center justify-center rounded-xl bg-white px-4 py-3">
            <img src="/logo-euliorix-site.png" alt="Euliorix" width={1729} height={418} className="h-8 w-auto" />
          </div>
          <nav aria-label="Menu de l'espace" className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:flex lg:flex-1 lg:flex-col">
            {nav.map((it) => {
              const on = section === it.v || (it.v === "projets" && section === "projet");
              return (
                <button key={it.v} onClick={() => go(it.v)} aria-current={on ? "page" : undefined}
                  className={`flex min-w-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium leading-tight transition-colors [&_svg]:shrink-0 lg:whitespace-nowrap ${on ? "bg-spark/15 text-white [&_svg]:text-spark" : "text-white/70 hover:bg-white/5 hover:text-white"}`}>
                  {it.icon} {it.label}
                  {!!it.n && <span className="ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-spark px-1.5 font-display text-[11px] font-bold text-nuit">{it.n > 99 ? "99+" : it.n}</span>}
                </button>
              );
            })}
          </nav>
          <div className="mt-3 border-t border-white/10 pt-3">
            {!isTeam && <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-white/60 hover:bg-white/5 hover:text-white"><WhatsAppIcon className="h-[18px] w-[18px]" /> WhatsApp</a>}
            <div className="mt-1 flex items-center gap-3 rounded-xl bg-white/5 p-2.5 ring-1 ring-white/10">
              <label title="Changer ma photo" className="group relative h-11 w-11 shrink-0 cursor-pointer overflow-hidden rounded-full bg-spark/15 ring-2 ring-spark/40">
                {me.avatar ? (
                  <img src={me.avatar} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center font-display text-xs font-extrabold text-spark">{initials(isTeam ? me.full_name || me.email : me.company || me.full_name || me.email)}</span>
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-nuit/60 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"><Camera className="h-4 w-4 text-white" /></span>
                <input type="file" accept="image/*" className="sr-only" aria-label="Changer ma photo de profil" onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  try {
                    const data = await squarePhoto(f);
                    run(() => act("profile.avatar", { data }), "Photo mise à jour");
                  } catch { toast("Cette image n'a pas pu être lue"); }
                }} />
              </label>
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[13.5px] leading-tight text-white">{isTeam ? me.full_name || me.email : me.company || me.full_name || me.email}</b>
                <span className="mt-0.5 block text-[11.5px] text-white/50">{isTeam ? "Espace équipe" : "Espace client"}</span>
              </div>
            </div>
            <button onClick={signOut} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-violet px-3 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-spark hover:text-nuit"><LogOut className="h-3.5 w-3.5" /> Se déconnecter</button>
          </div>
        </aside>
        <div className="verre verre-panneau verre-centre min-w-0">
        <div style={{ height: bodyH ?? "auto" }} className="es-grow min-w-0 overflow-hidden">
        <div ref={bodyRef} className="@container min-w-0 p-4 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center gap-3">
            {section === "projet" && (
              <button onClick={() => go("projets")} aria-label="Retour aux projets" className="flex h-9 w-9 items-center justify-center rounded-lg bg-white ring-1 ring-violet-100 hover:bg-lavande"><ArrowLeft className="h-4 w-4" /></button>
            )}
            <h2 className="flex-1 text-xl font-bold sm:text-2xl">{titles[section] || ""}</h2>
            <button onClick={signOut} title={`Connecté : ${me.email}`} className="flex h-9 items-center gap-1.5 rounded-lg bg-white px-3 text-[13px] font-semibold ring-1 ring-violet-100 transition-colors hover:bg-lavande hover:text-violet"><LogOut className="h-4 w-4" /> <span className="max-sm:sr-only">Se déconnecter</span></button>
            <NotificationBell n={notif} onOpen={go} />
            <button onClick={refreshAll} disabled={refreshing} aria-busy={refreshing} aria-label="Recharger la page" title="Recharger la page" className="flex h-9 w-9 items-center justify-center rounded-lg bg-white ring-1 ring-violet-100 transition-colors hover:bg-lavande hover:text-violet disabled:cursor-wait"><RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin text-violet" : ""}`} /></button>
          </div>
          <div key={view} className="es-view">{content}</div>
        </div>
        </div>
        </div>
        <aside aria-label="En un coup d'œil" className={`verre-cote gap-3 sm:grid-cols-3 lg:col-start-2 xl:flex-col xl:self-start 2xl:col-start-3 2xl:row-start-1 2xl:flex ${section === "dash" ? "grid xl:col-start-3 xl:row-start-1 xl:flex" : "hidden"}`}>
          <Widgets {...widgets()} />
        </aside>
      </div>
      {modal && modalLayer(modal)}
      {toastMsg && <div role="status" className="es-toast fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-xl bg-nuit px-5 py-3 text-sm text-white shadow-2xl">{toastMsg}</div>}
    </div>
  );
}

/* ---------- Reçu de paiement ---------- */

/** Écrit un nombre entier en toutes lettres (français), comme sur les reçus officiels. */
function enLettres(n: number): string {
  const U = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
  const D = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante"];
  const moins100 = (x: number): string => {
    if (x < 20) return U[x];
    if (x < 70) return D[Math.floor(x / 10)] + (x % 10 === 1 ? " et un" : x % 10 ? "-" + U[x % 10] : "");
    if (x < 80) return "soixante" + (x === 71 ? " et onze" : "-" + U[x - 60]);
    return "quatre-vingt" + (x === 80 ? "s" : "-" + U[x - 80]);
  };
  const moins1000 = (x: number): string => {
    const c = Math.floor(x / 100), r = x % 100;
    const cent = c === 0 ? "" : c === 1 ? "cent" : U[c] + " cent" + (r === 0 ? "s" : "");
    return [cent, r ? moins100(r) : ""].filter(Boolean).join(" ");
  };
  n = Math.floor(Math.abs(n));
  if (n === 0) return "zéro";
  const parts: string[] = [];
  const mds = Math.floor(n / 1e9), mns = Math.floor((n % 1e9) / 1e6), ms = Math.floor((n % 1e6) / 1000), r = n % 1000;
  if (mds) parts.push(moins1000(mds) + (mds > 1 ? " milliards" : " milliard"));
  if (mns) parts.push(moins1000(mns) + (mns > 1 ? " millions" : " million"));
  if (ms) parts.push(ms === 1 ? "mille" : moins1000(ms).replace(/(cent|vingt)s$/, "$1") + " mille");
  if (r) parts.push(moins1000(r));
  return parts.join(" ");
}

/** Logo du moyen de paiement (Orange Money, MTN MoMo) ou, à défaut, une petite étiquette texte. */
const methodTag = (m: string) => {
  const o = ONLINE.find((x) => x.v === m);
  return o ? { img: o.img as string, w: o.w as number, logo: "" } : { img: "", w: 0, logo: m === "Espèces" ? "CASH" : m === "Virement" ? "VIR" : m.slice(0, 4).toUpperCase() };
};

/** Le reçu lui-même : document soigné, imprimable, aux couleurs d'Euliorix. */
export function ReceiptDoc({ p, inv, client, who }: { p: Payment; inv: Invoice; client?: Profile; who: string }) {
  // Total payé jusqu'à ce reçu inclus, et solde restant après lui.
  const upTo = inv.payments.filter((x) => x.status === "verifie" && (x.verified_at || "") <= (p.verified_at || "")).reduce((n, x) => n + x.amount, 0);
  const left = Math.max(0, inv.amount - upTo);
  const pct = inv.amount ? Math.min(100, Math.round((upTo / inv.amount) * 100)) : 100;
  const when = new Date(p.verified_at || p.created_at);
  const tag = methodTag(p.method);
  const ref = p.reference || p.note;
  const words = enLettres(p.amount);
  return (
    <article className="receipt relative overflow-hidden rounded-2xl bg-white shadow-xl shadow-violet/10 ring-1 ring-violet-100">
      {/* En-tête violet au motif Euliorix */}
      <header className="relative overflow-hidden bg-violet px-5 pb-5 pt-5 text-white" style={{ backgroundImage: "url(/motif.svg)", backgroundSize: "88px" }}>
        <span aria-hidden className="absolute -right-10 -top-12 h-40 w-40 rounded-full bg-spark/25 blur-2xl" />
        <div className="relative flex items-start justify-between gap-3">
          <span className="rounded-xl bg-white px-3 py-2 shadow-lg shadow-black/10">
            <img src="/logo-euliorix-site.png" alt="Euliorix" width={1729} height={418} className="h-6 w-auto" />
          </span>
          <span className="text-right">
            <span className="block text-[10.5px] font-bold uppercase tracking-[.18em] text-white/60">Reçu de paiement</span>
            <span className="mt-0.5 block font-display text-lg font-extrabold">{p.number}</span>
            <span className="block text-[12px] text-white/65">{fdate(when.toISOString())} · {when.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>
          </span>
        </div>
      </header>

      {/* Montant */}
      <section className="relative px-5 pb-4 pt-7 text-center">
        <span aria-hidden className={`absolute -top-3.5 right-5 z-10 rotate-[-8deg] rounded-lg border-[3px] bg-white px-2.5 py-1 font-display text-[11px] shadow-sm font-extrabold uppercase tracking-wider opacity-80 ${left === 0 ? "border-emerald-600 text-emerald-600" : "border-spark text-[#c77700]"}`}>
          {left === 0 ? "Solde réglé" : "Acompte reçu"}
        </span>
        <p className="text-[11px] font-bold uppercase tracking-[.16em] text-nuit/45">Montant reçu</p>
        <p className="mt-1 font-display text-4xl font-extrabold tracking-tight text-violet">{fcfa(p.amount)}</p>
        <p className="mx-auto mt-1.5 max-w-xs text-[12.5px] italic leading-snug text-nuit/55">Soit {words} francs CFA</p>
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[12px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
          <Check className="h-3.5 w-3.5" strokeWidth={3} /> Paiement vérifié
        </span>
      </section>

      {/* De / À */}
      <section className="mx-5 grid grid-cols-2 gap-3 border-t border-dashed border-violet-200 pt-4 text-[12.5px]">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-nuit/40">Reçu de</p>
          <p className="mt-1 font-semibold text-nuit">{who}</p>
          {client?.company && client.full_name && client.company !== who && <p className="text-nuit/60">{client.full_name}</p>}
          {client?.phone && <p className="text-nuit/60">{client.phone}</p>}
          {client?.email && <p className="break-all text-nuit/60">{client.email}</p>}
        </div>
        <div className="text-right">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-nuit/40">Émis par</p>
          <p className="mt-1 font-semibold text-nuit">Euliorix</p>
          <p className="text-nuit/60">{site.phone}</p>
          <p className="break-all text-nuit/60">{site.email}</p>
          <p className="text-nuit/60">euliorix.com</p>
        </div>
      </section>

      {/* Détails */}
      <section className="mx-5 mt-4 overflow-hidden rounded-xl ring-1 ring-violet-100">
        {([
          ["Facture", <span key="f"><b>{inv.number}</b><span className="block text-[12px] font-normal text-nuit/55">{inv.label}</span></span>],
          ["Payé par", <span key="m" className="inline-flex items-center gap-2">{tag.img ? <img src={tag.img} alt="" width={tag.w} height={160} className="h-6 w-auto rounded" /> : <span className="rounded-md bg-lavande px-1.5 py-0.5 font-display text-[10px] font-extrabold text-violet">{tag.logo}</span>}<b>{p.method}</b></span>],
          ...(ref ? [["Référence", <b key="r" className="break-all">{ref}</b>] as const] : []),
        ] as const).map(([k, v], n) => (
          <div key={k} className={`flex items-start justify-between gap-4 px-4 py-2.5 text-[13px] ${n % 2 ? "bg-lavande/40" : ""}`}>
            <span className="shrink-0 text-nuit/55">{k}</span>
            <span className="text-right">{v}</span>
          </div>
        ))}
      </section>

      {/* Où en est la facture */}
      <section className="mx-5 mt-4 rounded-xl bg-lavande/60 p-4">
        <div className="mb-1.5 flex justify-between text-[12px] font-semibold"><span className="text-nuit/60">Facture réglée à</span><span className="text-violet">{pct} %</span></div>
        <div className="h-2.5 overflow-hidden rounded-full bg-white ring-1 ring-violet-100">
          <div className={`h-full rounded-full ${left === 0 ? "bg-emerald-500" : "bg-gradient-to-r from-violet to-spark"}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <span className="rounded-lg bg-white p-2"><span className="block text-[10.5px] text-nuit/50">Montant facture</span><b className="text-[13px]">{fcfa(inv.amount)}</b></span>
          <span className="rounded-lg bg-white p-2"><span className="block text-[10.5px] text-nuit/50">Total payé</span><b className="text-[13px] text-emerald-700">{fcfa(upTo)}</b></span>
          <span className={`rounded-lg p-2 ${left === 0 ? "bg-emerald-600 text-white" : "bg-nuit text-white"}`}><span className="block text-[10.5px] text-white/65">Solde restant</span><b className="text-[13px]">{left === 0 ? "0 FCFA" : fcfa(left)}</b></span>
        </div>
        {left === 0 && <p className="mt-3 text-center text-[12.5px] font-semibold text-emerald-700">Facture entièrement réglée. Merci !</p>}
      </section>

      {/* Bas de ticket découpé */}
      <div aria-hidden className="relative mt-5 h-5">
        <span className="absolute -left-2.5 top-0 h-5 w-5 rounded-full bg-white ring-1 ring-violet-100" />
        <span className="absolute -right-2.5 top-0 h-5 w-5 rounded-full bg-white ring-1 ring-violet-100" />
        <span className="absolute inset-x-4 top-1/2 border-t-2 border-dashed border-violet-100" />
      </div>
      <footer className="px-5 pb-5 pt-2 text-center">
        <p className="font-display text-[15px] font-bold text-violet">Merci pour votre confiance ✦</p>
        <p className="mt-1 text-[11.5px] leading-relaxed text-nuit/50">
          Reçu {p.number} émis automatiquement par votre espace client Euliorix,<br className="hidden sm:inline" /> après vérification du paiement. À conserver.
        </p>
      </footer>
    </article>
  );
}

/** Rappel de la facture : montant, déjà payé, reste. */
function InvoiceSummary({ inv, who }: { inv: Invoice; who?: string }) {
  const left = leftOf(inv);
  return (
    <div className="rounded-xl bg-lavande p-4">
      <p className="text-sm">{who && <b>{who} · </b>}{inv.label}<span className="block text-[13px] font-medium text-nuit/55">{inv.number}</span></p>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <span className="rounded-lg bg-white p-2"><span className="block text-[11px] text-nuit/50">Facture</span><b className="text-[13px]">{fcfa(inv.amount)}</b></span>
        <span className="rounded-lg bg-white p-2"><span className="block text-[11px] text-nuit/50">Déjà payé</span><b className="text-[13px] text-emerald-700">{fcfa(inv.paid)}</b></span>
        <span className="rounded-lg bg-white p-2"><span className="block text-[11px] text-nuit/50">Reste</span><b className="text-[13px] text-[#8a5300]">{fcfa(left)}</b></span>
      </div>
    </div>
  );
}

/** L'équipe enregistre des espèces remises en main propre : le reçu part aussitôt chez le client. */
function CashDialog({ inv, who, busy, onClose, onSave }: { inv: Invoice; who: string; busy: boolean; onClose: () => void; onSave: (d: { amount: number; note: string; idem: string }) => void }) {
  const [amount, setAmount] = useState(leftOf(inv));
  const idem = useRef(newIdem());
  return (
    <Dialog title="Espèces reçues" onClose={onClose}>
      <InvoiceSummary inv={inv} who={who} />
      <form className="mt-4" onSubmit={(e) => { e.preventDefault(); onSave({ amount, note: String(new FormData(e.currentTarget).get("note") || ""), idem: idem.current }); }}>
        <label className="block text-sm font-semibold">Montant reçu (FCFA)
          <input type="number" required min={100} max={leftOf(inv)} step={1} value={Number.isNaN(amount) ? "" : amount} onChange={(e) => setAmount(e.target.valueAsNumber)} className="field mt-1.5" />
        </label>
        <label className="mt-3 block text-sm font-semibold">Note (facultatif)<input name="note" maxLength={300} placeholder="Par exemple : remis au bureau" className="field mt-1.5" /></label>
        <p className="mt-3 rounded-xl bg-spark/15 px-4 py-3 text-[13px]">Enregistrez seulement l&apos;argent que vous avez en main : le client reçoit son reçu tout de suite. Pour un transfert, attendez que le client signale son dépôt.</p>
        <button disabled={busy} className="btn-violet mt-4 w-full">Enregistrer le paiement</button>
      </form>
    </Dialog>
  );
}

/** Choix du montant : tout le reste, la moitié, ou un autre montant. */
function AmountPicker({ left, value, onChange }: { left: number; value?: number; onChange?: (n: number) => void }) {
  const half = Math.ceil(left / 2 / 100) * 100;
  const [mode, setMode] = useState<"tout" | "moitie" | "autre">("tout");
  const [other, setOther] = useState("");
  const amount = mode === "tout" ? left : mode === "moitie" ? half : Number(other.replace(/\D/g, "")) || 0;
  useEffect(() => { onChange?.(amount); }, [amount, onChange]);
  const opts: { v: typeof mode; l: string; sub: string }[] = [
    { v: "tout", l: "Tout le reste", sub: fcfa(left) },
    ...(left >= 200 ? [{ v: "moitie" as const, l: "La moitié", sub: fcfa(half) }] : []),
    { v: "autre", l: "Un autre montant", sub: "à saisir" },
  ];
  return (
    <div>
      <p className="text-sm font-semibold">Combien voulez-vous payer maintenant ?</p>
      <div className={`mt-2 grid gap-2 ${opts.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        {opts.map((o) => (
          <button key={o.v} type="button" onClick={() => setMode(o.v)}
            className={`rounded-xl border-2 p-3 text-left transition-colors ${mode === o.v ? "border-violet bg-lavande/50" : "border-violet-100 hover:border-violet-300"}`}>
            <span className={`block text-[13px] font-semibold ${mode === o.v ? "text-violet" : "text-nuit"}`}>{o.l}</span>
            <span className="block text-xs text-nuit/55">{o.sub}</span>
          </button>
        ))}
      </div>
      {mode === "autre" && (
        <label className="mt-3 block text-sm font-semibold">Montant en FCFA
          <input autoFocus inputMode="numeric" value={other} onChange={(e) => setOther(e.target.value)} placeholder={`Entre 100 et ${left}`} className="field mt-1.5 !text-lg" />
        </label>
      )}
      <input type="hidden" name="amount" value={amount} />
      {mode === "autre" && amount > left && <p className="mt-1.5 text-[13px] font-medium text-red-700">Ce montant dépasse le reste à payer ({fcfa(left)}).</p>}
    </div>
  );
}

/** Montant minimal d'un paiement en ligne accepté par SasPay (FCFA). */
const ONLINE_MIN = 200;
/** Clé unique d'un essai de paiement : renvoyée telle quelle si la même demande repart (double clic, réseau coupé). */
const newIdem = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);
/** 9 chiffres d'un numéro camerounais saisi avec ou sans +237, espaces ou points. */
const cmDigits = (v: string) => {
  let d = v.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 12 && d.startsWith("237")) d = d.slice(3);
  return d;
};

type PayStep = "saisie" | "envoi" | "attente" | "page" | "ok" | "echec" | "expire" | "annule";

/** Fenêtre « Payer la facture » : Mobile Money sans quitter le site (SasPay) ou, déjà payé autrement, le signaler. */
function PayDialog({ inv, online, phone: myPhone, onClose, onPaid, busy, onDeclare }: { inv: Invoice; online: boolean; phone: string; onClose: () => void; onPaid: (paymentId: string) => void; busy: boolean; onDeclare: (d: { amount: number; method: string; reference: string }) => void }) {
  // L'argent déjà signalé et pas encore vérifié est mis de côté : on ne propose pas de le payer deux fois.
  const held = sumOf(inv.payments.filter((p) => p.status === "en_attente" && p.channel === "manuel"));
  const left = Math.max(0, leftOf(inv) - held);
  const [amount, setAmount] = useState(left);
  const [method, setMethod] = useState<string>(ONLINE[0].v);
  const [phone, setPhone] = useState(() => (/^6\d{8}$/.test(cmDigits(myPhone || "")) ? cmDigits(myPhone) : ""));
  const [tab, setTab] = useState<"ligne" | "deja">(online ? "ligne" : "deja");
  const [err, setErr] = useState("");
  const [step, setStep] = useState<PayStep>("saisie");
  const [payId, setPayId] = useState("");
  const [pageUrl, setPageUrl] = useState("");
  const [tips, setTips] = useState<string[]>([]);
  const [otpHelp, setOtpHelp] = useState("");
  const [otp, setOtp] = useState("");
  const [resumed, setResumed] = useState(false);
  const idem = useRef(newIdem());
  const digits = cmDigits(phone);
  const phoneOk = /^6\d{8}$/.test(digits);
  const tooSmall = amount < ONLINE_MIN;
  const bad = tooSmall || amount > left || !phoneOk || (!!otpHelp && otp.trim().length < 3);
  const opName = method === "MTN MoMo" ? "MTN Mobile Money" : "Orange Money";

  async function payOnline() {
    if (step === "envoi") return; // bouton déjà désactivé : garde-fou contre un double envoi
    setErr("");
    setStep("envoi");
    const r = await post("/api/paiement", { invoice: inv.id, amount, method, phone: digits, idem: idem.current, otp: otpHelp ? otp : undefined });
    if (r.error) {
      // Le code de paiement de l'opérateur est requis : le corps de la demande change, donc nouvelle clé d'essai.
      if (typeof r.otp === "string") {
        setOtpHelp(r.otp);
        idem.current = newIdem();
      }
      setErr(String(r.error));
      setStep("saisie");
      return;
    }
    setPayId(String(r.id));
    setResumed(!!r.resumed);
    setTips(Array.isArray(r.instructions) ? (r.instructions as unknown[]).filter((x): x is string => typeof x === "string") : []);
    if (typeof r.url === "string" && r.url) {
      setPageUrl(r.url);
      setStep("page");
    } else setStep("attente");
  }

  // Suivi automatique : on demande l'état au serveur (qui interroge SasPay) jusqu'au résultat final.
  useEffect(() => {
    if (!payId || (step !== "attente" && step !== "page")) return;
    let stop = false;
    let timer = 0;
    const tick = async () => {
      try {
        const res = await fetch(`/api/paiement?id=${encodeURIComponent(payId)}`, { cache: "no-store" });
        const j = (await res.json().catch(() => ({}))) as { state?: string };
        if (stop) return;
        if (j.state === "ok") return setStep("ok");
        if (j.state === "echec") return setStep("echec");
        if (j.state === "expire") return setStep("expire");
      } catch {
        /* coupure réseau : on réessaie au prochain passage */
      }
      if (!stop) timer = window.setTimeout(tick, 4000);
    };
    timer = window.setTimeout(tick, 3000);
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [payId, step]);

  useEffect(() => {
    if (step === "ok" && payId) onPaid(payId);
  }, [step, payId, onPaid]);

  /** Nouvel essai : nouvelle clé, mêmes choix. */
  function retry() {
    idem.current = newIdem();
    setPayId("");
    setPageUrl("");
    setTips([]);
    setErr("");
    setResumed(false);
    setStep("saisie");
  }

  const live = step === "envoi" || step === "attente" || step === "page";

  return (
    <Dialog title="Payer la facture" onClose={onClose}>
      <InvoiceSummary inv={inv} />
      {held > 0 && step === "saisie" && <p className="mt-4 rounded-xl bg-spark/15 px-4 py-3 text-[13px]"><b>{fcfa(held)} en cours de vérification.</b> {left > 0 ? `Il reste ${fcfa(left)} à payer.` : "Vous n'avez rien à payer pour l'instant : votre reçu apparaîtra dès que nous aurons retrouvé votre dépôt."}</p>}
      {left <= 0 && step === "saisie" ? null : <>
      {step === "saisie" && (
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-lavande p-1">
          {([["ligne", "Payer maintenant"], ["deja", "J'ai déjà payé"]] as const).map(([v, l]) => (
            <button key={v} type="button" onClick={() => setTab(v)} className={`rounded-lg py-2 text-sm font-semibold transition-colors ${tab === v ? "bg-white text-violet shadow-sm" : "text-nuit/60 hover:text-violet"}`}>{l}</button>
          ))}
        </div>
      )}

      {tab === "ligne" ? (
        step === "saisie" || step === "envoi" ? (
          <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (!bad && online) payOnline(); }}>
            <fieldset disabled={step === "envoi"} className="contents">
              <AmountPicker left={left} onChange={setAmount} />
              <p id="pay-op" className="mt-4 text-sm font-semibold">Avec quoi voulez-vous payer ?</p>
              <div role="radiogroup" aria-labelledby="pay-op" className="mt-2 grid grid-cols-2 gap-2">
                {ONLINE.map((o) => (
                  <button key={o.v} type="button" role="radio" aria-checked={method === o.v} onClick={() => { setMethod(o.v); setOtpHelp(""); setOtp(""); }}
                    className={`flex flex-col items-center gap-2 rounded-xl border-2 p-3 text-center transition-colors ${method === o.v ? "border-violet bg-lavande/50" : "border-violet-100 hover:border-violet-300"}`}>
                    <img src={o.img} alt="" width={o.w} height={160} className="h-11 w-auto rounded-lg" />
                    <span className={`text-[14px] ${method === o.v ? "font-semibold text-violet" : ""}`}>{o.v}</span>
                  </button>
                ))}
              </div>
              <label className="mt-4 block text-sm font-semibold">Numéro {method}
                <div className="mt-1.5 flex items-stretch overflow-hidden rounded-xl border border-violet-200 bg-white focus-within:border-violet focus-within:ring-2 focus-within:ring-violet/20">
                  <span className="flex items-center bg-lavande px-3 text-[15px] font-semibold text-nuit/70">+237</span>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel-national" maxLength={16} required placeholder="6 70 00 00 00"
                    aria-invalid={!!phone && !phoneOk} aria-describedby="pay-phone-help" className="min-w-0 flex-1 px-3 py-3 text-lg outline-none" />
                </div>
              </label>
              <p id="pay-phone-help" className={`mt-1.5 text-[12px] ${phone && !phoneOk ? "font-medium text-red-700" : "text-nuit/50"}`}>
                {phone && !phoneOk ? "Saisissez les 9 chiffres de votre numéro, qui commence par 6." : "La demande de paiement arrive sur ce téléphone."}
              </p>
              {otpHelp && (
                <div className="mt-3 rounded-xl bg-spark/15 px-4 py-3 text-[13px]">
                  <p>{otpHelp}</p>
                  <label className="mt-2 block font-semibold">Code de paiement reçu de l&apos;opérateur
                    <input value={otp} onChange={(e) => setOtp(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={16} className="field mt-1.5" />
                  </label>
                  <p className="mt-1 text-[12px] text-nuit/60">Ce n&apos;est pas votre code secret Mobile Money : ne le saisissez jamais ici.</p>
                </div>
              )}
              {tooSmall && amount <= left && <p className="mt-3 rounded-xl bg-spark/15 px-4 py-3 text-[13px]">Le paiement en ligne commence à {fcfa(ONLINE_MIN)}. En dessous, payez par transfert puis utilisez « J&apos;ai déjà payé ».</p>}
              {!online && <p className="mt-3 rounded-xl bg-spark/15 px-4 py-3 text-[13px]">Le paiement en ligne sera bientôt disponible. En attendant, payez par transfert puis utilisez « J&apos;ai déjà payé ».</p>}
              {err && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{err}</p>}
              <button type="submit" disabled={!online || bad || step === "envoi"} aria-busy={step === "envoi"} className="btn-spark mt-5 w-full !py-3.5 text-base disabled:opacity-50">
                {step === "envoi" ? "Envoi de la demande…" : <>Payer {fcfa(amount)}</>}
              </button>
            </fieldset>
            <p className="mt-2 text-center text-xs text-nuit/50">Paiement sécurisé par SasPay. Vous validez sur votre téléphone avec votre code secret : il n&apos;est jamais demandé ici.</p>
          </form>
        ) : (
          <div className="mt-5 text-center" aria-live="polite">
            {(step === "attente" || step === "page") && (
              <>
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-lavande">
                  <Phone className="h-7 w-7 animate-pulse text-violet" />
                </div>
                {step === "attente" ? (
                  <>
                    <p className="mt-4 font-display text-lg font-bold">Validez sur votre téléphone</p>
                    <p className="mt-1 text-[14px] text-nuit/70">
                      {resumed ? "Une demande de paiement est déjà en cours pour cette facture. " : ""}
                      Une demande {opName} de <b>{fcfa(amount)}</b> a été envoyée au <b className="whitespace-nowrap">+237 {digits.replace(/(\d)(\d{2})(\d{2})(\d{2})(\d{2})/, "$1 $2 $3 $4 $5")}</b>. Confirmez-la avec votre code secret.
                    </p>
                    {tips.length > 0 && <ul className="mx-auto mt-3 max-w-sm list-disc space-y-1 pl-5 text-left text-[13px] text-nuit/70">{tips.map((t) => <li key={t}>{t}</li>)}</ul>}
                    <p className="mt-2 text-[12px] text-nuit/50">Pas de demande reçue ? Vérifiez que le téléphone est allumé et a du réseau ; sur certains téléphones, composez le menu {opName}.</p>
                  </>
                ) : (
                  <>
                    <p className="mt-4 font-display text-lg font-bold">Terminez le paiement chez {opName}</p>
                    <p className="mt-1 text-[14px] text-nuit/70">L&apos;opérateur demande de confirmer sur sa page sécurisée. Elle s&apos;ouvre dans une petite fenêtre ; cette page se met à jour toute seule.</p>
                    <button type="button" className="btn-spark mt-4 w-full !py-3" onClick={() => window.open(pageUrl, "saspay", "popup,width=480,height=760,noopener,noreferrer")}>
                      Ouvrir la page {opName} <ExternalLink className="h-4 w-4" />
                    </button>
                    <a href={pageUrl} rel="noopener noreferrer" className="mt-2 inline-block text-[13px] font-semibold text-violet underline">La fenêtre ne s&apos;ouvre pas ? Continuer dans cet onglet</a>
                  </>
                )}
                <p className="mt-4 flex items-center justify-center gap-2 text-[13px] font-semibold text-violet"><RefreshCw className="h-4 w-4 animate-spin" /> En attente de confirmation…</p>
                <button type="button" className="btn-ghost mt-4 w-full" onClick={() => setStep("annule")}>Annuler</button>
              </>
            )}
            {step === "ok" && (
              <>
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100"><Check className="h-8 w-8 text-emerald-700" strokeWidth={3} /></div>
                <p className="mt-4 font-display text-lg font-bold">Paiement confirmé, merci !</p>
                <p className="mt-1 text-[14px] text-nuit/70">{fcfa(amount)} reçus. Votre reçu s&apos;ouvre…</p>
              </>
            )}
            {(step === "echec" || step === "expire" || step === "annule") && (
              <>
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50"><X className="h-8 w-8 text-red-700" strokeWidth={3} /></div>
                <p className="mt-4 font-display text-lg font-bold">
                  {step === "echec" ? "Le paiement n'a pas abouti" : step === "expire" ? "La demande a expiré" : "Paiement annulé"}
                </p>
                <p className="mt-1 text-[14px] text-nuit/70">
                  {step === "echec" && "La demande a été refusée ou a échoué (solde insuffisant, code incorrect ou demande rejetée). Aucun montant n'a été validé."}
                  {step === "expire" && "Nous n'avons pas reçu de confirmation à temps. Si vous l'avez validée quand même, elle sera prise en compte et votre reçu apparaîtra ici."}
                  {step === "annule" && "Vous avez arrêté l'attente. Si vous validez quand même la demande sur votre téléphone, le paiement sera pris en compte et votre reçu apparaîtra ici."}
                </p>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  <button type="button" className="btn-spark !py-3" onClick={retry}><RotateCcw className="h-4 w-4" /> Réessayer</button>
                  <button type="button" className="btn-ghost !py-3" onClick={onClose}>Fermer</button>
                </div>
              </>
            )}
            {live && <span className="sr-only">Paiement en cours</span>}
          </div>
        )
      ) : (
        <form className="mt-4" onSubmit={(e) => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          onDeclare({ amount: Number(d.amount), method: d.method, reference: d.reference });
        }}>
          <p className="mb-3 rounded-xl bg-lavande/60 px-4 py-3 text-[13px] text-nuit/75">
            Vous avez envoyé l&apos;argent par transfert Orange Money ou MTN MoMo au <b className="whitespace-nowrap">{site.phone}</b>, ou par virement ? Signalez votre dépôt ici avec sa référence : nous la retrouvons dans nos relevés, puis votre reçu apparaît dans votre espace.
          </p>
          <AmountPicker left={left} />
          <label className="mt-4 block text-sm font-semibold">Comment avez-vous payé ?
            <select name="method" className="field mt-1.5">{DEPOSIT.map((x) => <option key={x}>{x}</option>)}</select>
          </label>
          <label className="mt-3 block text-sm font-semibold">Référence de la transaction
            <input name="reference" required minLength={4} maxLength={80} autoComplete="off" placeholder="Le code reçu par SMS (ou sur l'avis de virement)" className="field mt-1.5" />
          </label>
          <p className="mt-1.5 text-[12px] text-nuit/50">Sans référence exacte, nous ne pouvons pas retrouver votre dépôt.</p>
          <button disabled={busy} className="btn-violet mt-5 w-full !py-3.5 text-base">Signaler mon dépôt</button>
          <p className="mt-3 text-center text-[12px] text-nuit/50">Vous payez en espèces ? Remettez l&apos;argent à l&apos;équipe : elle l&apos;enregistre et votre reçu apparaît ici.</p>
        </form>
      )}
      </>}
    </Dialog>
  );
}

/** Sujets proposés pour un nouveau message : un clic remplit le sujet, modifiable ensuite. */
const TOPICS = ["Modifier un texte ou une photo", "Un problème sur mon site", "Une question sur une facture", "Ajouter une nouvelle page", "Autre question"];

function TopicPicker() {
  const [subject, setSubject] = useState("");
  return (
    <div>
      <p className="text-sm font-semibold">De quoi s&apos;agit-il ?</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {TOPICS.map((t) => {
          const on = subject === t;
          return (
            <button key={t} type="button" onClick={() => setSubject(t)}
              className={`flex items-center gap-2.5 rounded-xl border-2 px-3.5 py-2.5 text-left text-[14px] transition-colors ${on ? "border-violet bg-lavande/50 font-semibold text-violet" : "border-violet-100 hover:border-violet-300"}`}>
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-violet bg-violet text-white" : "border-violet-200"}`}>{on && <Check className="h-3 w-3" strokeWidth={3.5} />}</span>
              {t}
            </button>
          );
        })}
      </div>
      <label className="mt-3 block text-[13px] font-semibold text-nuit/60">Sujet (vous pouvez le modifier)
        <input name="subject" required minLength={2} maxLength={150} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Choisissez une case ci-dessus ou écrivez ici" className="field mt-1.5 !text-base" />
      </label>
    </div>
  );
}

/** Zone de texte avec une aide et, au besoin, des phrases à ajouter en un clic. */
function EasyText({ name, label, help, placeholder, ideas = [] }: { name: string; label: string; help: string; placeholder: string; ideas?: string[] }) {
  const [v, setV] = useState("");
  const add = (t: string) => setV((m) => (m.includes(t) ? m : `${m.trim()}${m.trim() ? "\n" : ""}${t}`));
  return (
    <div>
      <label className="block text-sm font-semibold">{label}
        <textarea name={name} required rows={4} maxLength={3000} value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} className="field mt-1.5 !text-base" />
      </label>
      <p className="mt-1.5 text-[13px] text-nuit/55">{help}</p>
      {ideas.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {ideas.map((t) => {
            const used = v.includes(t);
            return (
              <button key={t} type="button" disabled={used} onClick={() => add(t)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${used ? "bg-violet text-white" : "bg-lavande text-violet hover:bg-violet-100"}`}>
                {used ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />} {t}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}


/** Où en est un devis : demande, envoyé, signé (ou refusé). */
function QuoteSteps({ status, team }: { status: Quote["status"]; team: boolean }) {
  const steps = [team ? "Demande" : "Demandé", "Envoyé", status === "refuse" ? "Refusé" : "Signé"];
  const at = status === "demande" ? 0 : status === "a_signer" ? 1 : 2;
  const bad = status === "refuse";
  return (
    <div className="w-[170px]">
      <div className="flex items-center">
        {steps.map((_, i) => (
          <span key={i} className="flex flex-1 items-center last:flex-none">
            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white ${i < at || (i === at && at === 2) ? (bad && i === 2 ? "bg-nuit/40" : "bg-emerald-500") : i === at ? "bg-spark ring-4 ring-spark/20" : "bg-lavande ring-1 ring-violet-100"}`}>
              {(i < at || (i === 2 && at === 2)) && (bad && i === 2 ? <X className="h-3 w-3" strokeWidth={3} /> : <Check className="h-3 w-3" strokeWidth={3} />)}
            </span>
            {i < steps.length - 1 && <span className={`mx-1 h-0.5 flex-1 rounded-full ${i < at ? "bg-emerald-500" : "bg-violet-100"}`} />}
          </span>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[10.5px] font-semibold">
        {steps.map((l, i) => <span key={l} className={i === at ? (bad ? "text-nuit/60" : at === 2 ? "text-emerald-700" : "text-[#8a5300]") : "text-nuit/40"}>{l}</span>)}
      </div>
    </div>
  );
}

/** Recadre la photo en carré 160×160 et la compresse en JPEG (quelques dizaines de Ko). */
async function squarePhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const c = document.createElement("canvas");
  c.width = c.height = 160;
  c.getContext("2d")!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 160, 160);
  bmp.close();
  return c.toDataURL("image/jpeg", 0.85);
}

function QuoteDoc({ q, client }: { q: Quote; client?: Profile }) {
  const t = linesTotals(q.lines);
  return (
    <div className="rounded-xl p-5 text-sm ring-1 ring-violet-100">
      <div className="mb-4 flex justify-between gap-4">
        <div><b className="font-display text-violet">Euliorix</b><div className="mt-0.5 text-[13px] font-medium text-nuit/55">Devis {q.number} · {fdate(q.created_at)}</div></div>
        {client && <div className="text-right"><b>{client.company || client.full_name}</b><div className="text-nuit/55">{client.full_name}</div></div>}
      </div>
      {q.lines.map((l, k) => (
        <div key={k} className="flex justify-between gap-4 border-t border-violet-100/70 py-2">
          <span>{l.name}{l.q > 1 ? ` × ${l.q}` : ""}{l.from && <span className="text-xs text-nuit/50"> (à partir de)</span>}</span>
          <span className="whitespace-nowrap">{fcfa(l.price * l.q)}{l.unit === "mois" ? " / mois" : ""}</span>
        </div>
      ))}
      <div className="flex justify-between border-t-2 border-violet-100 py-2"><b>Total du projet</b><b>{fcfa(t.once)}</b></div>
      {t.month > 0 && <div className="flex justify-between py-1"><span>Abonnement</span><span>{fcfa(t.month)} / mois</span></div>}
      {t.once > 0 && <div className="flex justify-between py-1"><span>Acompte à la commande (50 %)</span><b className="text-violet">{fcfa(t.deposit)}</b></div>}
      {t.once > 0 && <div className="flex justify-between py-1"><span>Solde à la mise en ligne</span><span>{fcfa(t.once - t.deposit)}</span></div>}
      <p className="mt-3 text-xs text-nuit/50">Prix en FCFA, valables {q.status === "a_signer" ? `jusqu'au ${fdate(quoteDeadline(q))}` : "30 jours"}. Solde à la mise en ligne. Deux séries de modifications incluses.{q.signer ? ` Signé en ligne par ${q.signer} le ${fdate(q.signed_at || q.created_at)}.` : ""}</p>
    </div>
  );
}
