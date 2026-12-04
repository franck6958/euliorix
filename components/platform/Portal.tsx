"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Camera, Check, Clock, CreditCard, ExternalLink, Eye, FileText, Folder, Home, Inbox, LayoutGrid, LogOut, Mail, MessageCircle,
  Pencil, Phone, Plus, Printer, Receipt, RefreshCw, RotateCcw, Search, Trash2, User as UserIcon, Users, Wallet, X,
} from "lucide-react";
import { site, whatsappUrl } from "@/lib/data";
import { STAGES, defaultCatalog, fcfa, linesTotals, quoteLines, type Cart, type QuoteLine } from "@/lib/platform";
import { fdate, initials } from "@/lib/demo";
import { Configurator } from "./Configurator";
import { Badge, Card, CardHead, Empty, Kpi, Progress, SM, Stages, Table, Timeline, Todo } from "./ui";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { Turnstile, type TurnstileHandle } from "@/components/Turnstile";

/* ---------- Types des données en base ---------- */
type Profile = { id: string; email: string; full_name: string; company: string; phone: string; role: "client" | "equipe"; notif_wa: boolean; notif_mail: boolean; created_at: string; deleted_at: string | null; avatar?: string | null };
type PEvent = { id: string; project_id: string; body: string; created_at: string };
type Deliverable = { id: string; project_id: string; name: string; url: string; status: "a_valider" | "valide" | "modifs"; note: string; created_at: string };
type Project = { id: string; client_id: string; name: string; stage: number; start_date: string; eta: string | null; mods_left: number; created_at: string; project_events: PEvent[]; deliverables: Deliverable[] };
type Quote = { id: string; number: string; client_id: string; status: "demande" | "a_signer" | "signe" | "refuse"; lines: QuoteLine[]; signer: string | null; signed_at: string | null; project_id: string | null; created_at: string };
type Invoice = { id: string; number: string; client_id: string; quote_id: string | null; label: string; amount: number; due: string; status: "a_payer" | "payee"; paid_at: string | null; method: string | null; created_at: string };
type Msg = { id: string; ticket_id: string; author_id: string; from_team: boolean; body: string; created_at: string };
type Ticket = { id: string; client_id: string; subject: string; status: "ouvert" | "resolu"; created_at: string; messages: Msg[] };
type Lead = { id: string; name: string; email: string; phone: string; project_type: string; budget: string; delay: string; message: string; status: "nouveau" | "contacte" | "converti"; created_at: string };
type Data = { profiles: Profile[]; projects: Project[]; quotes: Quote[]; invoices: Invoice[]; tickets: Ticket[]; leads: Lead[] };

type Modal =
  | { k: "sign"; id: string }
  | { k: "quote"; id: string }
  | { k: "howpay"; id: string }
  | { k: "receipt"; id: string }
  | { k: "markpaid"; id: string }
  | { k: "modifs"; id: string }
  | { k: "deliver"; pid: string }
  | { k: "note"; pid: string }
  | { k: "ticket" }
  | { k: "invoice"; client?: string }
  | { k: "newquote"; client: string }
  | { k: "editclient"; id: string }
  | { k: "delclients"; ids: string[]; purge?: boolean }
  | null;

const today = () => new Date().toISOString().slice(0, 10);
const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : "");
const sumOf = (xs: { amount: number }[]) => xs.reduce((n, x) => n + x.amount, 0);
const ERR: [RegExp, string][] = [
  [/signups not allowed|user not found/i, "Aucun espace n'existe encore avec ces informations. Choisissez « Créer mon espace »."],
  [/rate limit|too many|security purposes/i, "Trop de demandes en peu de temps. Réessayez dans quelques minutes."],
  [/invalid.*email|email.*invalid/i, "Cette adresse e-mail ne semble pas valide."],
  [/token has expired|invalid.*(otp|token)|otp.*(expired|invalid)/i, "Code incorrect ou expiré. Vérifiez les chiffres ou demandez un nouveau code."],
];
const nice = (e: unknown) => {
  const m = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : String(e);
  return ERR.find(([r]) => r.test(m))?.[1] ?? m;
};

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="es-fade fixed inset-0 z-[60] grid place-items-center bg-nuit/55 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="es-pop max-h-[90vh] w-full max-w-lg overflow-auto rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-4 px-6 pt-5">
          <h3 className="font-display text-lg font-bold">{title}</h3>
          <button onClick={onClose} aria-label="Fermer" className="flex h-9 w-9 items-center justify-center rounded-lg bg-lavande hover:bg-violet-100"><X className="h-4 w-4" /></button>
        </div>
        <div className="px-6 pb-6 pt-4">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Échanges avec le serveur (base Turso, jamais appelée depuis le navigateur) ---------- */
type Result = { error: string | null; [k: string]: unknown };
async function post(url: string, body: unknown): Promise<Result> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ...json, error: res.ok ? null : String(json.error || "Une erreur est survenue") };
  } catch {
    return { error: "Connexion impossible. Vérifiez votre accès à Internet." };
  }
}
/** Action dans l'espace : le serveur vérifie les droits (client ou équipe) avant d'écrire. */
const act = (action: string, payload: Record<string, unknown> = {}) => post("/api/espace", { action, ...payload });
const signOut = () => post("/api/auth/logout", {}).then(() => window.location.reload());

