import type { Metadata } from "next";
import Link from "next/link";
import { TypeWriter } from "@/components/TypeWriter";

export const metadata: Metadata = { title: "Page introuvable", robots: { index: false, follow: true } };

export default function NotFound() {
  return (
    <section className="flex min-h-[80vh] items-center justify-center bg-lavande px-5 pt-[72px] text-center">
      <div>
        <p className="tag">Erreur 404</p>
        <h1 className="mt-3 text-5xl font-extrabold sm:text-6xl"><TypeWriter text="Page introuvable" /></h1>
        <p className="mx-auto mt-4 max-w-md text-lg text-nuit/70">Cette page n&apos;existe pas, ou plus. Pas de panique, on vous ramène en lieu sûr.</p>
        <Link href="/" className="btn-spark mt-8">Retour à l&apos;accueil</Link>
      </div>
    </section>
  );
}
