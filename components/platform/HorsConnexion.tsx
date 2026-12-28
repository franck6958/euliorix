"use client";
// Ce qui change selon que l'espace est ouvert ou non sur ce navigateur.
import type { ReactNode } from "react";
import { useSignedIn } from "@/components/signedIn";

/** Présentation et démonstration : utiles aux visiteurs, masquées pour une personne connectée. */
export function HorsConnexion({ children, sinon = null }: { children: ReactNode; sinon?: ReactNode }) {
  return useSignedIn() ? sinon : children;
}

/** Section de l'espace : décor animé en pleine largeur une fois connecté, page claire pour les visiteurs. */
export function CadreEspace({ children }: { children: ReactNode }) {
  const on = useSignedIn();
  return (
    <section id="mon-espace" className={on ? "es-scene px-3 pb-14 pt-28 sm:px-6" : "scroll-mt-24 px-5 pt-14 sm:px-8 sm:pt-20"}>
      {on && <div aria-hidden className="es-decor"><i /><i /><i /></div>}
      <div className={`relative mx-auto ${on ? "max-w-[1680px]" : "max-w-[1440px]"}`}>{children}</div>
    </section>
  );
}
