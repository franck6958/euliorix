"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { AlertCircle, ArrowRight, Check, CheckCircle2, Loader2, Plus } from "lucide-react";
import { budgets, delays, projectTypes, sectorGroups } from "@/lib/data";
import { Sparkle } from "@/components/Sparkle";
import { Turnstile, type TurnstileHandle } from "@/components/Turnstile";

type Status = "idle" | "sending" | "sent" | "error";
type Errors = Partial<Record<"name" | "email" | "phone" | "projectType" | "message" | "consent", string>>;

/** Phrases toutes prêtes : un clic les ajoute au message, pour ceux qui ne savent pas quoi écrire. */
const IDEAS = [
  "J'ai déjà un logo.",
  "Je n'ai pas encore de logo.",
  "Je veux pouvoir modifier les textes moi-même.",
  "J'ai besoin du paiement Mobile Money.",
  "Je n'ai pas encore de nom de domaine.",
  "Je veux être contacté(e) sur WhatsApp.",
];

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

export function QuoteForm({ initialMessage = "", initialOffer }: { initialMessage?: string; initialOffer?: string }) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const startedAt = useRef(Date.now());
  const [captcha, setCaptcha] = useState<string | null>(null);
  const turnstile = useRef<TurnstileHandle>(null);
  const form = useRef<HTMLFormElement>(null);
  const [message, setMessage] = useState(initialMessage);

  const defaultType =
    initialOffer === "E-commerce" ? "Boutique en ligne" : initialOffer === "Site dynamique" ? "Site dynamique" : initialOffer === "One Page" ? "Site web vitrine"
      : sectorGroups[0].offers.some((o) => o.name === initialOffer) ? projectTypes[3]
      : sectorGroups[1].offers.some((o) => o.name === initialOffer) ? projectTypes[4] : "";

  /** Vérifie le formulaire et explique simplement ce qui manque, champ par champ. */
  function check(d: Record<string, string>): Errors {
    const e: Errors = {};
    if (!d.name?.trim()) e.name = "Indiquez votre nom, pour que nous sachions à qui répondre.";
    if (!d.email?.trim()) e.email = "Indiquez votre adresse e-mail.";
    else if (!isEmail(d.email.trim())) e.email = "Cette adresse ne semble pas complète. Exemple : jeanne@gmail.com";
    if ((d.phone || "").replace(/\D/g, "").length < 8) e.phone = "Indiquez votre numéro (au moins 8 chiffres), de préférence celui de WhatsApp.";
    if (!d.projectType) e.projectType = "Choisissez le type de projet. Si vous hésitez, prenez « Autre / je ne sais pas encore ».";
    if ((d.message || "").trim().length < 10) e.message = "Écrivez quelques mots sur votre projet (au moins une phrase). Les suggestions ci-dessous peuvent vous aider.";
    if (d.consent !== "oui") e.consent = "Cochez cette case pour que nous puissions vous répondre.";
    return e;
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
    const found = check(data);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      setStatus("idle");
      const el = form.current?.querySelector<HTMLElement>(`[data-field="${first}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.querySelector<HTMLElement>("input, textarea")?.focus({ preventScroll: true });
      return;
    }
    if (!captcha) {
      setStatus("error");
      setError("La vérification anti-robot n'est pas encore terminée. Patientez quelques secondes, puis appuyez à nouveau sur « Envoyer ».");
      return;
    }
    setStatus("sending");
    setError("");
    try {
      const res = await fetch("/api/devis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, captcha, elapsed: Date.now() - startedAt.current }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "L'envoi a échoué.");
      setStatus("sent");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      turnstile.current?.reset(); // un jeton ne sert qu'une fois
      setStatus("error");
      setError(err instanceof Error ? err.message : "L'envoi a échoué.");
    }
  }

  // Dès qu'un champ est corrigé, son message d'erreur disparaît.
  const clear = (k: keyof Errors) => errors[k] && setErrors((p) => ({ ...p, [k]: undefined }));

  function addIdea(t: string) {
    setMessage((m) => (m.includes(t) ? m : `${m.trim()}${m.trim() ? "\n" : ""}${t}`));
    clear("message");
  }

  if (status === "sent") {
    return (
      <div role="status" className="mt-8 rounded-2xl bg-white p-10 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-violet" strokeWidth={1.75} />
        <h3 className="mt-5 text-2xl font-bold">
          Merci ! Nous revenons vers vous très vite.
          <Sparkle className="ml-2 h-5 w-5 align-middle" />
        </h3>
        <p className="mt-3 text-nuit/70">Votre demande est bien arrivée. Nous vous répondons en général dans la journée, par WhatsApp ou par e-mail.</p>
        <Link href="/realisations" className="btn-ghost mt-6">Voir nos réalisations</Link>
      </div>
    );
  }

  const nErr = Object.values(errors).filter(Boolean).length;

  return (
    <form ref={form} onSubmit={onSubmit} noValidate className="mt-8 space-y-8">
      {nErr > 0 && (
        <p role="alert" className="flex items-start gap-2.5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {nErr === 1 ? "Il reste une information à compléter." : `Il reste ${nErr} informations à compléter.`} Elles sont indiquées en rouge ci-dessous.
        </p>
      )}

      {/* Étape 1 */}
      <Step n={1} title="Vous" hint="Pour savoir à qui répondre.">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="name" label="Votre nom" error={errors.name}>
            <input id="name" name="name" maxLength={100} autoComplete="name" onInput={() => clear("name")} className={fieldCls(errors.name)} placeholder="Exemple : Jeanne Mbarga" />
          </Field>
          <Field id="phone" label="Votre numéro WhatsApp" help="C'est le plus rapide pour vous répondre." error={errors.phone}>
            <input id="phone" name="phone" type="tel" inputMode="tel" maxLength={30} autoComplete="tel" onInput={() => clear("phone")} className={fieldCls(errors.phone)} placeholder="Exemple : 6 59 71 56 81" />
          </Field>
          <div className="sm:col-span-2">
            <Field id="email" label="Votre adresse e-mail" help="Nous y envoyons le devis." error={errors.email}>
              <input id="email" name="email" type="email" inputMode="email" maxLength={150} autoComplete="email" autoCapitalize="none" onInput={() => clear("email")} className={fieldCls(errors.email)} placeholder="Exemple : jeanne@gmail.com" />
            </Field>
          </div>
        </div>
      </Step>

      {/* Étape 2 */}
      <Step n={2} title="Votre projet" hint="Touchez simplement la case qui vous correspond.">
        <Choices name="projectType" label="Ce dont vous avez besoin" options={projectTypes} defaultValue={defaultType} error={errors.projectType} onPick={() => clear("projectType")} cols="sm:grid-cols-2 lg:grid-cols-3" />
        <div className="mt-6 space-y-6">
          <Choices name="budget" label="Votre budget" optional options={budgets} cols="sm:grid-cols-2 lg:grid-cols-3" />
          <Choices name="delay" label="Pour quand ?" optional options={delays} cols="sm:grid-cols-2" />
        </div>
      </Step>

      {/* Étape 3 */}
      <Step n={3} title="Votre idée" hint="Quelques phrases suffisent. Pas besoin de mots techniques.">
        <Field id="message" label="Parlez-nous de votre projet" error={errors.message}>
          <textarea
            id="message"
            name="message"
            maxLength={3000}
            rows={5}
            value={message}
            onChange={(e) => { setMessage(e.target.value); clear("message"); }}
            className={`${fieldCls(errors.message)} resize-y`}
            placeholder="Exemple : je tiens un restaurant à Douala et je veux que mes clients voient le menu et réservent une table."
          />
        </Field>
        <p className="mt-3 text-[13px] font-semibold text-nuit/60">Vous ne savez pas quoi écrire ? Touchez une phrase pour l&apos;ajouter :</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {IDEAS.map((t) => {
            const used = message.includes(t);
            return (
              <button key={t} type="button" onClick={() => addIdea(t)} disabled={used}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium transition-colors ${used ? "bg-violet text-white" : "bg-lavande text-violet hover:bg-violet-100"}`}>
                {used ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />} {t}
              </button>
            );
          })}
        </div>
      </Step>

      {/* Piège à robots : invisible pour les humains */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Ne pas remplir</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="space-y-4 rounded-2xl bg-lavande/60 p-5 sm:p-6">
        <div data-field="consent">
          <label className="flex cursor-pointer gap-3 text-sm leading-relaxed text-nuit/80">
            <input type="checkbox" name="consent" value="oui" onChange={() => clear("consent")} className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-violet" />
            <span>
              J&apos;accepte qu&apos;Euliorix utilise ces informations uniquement pour répondre à ma demande.{" "}
              <Link href="/confidentialite" className="font-semibold text-violet underline underline-offset-2">En savoir plus</Link>
            </span>
          </label>
          {errors.consent && <FieldError>{errors.consent}</FieldError>}
        </div>

        <div className="sm:max-w-sm">
          <Turnstile ref={turnstile} onToken={setCaptcha} />
        </div>

        {status === "error" && (
          <p role="alert" className="flex items-start gap-2.5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error} Vous pouvez réessayer, ou nous écrire directement sur WhatsApp.</span>
          </p>
        )}

        <button type="submit" disabled={status === "sending"} className="btn-spark w-full !py-4 text-base disabled:opacity-60 sm:w-auto sm:px-10">
          {status === "sending" ? (<><Loader2 className="h-5 w-5 animate-spin" /> Envoi en cours…</>) : (<>Envoyer ma demande <ArrowRight className="h-5 w-5" /></>)}
        </button>
        <p className="text-[13px] text-nuit/55">C&apos;est gratuit et sans engagement. Nous vous répondons en général dans la journée.</p>
      </div>
    </form>
  );
}

