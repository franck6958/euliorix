"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

/**
 * Case « Je ne suis pas un robot » de Cloudflare Turnstile.
 * La coche s'active toute seule pour un visiteur humain :
 * aucun puzzle à résoudre. Le jeton obtenu est renvoyé par `onToken` et doit être vérifié côté serveur.
 */

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window { turnstile?: TurnstileApi }
}

/** Clé publique de test Cloudflare (toujours validée) si aucune clé n'est configurée. */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "1x00000000000000000000AA";
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let loading: Promise<void> | null = null;
function loadScript() {
  if (window.turnstile) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error("turnstile")); };
    document.head.appendChild(s);
  });
  return loading;
}

export type TurnstileHandle = { reset: () => void };

type Props = {
  onToken: (token: string | null) => void;
  /** "light" sur fond clair, "dark" sur fond sombre. */
  theme?: "light" | "dark" | "auto";
  /** "always" : case visible (par défaut). "interaction-only" : invisible sauf si Cloudflare a un doute. */
  appearance?: "always" | "interaction-only";
  className?: string;
};

export const Turnstile = forwardRef<TurnstileHandle, Props>(function Turnstile({ onToken, theme = "light", appearance = "always", className = "" }, ref) {
  const box = useRef<HTMLDivElement>(null);
  // La case « flexible » de Cloudflare mesure au moins 300 px : en dessous (petits téléphones), on passe au format compact.
  const [compact, setCompact] = useState(false);
  const id = useRef<string | null>(null);
  const cb = useRef(onToken);
  cb.current = onToken;

  useImperativeHandle(ref, () => ({
    reset: () => {
      cb.current(null);
      if (id.current && window.turnstile) window.turnstile.reset(id.current);
    },
  }));

  useEffect(() => {
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !box.current || !window.turnstile) return;
        const small = box.current.getBoundingClientRect().width < 300;
        setCompact(small);
        id.current = window.turnstile.render(box.current, {
          sitekey: SITE_KEY,
          theme,
          language: "fr",
          size: small ? "compact" : "flexible",
          appearance,
          "response-field": false,
          callback: (t: string) => cb.current(t),
          "expired-callback": () => cb.current(null),
          "error-callback": () => { cb.current(null); },
          "timeout-callback": () => cb.current(null),
        });
      })
      .catch(() => cb.current(null));
    return () => {
      cancelled = true;
      cb.current(null);
      if (id.current && window.turnstile) window.turnstile.remove(id.current);
      id.current = null;
    };
  }, [theme, appearance]);

  // La case Cloudflare mesure 65 px de haut (140 px en format compact). On coupe tout ce qui dépasse :
  // cela masque la mention rouge « À des fins de test uniquement » des clés de test.
  // Même règle pour la version discrète (« interaction-only ») : au plus cette hauteur, rien en dessous.
  const h = compact ? 140 : 65;
  return (
    <div
      className={`w-full overflow-hidden rounded-[4px] ${appearance === "always" ? (compact ? "h-[140px]" : "h-[65px]") : ""} ${className}`}
      style={{ maxHeight: h }}
    >
      <div ref={box} className="w-full" />
    </div>
  );
});
