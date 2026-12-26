"use client";
import Link from "@/components/Lien";
import { useEffect, useState } from "react";

const KEY = "euliorix-consent";
export type Consent = "accepted" | "refused";

export function getConsent(): Consent | null {
  if (typeof window === "undefined") return null;
  const v = window.localStorage.getItem(KEY);
  return v === "accepted" || v === "refused" ? v : null;
}

function setConsent(v: Consent) {
  window.localStorage.setItem(KEY, v);
  window.dispatchEvent(new CustomEvent("euliorix-consent", { detail: v }));
}

/** Bandeau de cookies : comptage anonyme pour tous ; suivi détaillé (identifiant, adresse IP) seulement après « Accepter ». */
export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(getConsent() === null);
    const reopen = () => setVisible(true);
    window.addEventListener("euliorix-open-cookies", reopen);
    return () => window.removeEventListener("euliorix-open-cookies", reopen);
  }, []);

  if (!visible) return null;

  const choose = (v: Consent) => {
    setConsent(v);
    setVisible(false);
  };

  return (
    <div role="dialog" aria-live="polite" aria-label="Gestion des cookies" className="fixed inset-x-3 bottom-3 z-50 sm:left-5 sm:right-auto sm:max-w-md">
      <div className="cut rounded-2xl border border-violet-100 bg-white p-4 shadow-2xl shadow-violet/20 sm:p-6">
        <p className="tag mb-2 hidden sm:block">Cookies</p>
        <p className="text-[13px] leading-relaxed text-nuit/80 sm:text-sm">
          Nous comptons les visites de façon anonyme (pages vues, provenance, appareil, pays) pour améliorer le site. Si vous acceptez, nous suivons aussi votre visite en détail : un identifiant gardé dans ce navigateur et votre adresse IP.{" "}
          <Link href="/cookies" className="font-semibold text-violet underline underline-offset-2">En savoir plus</Link>
        </p>
        <div className="mt-3 flex gap-3 sm:mt-5">
          <button type="button" onClick={() => choose("refused")} className="btn-ghost flex-1 !px-3 !py-2 text-sm sm:!px-4 sm:!py-2.5">Refuser le suivi détaillé</button>
          <button type="button" onClick={() => choose("accepted")} className="btn-violet flex-1 !px-3 !py-2 text-sm sm:!px-4 sm:!py-2.5">Accepter</button>
        </div>
      </div>
    </div>
  );
}

export function CookieSettingsLink({ className = "" }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event("euliorix-open-cookies"))}>
      Paramètres des cookies
    </button>
  );
}
