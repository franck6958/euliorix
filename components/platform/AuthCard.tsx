"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, FileSignature, KeyRound, LineChart, Loader2, Lock, Mail, MessageCircle, RefreshCw, ShieldCheck, Smartphone } from "lucide-react";
import { Turnstile, type TurnstileHandle } from "@/components/Turnstile";
import { nice, post } from "./api";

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

const BENEFITS = [
  { icon: LineChart, title: "Avancement en direct", text: "Chaque étape s'affiche dès qu'elle commence." },
  { icon: CheckCircle2, title: "Maquettes à valider", text: "Validez ou commentez en un clic." },
  { icon: FileSignature, title: "Devis et factures", text: "Signez en ligne, payez par Mobile Money." },
  { icon: MessageCircle, title: "L'équipe à l'écoute", text: "Écrivez-nous, réponse ici et sur WhatsApp." },
];

export function AuthCard({ onSignedIn }: { onSignedIn: () => void }) {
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

  const login = mode === "login";
  const switchMode = (m: "login" | "signup") => { setMode(m); setError(null); };

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,480px)] lg:gap-20">
      {/* Présentation */}
      <div className="verre-menu-plat min-w-0 text-white">
        <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-[11.5px] font-bold uppercase tracking-[.16em] text-spark ring-1 ring-white/15">
          <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2.5} /> Espace client sécurisé
        </p>
        <h2 className="mt-5 font-display text-[2.4rem] font-bold leading-[1.05] tracking-tight text-white sm:text-5xl">
          Accédez à votre <span className="text-spark">espace</span>
        </h2>
        <p className="mt-4 max-w-md text-[16px] leading-relaxed text-white/75">
          Pas de mot de passe à retenir : connectez-vous avec votre compte Google, ou recevez un code de confirmation par e-mail.
        </p>
        <ul className="mt-8 hidden gap-3 sm:grid sm:grid-cols-2">
          {BENEFITS.map((b) => (
            <li key={b.title} className="es-pop rounded-2xl bg-white/[.06] p-4 ring-1 ring-white/10 transition-colors hover:bg-white/[.1]">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-spark/15 text-spark ring-1 ring-spark/30"><b.icon className="h-[18px] w-[18px]" /></span>
              <p className="mt-3 font-display text-[15px] font-semibold text-white">{b.title}</p>
              <p className="mt-0.5 text-[13px] leading-snug text-white/60">{b.text}</p>
            </li>
          ))}
        </ul>
        <div className="mt-6 hidden flex-wrap gap-x-6 gap-y-2 text-[13px] text-white/60 sm:flex">
          <span className="inline-flex items-center gap-1.5"><KeyRound className="h-4 w-4 text-white/45" /> Sans mot de passe</span>
          <span className="inline-flex items-center gap-1.5"><Lock className="h-4 w-4 text-white/45" /> Connexion chiffrée</span>
          <span className="inline-flex items-center gap-1.5"><Smartphone className="h-4 w-4 text-white/45" /> Orange Money et MTN MoMo</span>
        </div>
      </div>

      {/* Carte de connexion */}
      <div className="verre verre-panneau verre-connexion min-w-0 px-5 py-7 sm:px-10 sm:py-10">
        {pending ? (
          <div className="es-pop">
            <button onClick={reset} className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-white/70 transition-colors hover:text-white"><ArrowLeft className="h-4 w-4" /> Changer d&apos;adresse</button>
            <span className="verre-icone flex h-14 w-14 items-center justify-center rounded-2xl"><Mail className="h-7 w-7" /></span>
            <h3 className="mt-5 font-display text-2xl font-bold">Vérifiez vos e-mails</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-white/70">
              Nous avons envoyé un code à 6 chiffres à <b className="break-all text-white">{pending.target}</b>.
              <span className="mt-1 block text-[13px] text-white/50">Valable 10 minutes. Pensez à regarder dans les courriers indésirables.</span>
            </p>
            <form className="mt-7 space-y-4" onSubmit={(e) => { e.preventDefault(); verify(code); }}>
              <OtpInput value={code} disabled={busy === "verify"} onChange={(v) => { setCode(v); setError(null); if (v.length === 6) verify(v); }} />
              {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">{error}</p>}
              <button disabled={busy !== null || code.length !== 6} className="btn-spark w-full !py-3.5 disabled:translate-y-0 disabled:opacity-60 disabled:shadow-none">
                {busy === "verify" ? <><Loader2 className="h-4 w-4 animate-spin" /> Vérification…</> : <>Confirmer et entrer <ArrowRight className="h-4 w-4" /></>}
              </button>
            </form>
            {/* Vérification discrète pour « Renvoyer le code » : ne s'affiche que si Cloudflare a un doute */}
            <Turnstile ref={turnstile} theme="dark" appearance="interaction-only" onToken={setCaptcha} className="mt-4" />
            <p className="mt-5 border-t border-white/10 pt-5 text-center text-[13.5px] text-white/60">
              Pas reçu ?{" "}
              {wait > 0 ? (
                <span>Nouveau code possible dans <b className="font-display tabular-nums text-white">{wait} s</b></span>
              ) : (
                <button onClick={() => sendCode(pending)} disabled={busy !== null} className="inline-flex items-center gap-1 font-semibold text-spark hover:underline">
                  <RefreshCw className="h-3.5 w-3.5" /> Renvoyer le code
                </button>
              )}
            </p>
          </div>
        ) : (
          <>
            <h3 className="font-display text-2xl font-bold">{login ? "Bon retour parmi nous" : "Créez votre espace"}</h3>
            <p className="mt-1.5 text-[14.5px] text-white/60">{login ? "Connectez-vous pour suivre votre projet." : "Une minute suffit, sans mot de passe."}</p>

            <div role="tablist" aria-label="Se connecter ou créer un espace" className="relative mt-6 grid grid-cols-2 rounded-xl bg-black/25 p-1 ring-1 ring-white/10">
              <span aria-hidden className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white/[.14] shadow-sm ring-1 ring-white/15 transition-transform duration-300 ease-out ${login ? "" : "translate-x-full"}`} />
              {(["login", "signup"] as const).map((m) => (
                <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => switchMode(m)} className={`relative rounded-lg py-2.5 font-display text-[14px] font-semibold transition-colors ${mode === m ? "text-white" : "text-white/55 hover:text-white"}`}>
                  {m === "login" ? "Se connecter" : "Créer mon espace"}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={google}
              disabled={busy !== null}
              className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl bg-[#fff] px-6 py-3.5 font-display text-[15px] font-semibold text-[#1f1f1f] shadow-[0_10px_30px_-14px_rgba(0,0,0,.7)] transition-all hover:-translate-y-0.5 hover:bg-[#f4f0f6] disabled:translate-y-0 disabled:opacity-60"
            >
              {busy === "google" ? <Loader2 className="h-5 w-5 animate-spin" /> : <GoogleIcon className="h-5 w-5" />}
              {busy === "google" ? "Ouverture de Google…" : login ? "Continuer avec Google" : "Créer mon espace avec Google"}
            </button>

            <div className="my-6 flex items-center gap-4 text-[11.5px] font-bold uppercase tracking-[.14em] text-white/40">
              <span className="h-px flex-1 bg-white/10" />ou par e-mail<span className="h-px flex-1 bg-white/10" />
            </div>

            <form onSubmit={submit} className="space-y-4">
              {!login && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-[13px] font-semibold text-white/85">Nom complet *<input name="name" required maxLength={100} autoComplete="name" className="field mt-1.5" /></label>
                  <label className="block text-[13px] font-semibold text-white/85">Entreprise ou projet<input name="company" maxLength={100} autoComplete="organization" className="field mt-1.5" /></label>
                </div>
              )}

              <label className="block text-[13px] font-semibold text-white/85">
                Adresse e-mail{login ? "" : " *"}
                <span className="relative mt-1.5 block">
                  <Mail aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/40" />
                  <input name="email" type="email" required autoComplete="email" placeholder="vous@exemple.com" className="field !pl-11" />
                </span>
              </label>
              {!login && <label className="block text-[13px] font-semibold text-white/85">Téléphone (WhatsApp)<input name="phone" maxLength={30} inputMode="tel" autoComplete="tel" placeholder="6 90 98 42 89" className="field mt-1.5" /></label>}

              {!login && (
                <label className="flex gap-2.5 text-[13px] leading-snug text-white/65"><input type="checkbox" required className="mt-0.5 accent-spark" /> <span>J&apos;accepte que mes informations servent à suivre mon projet. <a href="/confidentialite" className="font-semibold text-white underline underline-offset-2">Confidentialité</a></span></label>
              )}
              <Turnstile ref={turnstile} theme="dark" onToken={(t) => { setCaptcha(t); if (t) setError(null); }} />
              {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">{error}</p>}

              <button disabled={busy !== null || !captcha} className="btn-spark w-full !py-3.5 disabled:translate-y-0 disabled:opacity-70 disabled:shadow-none">
                {busy === "send" ? <><Loader2 className="h-4 w-4 animate-spin" /> Envoi du code…</>
                  : !captcha ? <><Loader2 className="h-4 w-4 animate-spin" /> Vérification de sécurité…</>
                  : <>Recevoir mon code par e-mail <ArrowRight className="h-4 w-4" /></>}
              </button>
              <p className="flex items-start gap-2 text-[12.5px] leading-snug text-white/50">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Un code à usage unique, valable 10 minutes, vous est envoyé par e-mail. Aucun mot de passe n&apos;est enregistré.
              </p>
            </form>

            <p className="mt-6 border-t border-white/10 pt-5 text-center text-[13.5px] text-white/60">
              {login ? "Pas encore d'espace ?" : "Déjà un espace ?"}{" "}
              <button type="button" onClick={() => switchMode(login ? "signup" : "login")} className="font-semibold text-spark hover:underline">
                {login ? "Créer mon espace" : "Se connecter"}
              </button>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Espace connecté ---------- */
