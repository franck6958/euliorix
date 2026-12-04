"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { budgets, delays, projectTypes, sectorGroups } from "@/lib/data";
import { Sparkle } from "@/components/Sparkle";
import { Turnstile, type TurnstileHandle } from "@/components/Turnstile";

type Status = "idle" | "sending" | "sent" | "error";

export function QuoteForm({ initialMessage = "", initialOffer }: { initialMessage?: string; initialOffer?: string }) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const startedAt = useRef(Date.now());
  const [captcha, setCaptcha] = useState<string | null>(null);
  const turnstile = useRef<TurnstileHandle>(null);

  const defaultType =
    initialOffer === "E-commerce" ? "Boutique en ligne" : initialOffer === "Site dynamique" ? "Site dynamique" : initialOffer === "One Page" ? "Site web vitrine"
      : sectorGroups[0].offers.some((o) => o.name === initialOffer) ? projectTypes[3]
      : sectorGroups[1].offers.some((o) => o.name === initialOffer) ? projectTypes[4] : "";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!captcha) {
      setStatus("error");
      setError("Merci de patienter : la vérification anti-robot n'est pas encore terminée.");
      return;
    }
    setStatus("sending");
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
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

  if (status === "sent") {
    return (
      <div role="status" className="mt-8 rounded-2xl bg-white p-10 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-violet" strokeWidth={1.75} />
        <h3 className="mt-5 text-2xl font-bold">
          Merci ! Nous revenons vers vous très vite.
          <Sparkle className="ml-2 h-5 w-5 align-middle" />
        </h3>
        <p className="mt-3 text-nuit/70">Votre demande est bien arrivée. En attendant, vous pouvez jeter un œil à nos réalisations.</p>
        <Link href="/realisations" className="btn-ghost mt-6">Voir les réalisations</Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 grid gap-5 sm:grid-cols-2" noValidate={false}>
      <Field label="Votre nom *" htmlFor="name">
        <input id="name" name="name" required maxLength={100} autoComplete="name" className="field" placeholder="Jeanne Mbarga" />
      </Field>
      <Field label="Votre adresse e-mail *" htmlFor="email">
        <input id="email" name="email" type="email" required maxLength={150} autoComplete="email" className="field" placeholder="jeanne@exemple.com" />
      </Field>
      <Field label="Votre téléphone / WhatsApp *" htmlFor="phone">
        <input id="phone" name="phone" type="tel" required maxLength={30} autoComplete="tel" className="field" placeholder="+237 6XX XX XX XX" />
      </Field>
      <Field label="Le type de projet *" htmlFor="projectType">
        <select id="projectType" name="projectType" required defaultValue={defaultType} className="field">
          <option value="" disabled>Choisissez…</option>
          {projectTypes.map((t) => <option key={t}>{t}</option>)}
        </select>
      </Field>
      <Field label="Votre budget approximatif" htmlFor="budget">
        <select id="budget" name="budget" defaultValue="" className="field">
          <option value="">Choisissez…</option>
          {budgets.map((t) => <option key={t}>{t}</option>)}
        </select>
      </Field>
      <Field label="Votre délai souhaité" htmlFor="delay">
        <select id="delay" name="delay" defaultValue="" className="field">
          <option value="">Choisissez…</option>
          {delays.map((t) => <option key={t}>{t}</option>)}
        </select>
      </Field>
      <div className="sm:col-span-2">
        <Field label="Parlez-nous de votre idée *" htmlFor="message">
          <textarea id="message" name="message" required minLength={10} maxLength={3000} rows={6} defaultValue={initialMessage} className="field resize-y" placeholder="Votre activité, ce que vous aimeriez obtenir, des sites qui vous inspirent…" />
        </Field>
      </div>

      {/* Piège à robots : invisible pour les humains */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Ne pas remplir</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <label className="flex gap-3 text-sm leading-relaxed text-nuit/75 sm:col-span-2">
        <input type="checkbox" name="consent" value="oui" required className="mt-1 h-5 w-5 shrink-0 accent-violet" />
        <span>
          J&apos;accepte qu&apos;Euliorix utilise ces informations uniquement pour répondre à ma demande. *{" "}
          <Link href="/confidentialite" className="font-semibold text-violet underline underline-offset-2">Politique de confidentialité</Link>
        </span>
      </label>

      <div className="sm:col-span-2 sm:max-w-sm">
        <Turnstile ref={turnstile} onToken={setCaptcha} />
      </div>

      {status === "error" && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800 sm:col-span-2">
          {error} Vous pouvez réessayer, ou nous écrire directement sur WhatsApp.
        </p>
      )}

      <div className="sm:col-span-2">
        <button type="submit" disabled={status === "sending" || !captcha} className="btn-spark w-full disabled:opacity-60 sm:w-auto">
          {status === "sending" ? (<><Loader2 className="h-4 w-4 animate-spin" /> Envoi en cours…</>) : (<>Envoyer ma demande <ArrowRight className="h-4 w-4" /></>)}
        </button>
      </div>
    </form>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block font-display text-sm font-semibold text-violet">{label}</label>
      {children}
    </div>
  );
}
