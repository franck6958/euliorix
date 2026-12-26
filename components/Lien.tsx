"use client";
// Lien interne qui ne précharge sa page qu'au survol ou au toucher. Sinon Next.js télécharge toutes les pages visibles
// d'avance et, sur une connexion lente, le clic du visiteur attend derrière. Une barre en haut montre le chargement.
import NextLink, { useLinkStatus } from "next/link";
import { useEffect, useState, type ComponentProps } from "react";
import { createPortal } from "react-dom";

export function LoadingBar() {
  const { pending } = useLinkStatus();
  return pending ? createPortal(<div role="status" aria-label="Chargement de la page" className="lien-barre" />, document.body) : null;
}

type Props = ComponentProps<typeof NextLink> & {
  /** Menu principal : préchargé, mais seulement une fois la page affichée et la connexion libre. */
  later?: boolean;
};

export default function Lien({ later, children, onMouseEnter, onTouchStart, onFocus, ...props }: Props) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!later) return;
    let t = 0;
    const start = () => { t = window.setTimeout(() => setNear(true), 500); };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => { window.clearTimeout(t); window.removeEventListener("load", start); };
  }, [later]);
  return (
    <NextLink
      {...props}
      prefetch={near ? null : false}
      onMouseEnter={(e) => { setNear(true); onMouseEnter?.(e); }}
      onTouchStart={(e) => { setNear(true); onTouchStart?.(e); }}
      onFocus={(e) => { setNear(true); onFocus?.(e); }}
    >
      {children}
      <LoadingBar />
    </NextLink>
  );
}
