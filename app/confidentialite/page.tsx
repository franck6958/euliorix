import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { site } from "@/lib/data";

export const metadata: Metadata = { title: "Politique de confidentialité", alternates: { canonical: "/confidentialite" } };

export default function Confidentialite() {
  return (
    <LegalPage tag="<confidentialité />" title="Politique de confidentialité" intro="Ce que nous faisons de vos données, en langage simple. Version courte : le strict nécessaire, et rien d'autre." updated="décembre 2026">
      <h2>Quelles données collectons-nous ?</h2>
      <p>Uniquement celles que vous nous donnez via le formulaire de demande de devis : nom, e-mail, téléphone, type de projet, budget, délai et votre message.</p>
      <h2>Pourquoi ?</h2>
      <p>Pour une seule raison : <strong>vous répondre</strong> et préparer votre devis. Vos données ne sont jamais vendues, louées ni utilisées pour de la publicité.</p>
      <h2>Combien de temps les gardons-nous ?</h2>
      <p>Le temps de traiter votre demande, puis 3 ans au maximum si nous n&apos;avons pas travaillé ensemble. Si vous devenez client, le temps de notre collaboration et des obligations légales qui en découlent.</p>
      <h2>Qui y a accès ?</h2>
      <p>L&apos;équipe Euliorix uniquement, ainsi que nos prestataires techniques (hébergement du site, envoi d&apos;e-mails) qui n&apos;ont pas le droit de les utiliser pour autre chose.</p>
      <h2>Mesure d&apos;audience</h2>
      <p>Nous ne mesurons les visites que si vous l&apos;acceptez dans le bandeau de cookies. Voir la page <Link href="/cookies">Gestion des cookies</Link>.</p>
      <h2>Vos droits</h2>
      <p>Vous pouvez à tout moment demander à consulter, corriger ou supprimer vos données en écrivant à <a href={`mailto:${site.email}`}>{site.email}</a>. Nous vous répondons sous 30 jours au plus tard.</p>
    </LegalPage>
  );
}
