"use client";
// Double authentification de l'équipe : saisie à la connexion, et rubrique « Sécurité » (réglage, sessions, journal).
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ShieldCheck, Smartphone } from "lucide-react";
import { Badge, Card } from "./ui";

type Reply = { error?: string; [k: string]: unknown };
async function call(body: Record<string, unknown>): Promise<Reply> {
  try {
    const r = await fetch("/api/auth/2fa", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = (await r.json().catch(() => ({}))) as Reply;
    return r.ok ? j : { error: String(j.error || "Une erreur est survenue.") };
  } catch {
    return { error: "Connexion impossible. Vérifiez votre accès à Internet." };
  }
}

const Alert = ({ text }: { text: string | null }) => (text ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{text}</p> : null);

/** Seconde étape de la connexion. */
export function MfaCard({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="es-pop mx-auto max-w-md rounded-3xl bg-white p-8 ring-1 ring-violet-100">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-lavande text-violet"><Smartphone className="h-7 w-7" /></span>
      <h2 className="mt-4 font-display text-xl font-bold">Confirmez que c&apos;est bien vous</h2>
      <p className="mt-2 text-[15px] text-nuit/70">Ouvrez votre application d&apos;authentification et saisissez le code à 6 chiffres. Sans téléphone, utilisez un code de secours.</p>
      <form className="mt-6 space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        const code = String(new FormData(e.currentTarget).get("code") || "");
        setBusy(true);
        const r = await call({ action: "verify", code });
        setBusy(false);
        if (r.error) setError(r.error); else onDone();
      }}>
        <label className="block text-sm font-semibold">Code<input name="code" required autoFocus autoComplete="one-time-code" maxLength={20} className="field mt-1.5" /></label>
        <Alert text={error} />
        <button disabled={busy} className="btn-violet w-full">{busy ? "Vérification…" : "Entrer"} <ArrowRight className="h-4 w-4" /></button>
        <button type="button" onClick={onCancel} className="w-full text-sm font-semibold text-violet hover:underline">Annuler</button>
      </form>
    </div>
  );
}

type Ev = { id: string; kind: string; target: string; ip: string; detail?: string; created_at: string };
const LABEL: Record<string, string> = {
  connexion_equipe: "Connexion à l'espace équipe", code_faux: "Code e-mail incorrect", connexion_bloquee: "Connexion bloquée (trop d'essais)",
  "2fa_faux": "Second code incorrect", "2fa_active": "Double authentification activée", "2fa_desactivee": "Double authentification désactivée",
  secours_utilise: "Code de secours utilisé", sessions_fermees: "Autres sessions fermées", paiement_saspay_refuse: "Paiement en ligne refusé par SasPay",
};

export function SecurityView() {
  const [state, setState] = useState<{ enabled: boolean; events: Ev[] } | null>(null);
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await fetch("/api/auth/2fa", { cache: "no-store" }).catch(() => null);
    if (r?.ok) setState(await r.json()); else setError("Impossible de charger la rubrique. Rechargez la page.");
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run(body: Record<string, unknown>) {
    setBusy(true); setError(null); setInfo(null);
    const r = await call(body);
    setBusy(false);
    if (r.error) { setError(r.error); return null; }
    return r;
  }
  if (!state) return error ? <Alert text={error} /> : <p className="text-nuit/60">Chargement…</p>;

  const codeForm = (action: "enable" | "disable", label: string) => (
    <form className="mt-4 space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      const r = await run({ action, code: String(new FormData(e.currentTarget).get("code") || "") });
      if (!r) return;
      setSetup(null);
      setCodes(Array.isArray(r.codes) ? (r.codes as string[]) : null);
      load();
    }}>
      <label className="block text-sm font-semibold">Code à 6 chiffres de l&apos;application<input name="code" required inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" className="field mt-1.5" /></label>
      <button disabled={busy} className={action === "enable" ? "btn-violet" : "btn-ghost"}>{label}</button>
    </form>
  );

  return (
    <div className="space-y-5">
      <Alert text={error} />
      {info && <p role="status" className="rounded-xl bg-lavande px-4 py-3 text-sm">{info}</p>}
      <div className="grid gap-5 @3xl:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 font-display font-bold"><ShieldCheck className="h-5 w-5 text-violet" /> Double authentification</h3>
            {state.enabled ? <Badge tone="ok">Active</Badge> : <Badge tone="warn">Inactive</Badge>}
          </div>
          {codes ? (
            <div className="mt-4">
              <p className="text-[15px]"><b>Notez ces codes de secours maintenant.</b> Ils ne seront plus affichés. Chacun sert une fois, si vous perdez votre téléphone.</p>
              <ul className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-lavande p-4 font-mono text-sm">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
              <button className="btn-violet mt-4" onClick={() => setCodes(null)}>Je les ai notés</button>
            </div>
          ) : state.enabled ? (
            <>
              <p className="mt-3 text-[15px] text-nuit/70">Un code de votre téléphone est demandé à chaque connexion. Pour la désactiver, saisissez un code.</p>
              {codeForm("disable", "Désactiver")}
            </>
          ) : setup ? (
            <div className="mt-4">
              <p className="text-[15px] text-nuit/70">Scannez ce code avec Google Authenticator, Microsoft Authenticator ou une application semblable.</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={setup.qr} alt="Code QR à scanner avec l'application d'authentification" className="mt-3 h-48 w-48 rounded-xl ring-1 ring-violet-100" />
              <p className="mt-3 text-[13px] text-nuit/60">Ou saisissez cette clé : <b className="break-all font-mono">{setup.secret}</b></p>
              {codeForm("enable", "Activer")}
            </div>
          ) : (
            <>
              <p className="mt-3 text-[15px] text-nuit/70">Même si quelqu&apos;un accède à votre boîte e-mail, il ne pourra pas entrer ici sans votre téléphone.</p>
              <button disabled={busy} className="btn-violet mt-4" onClick={async () => {
                const r = await run({ action: "start" });
                if (r) setSetup({ secret: String(r.secret), qr: String(r.qr) });
              }}>Configurer</button>
            </>
          )}
        </Card>
        <Card>
          <h3 className="font-display font-bold">Appareils connectés</h3>
          <p className="mt-3 text-[15px] text-nuit/70">Un doute, ou un téléphone perdu ? Déconnectez tous vos autres appareils. Vous restez connecté ici.</p>
          <button disabled={busy} className="btn-ghost mt-4" onClick={async () => {
            const r = await run({ action: "sessions" });
            if (r) { setInfo(`${Number(r.count)} autre(s) session(s) fermée(s).`); load(); }
          }}>Fermer les autres sessions</button>
        </Card>
      </div>
      <Card>
        <h3 className="font-display font-bold">Journal de sécurité</h3>
        {state.events.length === 0 ? <p className="mt-3 text-[15px] text-nuit/60">Aucun événement pour le moment.</p> : (
          <ul className="mt-3 divide-y divide-violet-100">
            {state.events.map((e) => (
              <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 text-sm">
                <span className="min-w-0">
                  <b className={e.kind === "paiement_saspay_refuse" ? "text-red-800" : ""}>{LABEL[e.kind] || e.kind}</b> <span className="break-all text-nuit/60">{e.target}</span>
                  {e.detail && <span className="mt-0.5 block break-words text-[13px] text-nuit/70">Raison : {e.detail}</span>}
                </span>
                <span className="text-[13px] text-nuit/55">{new Date(e.created_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}{e.ip && ` · ${e.ip}`}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
