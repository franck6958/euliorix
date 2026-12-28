"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Mail, RefreshCw } from "lucide-react";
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

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14">
      <div className="verre verre-menu-plat min-w-0">
        <p className="tag !text-spark">Espace client</p>
        <h2 className="mt-3 text-3xl font-bold sm:text-4xl">Accédez à votre espace</h2>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/80">
          Pas de mot de passe à retenir : connectez-vous avec votre compte Google, ou recevez un code de confirmation par e-mail.
        </p>
        <ul className="mt-6 hidden gap-2.5 text-[14px] text-white/90 sm:grid">
          {["Suivez l'avancement de votre projet", "Validez ou commentez les maquettes", "Signez vos devis, retrouvez vos factures", "Écrivez à l'équipe"].map((x) => (
            <li key={x} className="es-pop flex items-center gap-3 rounded-2xl bg-white/70 px-4 py-3 ring-1 ring-violet-100"><Check className="h-4 w-4 shrink-0 text-spark" strokeWidth={3} />{x}</li>
          ))}
        </ul>
      </div>

      <div className="verre verre-panneau verre-connexion min-w-0 px-4 py-6 sm:p-10">
        {pending ? (
          <div className="es-pop">
            <button onClick={reset} className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-violet hover:underline"><ArrowLeft className="h-4 w-4" /> Changer d&apos;adresse</button>
            <span className="verre-icone flex h-14 w-14 items-center justify-center rounded-2xl"><Mail className="h-7 w-7" /></span>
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
            <Turnstile ref={turnstile} theme="dark" appearance="interaction-only" onToken={setCaptcha} className="mt-4" />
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
              <Turnstile ref={turnstile} theme="dark" onToken={(t) => { setCaptcha(t); if (t) setError(null); }} />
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