/* =================================================================== */
export function Portal() {
  const [signedIn, setSignedIn] = useState<boolean | undefined>(undefined);
  const [initial, setInitial] = useState<{ uid: string; data: Data } | null>(null);

  const check = useCallback(async () => {
    try {
      const r = await fetch("/api/espace", { cache: "no-store" });
      const j = (await r.json()) as { user: { id: string } | null; data?: Data };
      if (j.user && j.data) setInitial({ uid: j.user.id, data: j.data });
      setSignedIn(Boolean(j.user));
    } catch {
      setSignedIn(false);
    }
  }, []);
  useEffect(() => { check(); }, [check]);

  if (signedIn === undefined) {
    return <div className="flex h-64 items-center justify-center rounded-3xl bg-lavande/60"><div className="h-9 w-9 animate-spin rounded-full border-4 border-violet-100 border-t-violet" /></div>;
  }
  return signedIn && initial ? <Workspace uid={initial.uid} initial={initial.data} /> : <AuthCard onSignedIn={check} />;
}

/* ---------- Connexion / inscription : Google ou code par e-mail (gratuits) ---------- */

function GoogleIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={className}>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** Six cases pour le code reçu par e-mail : saisie, collage et retour arrière fluides. */
function OtpInput({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]).current;
  const set = (i: number, d: string) => {
    const chars = value.padEnd(6, " ").split("");
    chars[i] = d || " ";
    onChange(chars.join("").replace(/\s+$/, ""));
  };
  return (
    <div className="flex justify-between gap-2" onPaste={(e) => {
      const digits = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
      if (!digits) return;
      e.preventDefault();
      onChange(digits);
      boxes[Math.min(digits.length, 5)]?.focus();
    }}>
      {Array.from({ length: 6 }, (_, i) => (
        <input
          key={i}
          ref={(el) => { boxes[i] = el; }}
          value={value[i]?.trim() || ""}
          disabled={disabled}
          autoFocus={i === 0}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={1}
          aria-label={`Chiffre ${i + 1} du code`}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, "").slice(-1);
            set(i, d);
            if (d) boxes[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !value[i]?.trim()) boxes[i - 1]?.focus();
            if (e.key === "ArrowLeft") boxes[i - 1]?.focus();
            if (e.key === "ArrowRight") boxes[i + 1]?.focus();
          }}
          className="h-14 w-full min-w-0 rounded-xl border-2 border-violet-100 bg-white text-center font-display text-2xl font-bold text-violet transition-colors focus:border-violet focus:bg-lavande/50 focus:outline-none disabled:opacity-60"
        />
      ))}
    </div>
  );
}

type Pending = { target: string; meta?: Record<string, string> };

