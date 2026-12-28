"use client";
// Ce qui change selon que l'espace est ouvert ou non sur ce navigateur.
import type { ReactNode } from "react";
import { useSignedIn } from "@/components/signedIn";

/** Présentation et démonstration : utiles aux visiteurs, masquées pour une personne connectée. */
export function HorsConnexion({ children, sinon = null }: { children: ReactNode; sinon?: ReactNode }) {
  return useSignedIn() ? sinon : children;
}

/** Section de l'espace : décor animé en pleine largeur, pour la connexion comme pour le tableau de bord. */
export function CadreEspace({ children }: { children: ReactNode }) {
  const on = useSignedIn();
  return (
    <section id="mon-espace" className={`es-scene px-3 sm:px-6 ${on ? "pb-14 pt-28" : "es-scene-connexion scroll-mt-[72px] py-12 sm:py-16"}`}>
      <div aria-hidden className="es-decor"><i /><i /><i /></div>
      <div className={"relative mx-auto w-full max-w-[1680px]"}>{children}</div>
    </section>
  );
}
