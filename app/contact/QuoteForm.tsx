"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import {
  AlertCircle, AppWindow, ArrowLeft, ArrowRight, Box, Cctv, Check, CheckCircle2, ClipboardList, Globe, LayoutTemplate, Loader2, Megaphone, Palette, Plus,
  ShieldCheck, ShoppingBag, Smartphone, Sparkles, Store, type LucideIcon,
} from "lucide-react";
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

/** Icône de chaque type de projet, reconnue au début de son nom (les valeurs envoyées restent celles de `projectTypes`). */
const ICONS: [string, LucideIcon][] = [
  ["Site web vitrine", Globe], ["Site dynamique", LayoutTemplate], ["Boutique", ShoppingBag], ["Site métier", Store], ["Application de gestion", ClipboardList],
  ["Site immersif", Box], ["Application web", AppWindow], ["Application mobile", Smartphone], ["Design", Palette], ["Sécurisation", ShieldCheck],
  ["Communication", Megaphone], ["Vidéosurveillance", Cctv],
];
const iconOf = (o: string) => ICONS.find(([k]) => o.startsWith(k))?.[1] ?? Sparkles;

/** Le formulaire tient en 3 courtes étapes, une seule visible à la fois. */
const STEPS = [
  { title: "Votre projet", hint: "Touchez simplement la case qui vous correspond." },
  { title: "Votre idée", hint: "Quelques phrases suffisent. Pas besoin de mots techniques." },
  { title: "Vous", hint: "Pour savoir à qui répondre." },
] as const;
/** Étape où se trouve chaque champ obligatoire. */
const STEP_OF: Record<keyof Errors, number> = { projectType: 0, message: 1, name: 2, phone: 2, email: 2, consent: 2 };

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
  const [step, setStep] = useState(0);

  const defaultType =
    initialOffer === "E-commerce" ? "Boutique en ligne" : initialOffer === "Site dynamique" ? "Site dynamique" : initialOffer === "One Page" ? "Site web vitrine"
      : initialOffer?.includes("immersif") ? projectTypes[5]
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

  const read = () => Object.fromEntries(new FormData(form.current!).entries()) as Record<string, string>;

  /** Affiche une étape et remonte en haut du formulaire. */
  function goTo(n: number, focus?: string) {
    setStep(n);
    if (n !== 2) setCaptcha(null); // la case anti-robot n'existe qu'à la dernière étape
    requestAnimationFrame(() => {
      const el = focus ? form.current?.querySelector<HTMLElement>(`[data-field="${focus}"]`) : form.current;
      el?.scrollIntoView({ behavior: "smooth", block: focus ? "center" : "start" });
      (focus ? el?.querySelector<HTMLElement>("input, textarea") : null)?.focus({ preventScroll: true });
    });
  }

  /** Passe à l'étape suivante si celle-ci est complète. */
  function next() {
    const found = Object.fromEntries(Object.entries(check(read())).filter(([k]) => STEP_OF[k as keyof Errors] === step)) as Errors;
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) return goTo(step, first);
    goTo(step + 1);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step < STEPS.length - 1) return next(); // « Entrée » dans un champ = étape suivante
    const data = read();
    const found = check(data);
    setErrors(found);
    const first = Object.keys(found)[0] as keyof Errors | undefined;
    if (first) {
      setStatus("idle");
      goTo(STEP_OF[first], first);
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
        body: JSON.stringify({ ...data, captcha, elapsed: Date.now() - startedAt.current, visit: window.__euliorixVisit }),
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
        <span className="verre-icone mx-auto flex h-16 w-16 items-center justify-center rounded-2xl"><CheckCircle2 className="h-9 w-9" strokeWidth={1.75} /></span>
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
  const last = step === STEPS.length - 1;

  return (
    <form ref={form} onSubmit={onSubmit} noValidate className="mt-8 scroll-mt-28">
      {/* Progression : 3 étapes, on peut revenir sur une étape déjà faite */}
      <ol className="grid grid-cols-3 gap-2">
        {STEPS.map((st, i) => {
          const done = i < step;
          const on = i === step;
          return (
            <li key={st.title}>
              <button type="button" disabled={i > step} onClick={() => goTo(i)} aria-current={on ? "step" : undefined}
                className="group w-full text-left disabled:cursor-default">
                <span className={`block h-1.5 rounded-full transition-colors duration-300 ${i <= step ? "bg-violet" : "bg-violet-100"}`} />
                <span className={`mt-2 flex items-center gap-1.5 text-[13px] font-semibold ${on ? "text-violet" : done ? "text-nuit/70 group-hover:text-violet" : "text-nuit/40"}`}>
                  {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <span className="font-display">{i + 1}.</span>}
                  {st.title}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-7">
        {step > 0 && <p className="mb-5 text-[14px] text-nuit/60">{STEPS[step].hint}</p>}

        {nErr > 0 && (
          <p role="alert" className="mb-5 flex items-start gap-2.5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {nErr === 1 ? "Il reste une information à compléter." : `Il reste ${nErr} informations à compléter.`} Elle{nErr > 1 ? "s sont indiquées" : " est indiquée"} en rouge ci-dessous.
          </p>
        )}

        {/* Étape 1 : le projet. Les étapes cachées restent dans le formulaire, leurs réponses sont gardées. */}
        <div hidden={step !== 0} className="space-y-5">
          <Choices name="projectType" label="De quoi avez-vous besoin ?" options={projectTypes} defaultValue={defaultType} error={errors.projectType} onPick={() => clear("projectType")} />
          <Choices name="budget" label="Votre budget en FCFA" optional compact="grid-cols-2 sm:grid-cols-3" options={budgets} />
          <Choices name="delay" label="Pour quand ?" optional compact="grid-cols-2 sm:grid-cols-4" options={delays} />
        </div>

        {/* Étape 2 : l'idée */}
        <div hidden={step !== 1}>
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
        </div>

        {/* Étape 3 : les coordonnées, puis l'envoi */}
        <div hidden={step !== 2}>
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
        </div>
      </div>

      {/* Piège à robots : invisible pour les humains */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Ne pas remplir</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      {last ? (
        <div className="mt-7 space-y-4 sm:rounded-2xl sm:bg-lavande/60 sm:p-6">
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
            <Turnstile ref={turnstile} theme="dark" onToken={setCaptcha} />
          </div>

          {status === "error" && (
            <p role="alert" className="flex items-start gap-2.5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error} Vous pouvez réessayer, ou nous écrire directement sur WhatsApp.</span>
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
            <button type="button" onClick={() => goTo(step - 1)} className="btn-ghost justify-center"><ArrowLeft className="h-4 w-4" /> Retour</button>
            <button type="submit" disabled={status === "sending"} className="btn-spark w-full !py-4 text-base disabled:opacity-60 sm:w-auto sm:px-10">
              {status === "sending" ? (<><Loader2 className="h-5 w-5 animate-spin" /> Envoi en cours…</>) : (<>Envoyer ma demande <ArrowRight className="h-5 w-5" /></>)}
            </button>
          </div>
          <p className="text-[13px] text-nuit/55">C&apos;est gratuit et sans engagement. Nous vous répondons en général dans la journée.</p>
        </div>
      ) : (
        <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
          {step > 0 && <button type="button" onClick={() => goTo(step - 1)} className="btn-ghost justify-center"><ArrowLeft className="h-4 w-4" /> Retour</button>}
          <button type="button" onClick={next} className="btn-violet w-full !py-4 text-base sm:w-auto sm:px-10">
            Continuer <ArrowRight className="h-5 w-5" />
          </button>
          <span className="text-center text-[13px] text-nuit/50 sm:ml-auto">Étape {step + 1} sur {STEPS.length}</span>
        </div>
      )}
    </form>
  );
}

const fieldCls = (err?: string) => `field !py-3.5 !text-base ${err ? "!border-red-400 !bg-red-50/40" : ""}`;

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

/** Choix à toucher : tuiles avec icône, ou petites cases alignées (`compact` : colonnes de la grille). */
function Choices({ name, label, options, defaultValue = "", optional, compact, error, onPick }: {
  name: string; label: string; options: string[]; defaultValue?: string; optional?: boolean; compact?: string; error?: string; onPick?: () => void;
}) {
  const [val, setVal] = useState(defaultValue);
  return (
    <div data-field={name} role="radiogroup" aria-label={label}>
      <p className="mb-2 flex items-baseline gap-1.5 font-display text-[15px] font-semibold text-violet">
        {label} {optional && <span className="font-sans text-[13px] font-normal text-nuit/45">(facultatif)</span>}
        {optional && val && <button type="button" onClick={() => setVal("")} className="ml-auto font-sans text-[13px] font-semibold text-nuit/50 hover:text-violet">Effacer</button>}
      </p>
      <div className={`grid gap-2 ${compact ?? "grid-cols-3 sm:grid-cols-4"}`}>
        {options.map((o) => {
          const on = val === o;
          const tone = `border-2 bg-white cursor-pointer transition-all duration-200 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-violet/40 ${on ? "!border-spark !bg-[#8A35A0] font-semibold !text-white shadow-lg shadow-violet/30" : error ? "border-red-300 hover:border-violet-300" : "border-violet-100 hover:border-violet-300"}`;
          const input = <input type="radio" name={name} value={o} checked={on} onChange={() => { setVal(o); onPick?.(); }} className="sr-only" />;
          if (compact) {
            return (
              <label key={o} className={`relative flex min-h-11 items-center justify-center rounded-xl px-2 py-2 text-center text-[13px] leading-tight sm:text-[13.5px] ${tone}`}>
                {input}{o.replace(" FCFA", "").replace(/(\d) (?=\d)/g, "$1\u00A0")}
              </label>
            );
          }
          // « Site métier (restaurant, hôtel…) » : le nom en grand, la précision en petit dessous.
          const [, title, detail] = o.match(/^(.*?)(?: \((.*)\))?$/)!;
          const I = iconOf(o);
          const wide = o.startsWith("Autre");
          return (
            <label key={o} title={o} className={`group relative flex items-center rounded-2xl ${wide ? "col-span-full min-h-12 justify-center gap-2.5 px-3 py-2" : "flex-col justify-center px-1.5 py-3 text-center hover:-translate-y-0.5"} ${tone}`}>
              {input}
              <I aria-hidden className={`shrink-0 transition-transform duration-200 group-hover:scale-110 ${wide ? "h-5 w-5" : "mb-1.5 h-6 w-6"}`} strokeWidth={1.75} />
              <span className="max-w-full text-[12px] font-semibold leading-tight sm:text-[13.5px]" lang="fr">{title.replace("Vidéosurveillance", "Vidéo\u00ADsurveillance").replace("Communication", "Communi\u00ADcation")}</span>
              {detail && <span className="mt-0.5 hidden text-[11.5px] leading-tight opacity-65 sm:block">{detail}</span>}
              {on && <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-spark text-nuit"><Check className="h-3 w-3" strokeWidth={3.5} /></span>}
            </label>
          );
        })}
      </div>
      {error && <FieldError>{error}</FieldError>}
    </div>
  );
}