function AuthCard({ onSignedIn }: { onSignedIn: () => void }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [busy, setBusy] = useState<"google" | "send" | "verify" | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const turnstile = useRef<TurnstileHandle>(null);

  // Retour de Google en échec (?erreur=google)
  useEffect(() => {
    const u = new URL(window.location.href);
    if (u.searchParams.get("erreur") === "google") {
      setError("La connexion avec Google n'a pas abouti (ou n'est pas encore activée). Recevez plutôt un code par e-mail.");
      u.searchParams.delete("erreur");
      window.history.replaceState(null, "", u.toString());
    }
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);

  function google() {
    setBusy("google");
    setError(null);
    window.location.href = "/api/auth/google";
  }

  async function sendCode(p: Pending) {
    setError(null);
    if (!captcha) return setError("Merci de patienter : la vérification anti-robot n'est pas encore terminée.");
    setBusy("send");
    const { error } = await post("/api/auth/code", { channel: "email", target: p.target, mode, captcha });
    turnstile.current?.reset(); // un jeton ne sert qu'une fois : on en prépare un nouveau
    setBusy(null);
    if (error) return setError(nice(error));
    setPending(p);
    setCode("");
    setWait(60);
  }

  async function verify(token: string) {
    if (!pending || token.length !== 6) return;
    setBusy("verify");
    setError(null);
    const { error } = await post("/api/auth/verify", { channel: "email", target: pending.target, code: token, meta: pending.meta });
    setBusy(null);
    if (error) { setError(nice(error)); setCode(""); return; }
    onSignedIn();
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const meta = mode === "signup" ? { full_name: d.name?.trim() || "", company: d.company?.trim() || "", phone: d.phone?.trim() || "" } : undefined;
    return sendCode({ target: d.email.trim().toLowerCase(), meta });
  }

  const reset = () => { setPending(null); setCode(""); setError(null); };

  return (
    <div className="es-pop cut cut-lg grid overflow-hidden rounded-3xl ring-1 ring-violet-100 lg:grid-cols-[1fr_1.1fr]">
      <div className="bg-violet p-8 text-white sm:p-12">
        <p className="tag !text-spark">Espace client</p>
        <h2 className="mt-3 text-2xl font-bold !text-white sm:text-3xl">Accédez à votre espace</h2>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/80">
          Pas de mot de passe à retenir : connectez-vous avec votre compte Google, ou recevez un code de confirmation par e-mail.
        </p>
        <ul className="mt-6 space-y-2 text-[14px] text-white/85">
          {["Suivez l'avancement de votre projet", "Validez ou commentez les maquettes", "Signez vos devis, retrouvez vos factures", "Écrivez à l'équipe"].map((x) => (
            <li key={x} className="flex gap-2.5"><Check className="mt-0.5 h-4 w-4 shrink-0 text-spark" strokeWidth={3} />{x}</li>
          ))}
        </ul>
      </div>

      <div className="bg-white p-8 sm:p-12">
        {pending ? (
          <div className="es-pop">
            <button onClick={reset} className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-violet hover:underline"><ArrowLeft className="h-4 w-4" /> Changer d&apos;adresse</button>
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lavande text-violet"><Mail className="h-7 w-7" /></span>
            <h3 className="mt-4 font-display text-xl font-bold">Entrez le code reçu par e-mail</h3>
            <p className="mt-2 text-[15px] text-nuit/70">
              Nous venons d&apos;envoyer un code à 6 chiffres à <b className="break-all text-nuit">{pending.target}</b>.
              <span className="mt-1 block text-[13px] text-nuit/55">Pensez à regarder dans les courriers indésirables.</span>
            </p>
            <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); verify(code); }}>
              <OtpInput value={code} disabled={busy === "verify"} onChange={(v) => { setCode(v); setError(null); if (v.length === 6) verify(v); }} />
              {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
              <button disabled={busy !== null || code.length !== 6} className="btn-violet w-full disabled:opacity-60">
                {busy === "verify" ? "Vérification…" : "Confirmer et entrer"} <ArrowRight className="h-4 w-4" />
              </button>
            </form>
            {/* Vérification discrète pour « Renvoyer le code » : ne s'affiche que si Cloudflare a un doute */}
            <Turnstile ref={turnstile} appearance="interaction-only" onToken={setCaptcha} className="mt-4" />
            <p className="mt-4 text-center text-[13px] text-nuit/60">
              Pas reçu ?{" "}
              {wait > 0 ? (
                <span>Nouveau code possible dans <b className="font-display text-violet">{wait} s</b></span>
              ) : (
                <button onClick={() => sendCode(pending)} disabled={busy !== null} className="inline-flex items-center gap-1 font-semibold text-violet hover:underline">
                  <RefreshCw className="h-3.5 w-3.5" /> Renvoyer le code
                </button>
              )}
            </p>
          </div>
        ) : (
          <>
            <div role="tablist" className="mb-6 inline-flex rounded-full bg-lavande p-1">
              {(["login", "signup"] as const).map((m) => (
                <button key={m} role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setError(null); }} className={`rounded-full px-4 py-2 font-display text-sm font-semibold transition-colors ${mode === m ? "bg-violet text-white" : "text-violet"}`}>
                  {m === "login" ? "Se connecter" : "Créer mon espace"}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={google}
              disabled={busy !== null}
              className="flex w-full items-center justify-center gap-3 rounded-xl border-2 border-violet-100 bg-white px-6 py-3 font-display text-[15px] font-semibold text-nuit transition-all hover:-translate-y-0.5 hover:border-violet hover:bg-lavande/60 disabled:opacity-60"
            >
              <GoogleIcon className="h-5 w-5" />
              {busy === "google" ? "Ouverture de Google…" : mode === "login" ? "Continuer avec Google" : "Créer mon espace avec Google"}
            </button>

            <div className="my-6 flex items-center gap-4 text-[12px] font-semibold uppercase tracking-wider text-nuit/40">
              <span className="h-px flex-1 bg-violet-100" />ou par e-mail<span className="h-px flex-1 bg-violet-100" />
            </div>

            <form onSubmit={submit} className="space-y-3.5">
              {mode === "signup" && (
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <label className="block text-sm font-semibold">Nom complet *<input name="name" required maxLength={100} autoComplete="name" className="field mt-1.5" /></label>
                  <label className="block text-sm font-semibold">Entreprise ou projet<input name="company" maxLength={100} autoComplete="organization" className="field mt-1.5" /></label>
                </div>
              )}

              <label className="block text-sm font-semibold">Adresse e-mail *<input name="email" type="email" required autoComplete="email" placeholder="vous@exemple.com" className="field mt-1.5" /></label>
              {mode === "signup" && <label className="block text-sm font-semibold">Téléphone (WhatsApp)<input name="phone" maxLength={30} inputMode="tel" autoComplete="tel" placeholder="6 90 98 42 89" className="field mt-1.5" /></label>}

              {mode === "signup" && (
                <label className="flex gap-2.5 text-[13px] text-nuit/65"><input type="checkbox" required className="mt-0.5 accent-violet" /> J&apos;accepte que mes informations servent à suivre mon projet. <a href="/confidentialite" className="font-semibold text-violet underline">Confidentialité</a></label>
              )}
              <Turnstile ref={turnstile} onToken={(t) => { setCaptcha(t); if (t) setError(null); }} />
              {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

              <button disabled={busy !== null || !captcha} className="btn-violet w-full disabled:opacity-60">
                {busy === "send" ? "Envoi…" : "Recevoir mon code par e-mail"} <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Espace connecté ---------- */
function Workspace({ uid, initial }: { uid: string; initial: Data }) {
  const [data, setData] = useState<Data | null>(initial);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState("dash");
  const [modal, setModal] = useState<Modal>(null);
  const [toastMsg, setToast] = useState<string | null>(null);
  const [openLead, setOpenLead] = useState<string | null>(null);
  // Hauteur animée du contenu : le cadre garde la taille du menu et ne grandit que si la rubrique est plus grande.
  const [bodyH, setBodyH] = useState<number | null>(null);
  // Même principe en largeur : largeur de base, élargie seulement si un tableau ne tient pas.
  const [panelW, setPanelW] = useState<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyEl = useRef<HTMLDivElement | null>(null);
  const fitWidth = useCallback(() => {
    const panel = panelRef.current;
    const body = bodyEl.current;
    if (!panel || !body) return;
    if (window.innerWidth < 1024) return setPanelW(null); // sur mobile, toute la largeur
    const avail = panel.parentElement?.clientWidth ?? panel.offsetWidth;
    const base = Math.min(PANEL_BASE, avail);
    let delta = -Infinity;
    body.querySelectorAll("table").forEach((t) => {
      const box = t.parentElement;
      if (!box) return;
      const prev = t.style.width;
      t.style.width = "min-content"; // largeur minimale dont le tableau a besoin
      const need = t.offsetWidth;
      t.style.width = prev;
      delta = Math.max(delta, need - box.clientWidth);
    });
    const target = delta === -Infinity ? base : Math.round(panel.offsetWidth + delta);
    setPanelW(Math.max(base, Math.min(avail, target)));
  }, []);
  const bodyObs = useRef<ResizeObserver | null>(null);
  const bodyRef = useCallback((el: HTMLDivElement | null) => {
    bodyObs.current?.disconnect();
    bodyObs.current = null;
    bodyEl.current = el;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      setBodyH(el.offsetHeight);
      fitWidth();
    });
    ro.observe(el);
    bodyObs.current = ro;
  }, [fitWidth]);
  useEffect(() => {
    window.addEventListener("resize", fitWidth);
    return () => window.removeEventListener("resize", fitWidth);
  }, [fitWidth]);
  const [stageFilter, setStageFilter] = useState<number | null>(null);
  const [quoteFilter, setQuoteFilter] = useState<Quote["status"] | "tous">("tous");
  const [busy, setBusy] = useState(false);
  const [ticketSel, setTicketSel] = useState<string | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [cTab, setCTab] = useState<"actifs" | "corbeille">("actifs");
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
  function go(v: string) {
    setView(v);
    setModal(null);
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
  const moveStage = (p: Project, d: number) => {
    const stage = Math.min(STAGES.length - 1, Math.max(0, p.stage + d));
    return run(() => act("project.stage", { id: p.id, stage }), `Projet passé à « ${STAGES[stage]} »`);
  };

  /* ----- Navigation ----- */
  const ic = "h-[18px] w-[18px]";
  const n = isTeam
    ? {
        leads: data.leads.filter((l) => l.status === "nouveau").length,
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
        { v: "demandes", icon: <Inbox className={ic} />, label: "Demandes du site", n: (n as { leads: number }).leads },
        { v: "clients", icon: <Users className={ic} />, label: "Clients" },
        { v: "projets", icon: <Folder className={ic} />, label: "Projets" },
        { v: "devis", icon: <FileText className={ic} />, label: "Devis", n: n.devis },
        { v: "factures", icon: <Receipt className={ic} />, label: "Factures" },
        { v: "support", icon: <MessageCircle className={ic} />, label: "Messages", n: (n as { support: number }).support },
      ]
    : [
        { v: "dash", icon: <Home className={ic} />, label: "Accueil" },
        { v: "projets", icon: <Folder className={ic} />, label: "Mes projets", n: (n as { projets: number }).projets },
        { v: "devis", icon: <FileText className={ic} />, label: "Devis", n: n.devis },
        { v: "factures", icon: <Receipt className={ic} />, label: "Factures", n: (n as { factures: number }).factures },
        { v: "support", icon: <MessageCircle className={ic} />, label: "Messages" },
        { v: "commander", icon: <Plus className={ic} />, label: "Demander un devis" },
        { v: "compte", icon: <UserIcon className={ic} />, label: "Mon compte" },
      ];

  const invoiceBadge = (i: Invoice) => (i.status === "payee" ? <Badge tone="ok">Payée</Badge> : i.due < T ? <Badge tone="err">En retard</Badge> : <Badge tone="warn">À payer</Badge>);

  /* ----- Vues ----- */
  function clientDash() {
    const qs = data!.quotes.filter((q) => q.status === "a_signer");
    const inv = data!.invoices.filter((i) => i.status === "a_payer");
    const dels = data!.projects.flatMap((p) => p.deliverables.filter((d) => d.status === "a_valider").map((d) => ({ p, d })));
    const p = data!.projects.find((x) => x.stage < STAGES.length - 1) || data!.projects[0];
    const events = data!.projects.flatMap((x) => x.project_events.map((e) => ({ d: e.created_at, t: e.body, sub: x.name }))).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 6);
    const todos = [
      ...dels.map(({ p, d }) => <Todo key={d.id} tone="v" icon={<Eye className="h-5 w-5" />} title={`À valider : ${d.name}`} sub={`Déposé le ${fdate(d.created_at)}`} action={<button className={`btn-violet ${SM}`} onClick={() => go(`projet:${p.id}`)}>Voir</button>} />),
      ...qs.map((q) => <Todo key={q.id} tone="o" icon={<FileText className="h-5 w-5" />} title={`Devis ${q.number} à signer`} sub={q.lines.map((l) => l.name).join(", ")} action={<button className={`btn-violet ${SM}`} onClick={() => setModal({ k: "sign", id: q.id })}>Signer</button>} />),
      ...inv.map((i) => <Todo key={i.id} tone="o" icon={<CreditCard className="h-5 w-5" />} title={i.label} sub={`${fcfa(i.amount)} · avant le ${fdate(i.due)}`} action={<button className={`btn-spark ${SM}`} onClick={() => setModal({ k: "howpay", id: i.id })}>Payer</button>} />),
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
          <Kpi label="À payer" value={fcfa(sumOf(inv))} sub={`${inv.length} facture${inv.length > 1 ? "s" : ""}`} />
          <Kpi label="Devis à signer" value={qs.length} sub="Signature en ligne" />
          <Kpi label="Déjà réglé" value={fcfa(sumOf(data!.invoices.filter((i) => i.status === "payee")))} />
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

  function teamDash() {
    const billed = sumOf(data!.invoices);
    const cashed = sumOf(data!.invoices.filter((i) => i.status === "payee"));
    const late = data!.invoices.filter((i) => i.status === "a_payer" && i.due < T);
    const toPrepare = data!.quotes.filter((q) => q.status === "demande");
    const newLeads = data!.leads.filter((l) => l.status === "nouveau");
    const waiting = data!.tickets.filter((t) => t.status === "ouvert" && !t.messages.at(-1)?.from_team);
    const nothing = !late.length && !toPrepare.length && !newLeads.length && !waiting.length;
    return (
      <>
        <div className="grid gap-3 @lg:grid-cols-2 @5xl:grid-cols-4">
          <Kpi accent label="Facturé" value={fcfa(billed)} sub={`${data!.invoices.length} factures`} />
          <Kpi label="Encaissé" value={fcfa(cashed)} sub={billed ? `${Math.round((cashed / billed) * 100)} % du facturé` : undefined} />
          <Kpi label="À encaisser" value={fcfa(billed - cashed)} sub={late.length ? `${late.length} en retard` : "Aucun retard"} />
          <Kpi label="Projets en cours" value={data!.projects.filter((p) => p.stage < STAGES.length - 1).length} sub={`${data!.profiles.filter((p) => p.role === "client" && !p.deleted_at).length} clients`} />
        </div>
        <Card className="mt-5">
          <CardHead title="À traiter" />
          <div className="space-y-2.5">
            {newLeads.map((l) => <Todo key={l.id} tone="g" icon={<Inbox className="h-5 w-5" />} title={`Demande du site : ${l.name}`} sub={`${l.project_type || "Projet"} · ${fdate(l.created_at)}`} action={<button className={`btn-ghost ${SM}`} onClick={() => go("demandes")}>Voir</button>} />)}
            {toPrepare.map((q) => <Todo key={q.id} tone="v" icon={<FileText className="h-5 w-5" />} title={`Devis ${q.number} demandé par ${label(q.client_id)}`} sub={q.lines.map((l) => l.name).join(", ")} action={<button className={`btn-violet ${SM}`} onClick={() => setModal({ k: "quote", id: q.id })}>Vérifier</button>} />)}
            {waiting.map((t) => <Todo key={t.id} tone="v" icon={<MessageCircle className="h-5 w-5" />} title={`Message de ${label(t.client_id)}`} sub={t.subject} action={<button className={`btn-ghost ${SM}`} onClick={() => { setTicketSel(t.id); go("support"); }}>Répondre</button>} />)}
            {late.map((i) => <Todo key={i.id} tone="o" icon={<Receipt className="h-5 w-5" />} title={`${i.number} en retard`} sub={`${label(i.client_id)} · ${fcfa(i.amount)}`} action={<button className={`btn-ghost ${SM}`} onClick={() => setModal({ k: "markpaid", id: i.id })}>Encaisser</button>} />)}
            {nothing && <Empty>Tout est à jour.</Empty>}
          </div>
        </Card>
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
                  {ps.filter((p) => p.stage < last).length} en cours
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
                      </button>
                      {p.stage >= last ? <Badge tone="ok">{STAGES[p.stage]}</Badge> : <Badge tone="info">{STAGES[p.stage]}</Badge>}
                    </div>
                    <div className="mt-4">
                      <div className="mb-1.5 flex justify-between text-[11.5px] text-nuit/50"><span>Étape {p.stage + 1} sur {STAGES.length}</span><span className="font-semibold text-violet">{pct} %</span></div>
                      <Progress value={pct} />
                    </div>
                    <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-nuit/55"><Clock className="h-3.5 w-3.5" />{p.eta ? <>Livraison prévue le {fdate(p.eta)}</> : <>Démarré le {fdate(p.start_date)}</>}</p>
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
            <div className="mt-3 flex justify-between text-[13px] text-nuit/55"><span>Démarré le {fdate(p.start_date)}</span>{p.eta && <span>Livraison {fdate(p.eta)}</span>}</div>
            {p.deliverables.some((d) => d.status === "a_valider") && <div className="mt-3"><Badge tone="warn">Une maquette attend votre avis</Badge></div>}
          </button>
        ))}
      </div>
    ) : <Card><Empty>Pas encore de projet. Il démarre dès qu&apos;un devis est signé.</Empty></Card>;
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
                <p className="text-[13px] text-nuit/55">{isTeam ? `${label(p.client_id)} · ` : ""}Démarré le {fdate(p.start_date)}{p.eta ? ` · livraison prévue le ${fdate(p.eta)}` : ""}</p>
              </div>
              <b className="font-display text-2xl text-violet">{Math.round((p.stage / (STAGES.length - 1)) * 100)} %</b>
            </div>
            <Progress value={Math.round((p.stage / (STAGES.length - 1)) * 100)} />
            <Stages stage={p.stage} />
            {isTeam && (
              <div className="mt-5 flex flex-wrap gap-2">
                <button className={`btn-ghost ${SM}`} disabled={busy || p.stage === 0} onClick={() => moveStage(p, -1)}>← Étape précédente</button>
                <button className={`btn-violet ${SM}`} disabled={busy || p.stage >= STAGES.length - 1} onClick={() => moveStage(p, 1)}>Passer à « {STAGES[Math.min(p.stage + 1, STAGES.length - 1)]} »</button>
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
              <td><QuoteSteps status={q.status} team={isTeam} /></td>
              <td>
                <div className="flex items-center justify-end gap-2">
                  <button className={`${isTeam && q.status === "demande" ? "btn-violet" : "btn-ghost"} ${SM} whitespace-nowrap`} onClick={() => setModal({ k: "quote", id: q.id })}>
                    {isTeam && q.status === "demande" ? "Préparer" : <><Eye className="h-4 w-4" /> Voir</>}
                  </button>
                  {!isTeam && q.status === "a_signer" && <button className={`btn-violet ${SM}`} onClick={() => setModal({ k: "sign", id: q.id })}>Signer</button>}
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
    return (
      <>
        {!isTeam && (
          <div className="mb-5 grid gap-3 @2xl:grid-cols-3">
            <Kpi label="Reste à payer" value={fcfa(sumOf(inv.filter((i) => i.status === "a_payer")))} />
            <Kpi label="Déjà réglé" value={fcfa(sumOf(inv.filter((i) => i.status === "payee")))} />
            <Kpi label="Moyens de paiement" value={<span className="text-base">Orange Money, MTN MoMo, virement</span>} />
          </div>
        )}
        {isTeam && !clientId && <button className={`btn-violet mb-4 ${SM}`} onClick={() => setModal({ k: "invoice" })}><Plus className="h-4 w-4" /> Nouvelle facture</button>}
        <Table head={isTeam ? ["Facture", "Client", "Libellé", "Échéance", "Montant", "Statut", ""] : ["Facture", "Libellé", "Émise le", "Échéance", "Montant", "Statut", ""]} empty={!inv.length}>
          {inv.map((i) => (
            <tr key={i.id}>
              <td className="whitespace-nowrap font-mono text-[13px]">{i.number}</td>
              {isTeam && <td>{label(i.client_id)}</td>}
              <td>{i.label}</td>
              {!isTeam && <td className="whitespace-nowrap">{fdate(i.created_at)}</td>}
              <td className="whitespace-nowrap">{fdate(i.due)}</td>
              <td className="whitespace-nowrap text-right"><b>{fcfa(i.amount)}</b></td>
              <td>{invoiceBadge(i)}{i.method && <div className="text-xs text-nuit/50">{i.method}</div>}</td>
              <td className="whitespace-nowrap text-right">
                {i.status === "payee" ? <button className={`btn-ghost ${SM}`} onClick={() => setModal({ k: "receipt", id: i.id })}>Reçu</button>
                  : isTeam ? <button className={`btn-violet ${SM}`} onClick={() => setModal({ k: "markpaid", id: i.id })}>Encaisser</button>
                  : <button className={`btn-spark ${SM}`} onClick={() => setModal({ k: "howpay", id: i.id })}>Payer</button>}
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
    return (
      <Table head={["Contact", "Projet", "Message", "Statut", ""]} empty={!data!.leads.length} emptyText="Aucune demande reçue pour le moment.">
        {data!.leads.map((l) => {
          const open = openLead === l.id;
          const type = l.project_type.replace(/s*(.*)s*$/, "");
          return (
            <tr key={l.id} className="[&>td]:!align-top">
              <td className="w-[180px] max-w-[180px]">
                <b className="block truncate text-[14px] text-nuit">{l.name}</b>
                {l.email && <a href={`mailto:${l.email}`} className="mt-1 flex items-center gap-1.5 truncate text-xs text-nuit/55 hover:text-violet"><Mail className="h-3 w-3 shrink-0" />{l.email}</a>}
                {l.phone && <span className="mt-0.5 flex items-center gap-1.5 text-xs text-nuit/55"><Phone className="h-3 w-3 shrink-0" />{l.phone}</span>}
              </td>
              <td className="w-[165px]">
                {type && <span title={l.project_type} className="inline-block rounded-md bg-lavande px-2 py-0.5 text-xs font-semibold text-violet">{type}</span>}
                {l.budget && <span className="mt-1.5 flex items-center gap-1.5 text-xs text-nuit/60"><Wallet className="h-3 w-3 shrink-0" />{l.budget}</span>}
                {l.delay && <span className="mt-0.5 flex items-center gap-1.5 text-xs text-nuit/60"><Clock className="h-3 w-3 shrink-0" />{l.delay}</span>}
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
                <span className="mt-1.5 block text-xs text-nuit/50">Reçue le {fdate(l.created_at)}</span>
              </td>
              <td>
                <div className="flex items-center justify-end gap-2">
                  {l.phone && (
                    <a className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#128C7E] ring-1 ring-violet-100 transition-colors hover:bg-[#25D366]/10" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${l.phone.replace(/D/g, "")}`} aria-label={`Écrire à ${l.name} sur WhatsApp`} title="WhatsApp">
                      <WhatsAppIcon className="h-4 w-4" />
                    </a>
                  )}
                  {l.status !== "converti" && (
                    <button className={`${l.status === "nouveau" ? "btn-ghost" : "btn-violet"} ${SM} whitespace-nowrap`} disabled={busy} onClick={() => run(() => act("lead.status", { id: l.id, status: l.status === "nouveau" ? "contacte" : "converti" }))}>
                      {l.status === "nouveau" ? "Marquer contacté" : "Devenu client"}
                    </button>
                  )}
                </div>
              </td>
            </tr>
          );
        })}
      </Table>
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
      const inv = data!.invoices.filter((i) => i.client_id === c.id);
      return { projects: data!.projects.filter((p) => p.client_id === c.id).length, billed: sumOf(inv), due: sumOf(inv.filter((i) => i.status === "a_payer")) };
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

  /* ----- Contenu ----- */
  const titles: Record<string, string> = isTeam
    ? { dash: "Tableau de bord", demandes: "Demandes reçues par le site", clients: "Clients", projets: "Projets", projet: "Projet", devis: "Devis", factures: "Factures", support: "Messages des clients" }
    : { dash: me.full_name ? `Bonjour ${me.full_name.split(" ")[0]}` : "Bonjour", projets: "Mes projets", projet: "Projet", devis: "Devis", factures: "Factures", support: "Messages", commander: "Demander un devis", compte: "Mon compte" };

  let content: React.ReactNode;
  if (section === "projet") content = projectDetail(param);
  else if (isTeam) content = ({ dash: teamDash, demandes: leadsView, clients: clientsView, projets: projectsView, devis: () => quotesView(), factures: () => invoicesView(), support: supportView }[section] || teamDash)();
  else content = ({
    dash: clientDash, projets: projectsView, devis: () => quotesView(), factures: () => invoicesView(), support: supportView, compte: accountView,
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
          <QuoteDoc q={q} client={who(q.client_id)} />
          {m.k === "sign" ? (
            <form className="mt-5" onSubmit={async (e) => {
              e.preventDefault();
              const signer = String(new FormData(e.currentTarget).get("sig"));
              const ok = await run(() => act("quote.sign", { id: q.id, signer }),"Devis signé, merci ! Votre projet démarre.");
              if (ok) go("factures");
            }}>
              <label className="block text-sm font-semibold">Signature : tapez votre nom complet
                <input name="sig" required minLength={2} maxLength={100} placeholder={me!.full_name} className="field mt-1.5 !text-xl italic" style={{ fontFamily: "'Segoe Script','Brush Script MT',cursive" }} />
              </label>
              <label className="my-4 flex gap-2.5 text-[13px] text-nuit/65"><input type="checkbox" required className="mt-0.5 accent-violet" /> J&apos;accepte ce devis. Un acompte de {fcfa(t.deposit)}{t.month ? ` et ${fcfa(t.month)} pour le premier mois` : ""} sera à régler.</label>
              <button disabled={busy} className="btn-violet w-full">Signer le devis</button>
            </form>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              <button className={`btn-ghost ${SM}`} onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer</button>
              {!isTeam && q.status === "a_signer" && <button className={`btn-violet ${SM}`} onClick={() => setModal({ k: "sign", id: q.id })}>Signer</button>}
              {isTeam && q.status === "demande" && (
                <>
                  <button className={`btn-violet ${SM}`} disabled={busy} onClick={() => run(() => act("quote.status", { id: q.id, status: "a_signer" }),"Devis envoyé au client").then(close)}>Envoyer au client pour signature</button>
                  <button className={`btn-ghost ${SM}`} disabled={busy} onClick={() => run(() => act("quote.status", { id: q.id, status: "refuse" }),"Demande refusée").then(close)}>Refuser</button>
                </>
              )}
            </div>
          )}
          {isTeam && q.status === "demande" && <p className="mt-3 text-[12px] text-nuit/50">Un prix à ajuster ? Refusez cette demande puis refaites le devis depuis « Clients ».</p>}
        </Dialog>
      );
    }
    if (m.k === "howpay") {
      const i = data!.invoices.find((x) => x.id === m.id);
      if (!i) return null;
      const msg = `Bonjour Euliorix, je viens de payer la facture ${i.number} (${fcfa(i.amount)}).`;
      return (
        <Dialog title="Payer la facture" onClose={close}>
          <div className="mb-4 flex items-center justify-between gap-4 rounded-xl bg-lavande p-4">
            <span className="text-sm">{i.label}<span className="block font-mono text-xs text-nuit/50">{i.number}</span></span>
            <b className="whitespace-nowrap font-display text-xl">{fcfa(i.amount)}</b>
          </div>
          <ol className="space-y-3 text-[15px]">
            <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet text-xs font-bold text-white">1</span><span>Envoyez <b>{fcfa(i.amount)}</b> par Orange Money ou MTN MoMo au <b className="whitespace-nowrap">{site.phone}</b> (Euliorix).</span></li>
            <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet text-xs font-bold text-white">2</span><span>Indiquez la référence <b className="font-mono">{i.number}</b> si on vous la demande.</span></li>
            <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet text-xs font-bold text-white">3</span><span>Prévenez-nous : la facture passe en « Payée » dès que nous avons vu le paiement, et votre reçu apparaît ici.</span></li>
          </ol>
          <a href={whatsappUrl(msg)} target="_blank" rel="noopener noreferrer" className="btn-spark mt-5 w-full"><WhatsAppIcon className="h-4 w-4" /> J&apos;ai payé, prévenir l&apos;équipe</a>
          <p className="mt-3 text-center text-[13px] text-nuit/55">Virement ou espèces : écrivez-nous, nous vous donnons les détails.</p>
        </Dialog>
      );
    }
    if (m.k === "receipt") {
      const i = data!.invoices.find((x) => x.id === m.id);
      if (!i) return null;
      const rows: [string, string][] = [["Client", label(i.client_id)], ["Objet", i.label], ["Payé le", fdate(i.paid_at || i.created_at)], ["Moyen", i.method || ""], ["Montant", fcfa(i.amount)]];
      return (
        <Dialog title="Reçu de paiement" onClose={close}>
          <div className="rounded-xl p-5 ring-1 ring-violet-100">
            <div className="mb-3 flex items-center justify-between"><b className="font-display text-violet">Euliorix</b><Badge tone="ok">Payé</Badge></div>
            <p className="mb-3 font-mono text-xs text-nuit/50">Reçu · {i.number}</p>
            {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-t border-violet-100/70 py-2 text-sm"><span className="text-nuit/55">{k}</span><b className="text-right">{v}</b></div>)}
          </div>
          <button className={`btn-ghost mt-4 ${SM}`} onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer</button>
        </Dialog>
      );
    }
    if (m.k === "markpaid") {
      const i = data!.invoices.find((x) => x.id === m.id);
      if (!i) return null;
      return (
        <Dialog title={`Encaisser ${i.number}`} onClose={close}>
          <p className="mb-4 text-[15px]">{label(i.client_id)} · {i.label} · <b>{fcfa(i.amount)}</b></p>
          <form onSubmit={(e) => {
            e.preventDefault();
            const method = String(new FormData(e.currentTarget).get("method"));
            run(() => act("invoice.pay", { id: i.id, method }),"Paiement enregistré").then(close);
          }}>
            <label className="block text-sm font-semibold">Payé par
              <select name="method" className="field mt-1.5">{["Orange Money", "MTN MoMo", "Virement", "Espèces", "Carte"].map((x) => <option key={x}>{x}</option>)}</select>
            </label>
            <button disabled={busy} className="btn-violet mt-4 w-full">Marquer comme payée</button>
          </form>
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
    if (m.k === "delclients") {
      const names = m.ids.map((id) => label(id));
      const many = m.ids.length > 1;
      const who_ = many ? `ces ${m.ids.length} clients` : `« ${names[0]} »`;
      return (
        <Dialog title={m.purge ? "Supprimer définitivement" : "Mettre à la corbeille"} onClose={close}>
          <div className="flex gap-4">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${m.purge ? "bg-red-50 text-red-600" : "bg-lavande text-violet"}`}><Trash2 className="h-5 w-5" /></span>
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
        <div className="es-fade fixed inset-0 z-[60] overflow-auto bg-nuit/55 p-4" onMouseDown={(e) => e.target === e.currentTarget && close()}>
          <div role="dialog" aria-modal="true" aria-label="Nouveau devis" className="es-pop mx-auto my-8 max-w-5xl rounded-3xl bg-lavande p-5 shadow-2xl sm:p-8">
            <div className="mb-5 flex items-center justify-between gap-4">
              <h3 className="font-display text-lg font-bold">Devis pour {label(m.client)}</h3>
              <button onClick={close} aria-label="Fermer" className="flex h-9 w-9 items-center justify-center rounded-lg bg-white hover:bg-violet-100"><X className="h-4 w-4" /></button>
            </div>
            <Configurator dark submitLabel="Envoyer au client pour signature" onSubmit={(cart) => {
              run(() => act("quote.create", { client: m.client, lines: quoteLines(cart, defaultCatalog()) }),"Devis envoyé, le client peut le signer").then(close);
            }} />
          </div>
        </div>
      );
    }
    return null;
  }

  return (
    <div>
      <div ref={panelRef} style={{ maxWidth: panelW ?? undefined }} className="es-grow-w cut cut-lg mx-auto overflow-hidden rounded-3xl bg-lavande/50 ring-1 ring-violet-100 lg:grid lg:grid-cols-[230px_1fr]">
        <aside className="bg-nuit p-3 text-white/80 lg:flex lg:flex-col lg:p-4">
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
                  {!!it.n && <span className="ml-auto rounded-full bg-spark px-1.5 font-mono text-[11px] font-bold text-nuit">{it.n}</span>}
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
        <div style={{ height: bodyH ?? "auto" }} className="es-grow min-w-0 self-start overflow-hidden">
        <div ref={bodyRef} className="@container min-w-0 p-4 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center gap-3">
            {section === "projet" && (
              <button onClick={() => go("projets")} aria-label="Retour aux projets" className="flex h-9 w-9 items-center justify-center rounded-lg bg-white ring-1 ring-violet-100 hover:bg-lavande"><ArrowLeft className="h-4 w-4" /></button>
            )}
            <h2 className="flex-1 text-xl font-bold sm:text-2xl">{titles[section] || ""}</h2>
            <button onClick={load} aria-label="Actualiser" title="Actualiser" className="flex h-9 w-9 items-center justify-center rounded-lg bg-white ring-1 ring-violet-100 hover:bg-lavande"><RefreshCw className="h-4 w-4" /></button>
          </div>
          <div key={view} className="es-view">{content}</div>
        </div>
        </div>
      </div>
      {modal && modalLayer(modal)}
      {toastMsg && <div role="status" className="es-toast fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-xl bg-nuit px-5 py-3 text-sm text-white shadow-2xl">{toastMsg}</div>}
    </div>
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

/** Largeur de base du cadre de l'espace sur ordinateur (comme le reste du site). */
const PANEL_BASE = 1152;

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
        <div><b className="font-display text-violet">Euliorix</b><div className="font-mono text-xs text-nuit/50">Devis {q.number} · {fdate(q.created_at)}</div></div>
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
      <div className="flex justify-between py-1"><span>Acompte à la commande (50 %)</span><b className="text-violet">{fcfa(t.deposit)}</b></div>
      <p className="mt-3 text-xs text-nuit/50">Prix en FCFA, valables 30 jours. Solde à la livraison. Deux séries de modifications incluses.{q.signer ? ` Signé en ligne par ${q.signer} le ${fdate(q.signed_at || q.created_at)}.` : ""}</p>
    </div>
  );
}
