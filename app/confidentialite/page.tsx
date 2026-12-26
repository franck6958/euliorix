import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { site } from "@/lib/data";

export const metadata: Metadata = { title: "Politique de confidentialité", alternates: { canonical: "/confidentialite" } };

export default function Confidentialite() {
  return (
    <LegalPage tag="Vos données" title="Politique de confidentialité" intro="Ce que nous faisons de vos données, en langage simple. Version courte : le strict nécessaire, et rien d'autre." updated="décembre 2026">
      <h2>Quelles données collectons-nous ?</h2>
      <p>Celles que vous nous donnez via le formulaire de demande de devis : nom, e-mail, téléphone, type de projet, budget, délai et votre message. Et des statistiques de visite, décrites ci-dessous dans « Mesure d&apos;audience ».</p>
      <h2>Pourquoi ?</h2>
      <p>Pour une seule raison : <strong>vous répondre</strong> et préparer votre devis. Vos données ne sont jamais vendues, louées ni utilisées pour de la publicité.</p>
      <h2>Combien de temps les gardons-nous ?</h2>
      <p>Le temps de traiter votre demande, puis 3 ans au maximum si nous n&apos;avons pas travaillé ensemble. Si vous devenez client, le temps de notre collaboration et des obligations légales qui en découlent.</p>
      <h2>Qui y a accès ?</h2>
      <p>L&apos;équipe Euliorix uniquement, ainsi que nos prestataires techniques (hébergement du site, envoi d&apos;e-mails) qui n&apos;ont pas le droit de les utiliser pour autre chose.</p>
      <h2>Mesure d&apos;audience</h2>
      <p>Toutes les visites sont comptées de façon anonyme (pages vues, provenance, appareil, navigateur, pays), sans identifiant ni adresse IP enregistrée. Si vous l&apos;acceptez dans le bandeau de cookies, nous enregistrons aussi votre adresse IP et un identifiant au hasard qui permet de reconnaître une visite suivante. Si vous êtes client connecté ou si vous nous avez envoyé une demande de devis, la visite est rattachée à votre nom. Ces données sont gardées 13 mois au plus, sur notre hébergement, et ne sont vues que par l&apos;équipe Euliorix. Détails sur la page <Link href="/cookies">Gestion des cookies</Link>.</p>
      <h2>Vos droits</h2>
      <p>Vous pouvez à tout moment demander à consulter, corriger ou supprimer vos données en écrivant à <a href={`mailto:${site.email}`}>{site.email}</a>. Nous vous répondons sous 30 jours au plus tard.</p>
    </LegalPage>
  );
}