const fieldCls = (err?: string) => `field !py-3.5 !text-base ${err ? "!border-red-400 !bg-red-50/40" : ""}`;

function Step({ n, title, hint, children }: { n: number; title: string; hint: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-5 flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet font-display text-base font-extrabold text-white">{n}</span>
        <span>
          <span className="block font-display text-lg font-bold text-nuit">{title}</span>
          <span className="block text-[13px] text-nuit/55">{hint}</span>
        </span>
      </legend>
      {children}
    </fieldset>
  );
}

function Field({ id, label, help, error, children }: { id: string; label: string; help?: string; error?: string; children: React.ReactNode }) {
  return (
    <div data-field={id}>
      <label htmlFor={id} className="mb-1.5 block font-display text-[15px] font-semibold text-violet">{label}</label>
      {children}
      {error ? <FieldError>{error}</FieldError> : help && <p className="mt-1.5 text-[13px] text-nuit/55">{help}</p>}
    </div>
  );
}

function FieldError({ children }: { children: React.ReactNode }) {
  return <p className="mt-1.5 flex items-start gap-1.5 text-[13px] font-medium text-red-700"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{children}</p>;
}

/** Choix en grandes cases à toucher, plus simple qu'une liste déroulante. */
function Choices({ name, label, options, defaultValue = "", optional, error, onPick, cols }: {
  name: string; label: string; options: string[]; defaultValue?: string; optional?: boolean; error?: string; onPick?: () => void; cols: string;
}) {
  const [val, setVal] = useState(defaultValue);
  return (
    <div data-field={name} role="radiogroup" aria-label={label}>
      <p className="mb-2 font-display text-[15px] font-semibold text-violet">
        {label} {optional && <span className="font-sans text-[13px] font-normal text-nuit/45">(facultatif)</span>}
      </p>
      <div className={`grid gap-2 ${cols}`}>
        {options.map((o) => {
          const on = val === o;
          return (
            <label key={o} className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 bg-white px-4 py-3 text-[14.5px] transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-violet/40 ${on ? "border-violet bg-lavande/50 font-semibold text-violet" : error ? "border-red-300 hover:border-violet-300" : "border-violet-100 hover:border-violet-300"}`}>
              <input type="radio" name={name} value={o} checked={on} onChange={() => { setVal(o); onPick?.(); }} className="sr-only" />
              <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${on ? "border-violet bg-violet text-white" : "border-violet-200"}`}>
                {on && <Check className="h-3 w-3" strokeWidth={3.5} />}
              </span>
              <span>{o.replace(/(\d) (?=\d)/g, "$1 ")}</span>
            </label>
          );
        })}
      </div>
      {optional && val && <button type="button" onClick={() => setVal("")} className="mt-1.5 text-[13px] font-semibold text-nuit/50 hover:text-violet">Effacer mon choix</button>}
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}
