import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { site } from "@/lib/data";

export const metadata: Metadata = { title: "Mentions légales", alternates: { canonical: "/mentions-legales" } };

export default function MentionsLegales() {
  return (
    <LegalPage tag="Informations légales" title="Mentions légales" intro="Qui édite ce site, qui l'héberge, et à qui appartient son contenu." updated="décembre 2026">
      <h2>Éditeur du site</h2>
      {/* À COMPLÉTER : forme juridique, numéro RCCM / NIU, adresse, responsable de la publication */}
      <ul>
        <li>Nom : Euliorix</li>
        <li>Activité : ingénierie logicielle, création de sites web et d&apos;applications</li>
        <li>Pays : {site.city}</li>
        <li>Téléphone : {site.phone}</li>
        <li>WhatsApp : {site.whatsapp}</li>
        <li>E-mail : <a href={`mailto:${site.email}`}>{site.email}</a></li>
        <li>Responsable de la publication : Euliorix</li>
      </ul>
      <h2>Hébergement</h2>
      <p>Le site est hébergé par Hostinger International Ltd., 61 Lordou Vironos Street, 6023 Larnaca, Chypre (hostinger.com).</p>
      <h2>Propriété intellectuelle</h2>
      <p>
        Les textes, le logo, la charte graphique et les éléments visuels de ce site appartiennent à Euliorix. L&apos;identité visuelle a été
        créée par Réolys Creative. Les captures d&apos;écran des réalisations sont présentées avec l&apos;accord des clients concernés et restent leur
        propriété. Toute reproduction sans autorisation écrite est interdite.
      </p>
      <h2>Responsabilité</h2>
      <p>
        Nous faisons de notre mieux pour que les informations publiées soient exactes et à jour. Les tarifs affichés sont indicatifs, exprimés en
        FCFA et valables 30 jours ; seul le devis signé engage les deux parties.
      </p>
    </LegalPage>
  );
}
