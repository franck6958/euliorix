import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { CookieSettingsLink } from "@/components/CookieBanner";

export const metadata: Metadata = { title: "Gestion des cookies", alternates: { canonical: "/cookies" } };

export default function Cookies() {
  return (
    <LegalPage tag="Cookies" title="Gestion des cookies" intro="Les cookies sont de petits fichiers qui mémorisent votre visite. La loi veut qu'on vous demande poliment la permission : c'est ce que nous faisons." updated="décembre 2026">
      <h2>Les cookies indispensables</h2>
      <p>Un seul élément est enregistré sans vous demander : votre choix concernant les cookies (accepter ou refuser), pour ne pas vous reposer la question à chaque page. Il est stocké dans votre navigateur et ne nous est pas transmis.</p>
      <h2>La mesure d&apos;audience anonyme (pour tous les visiteurs)</h2>
      <p>Pour savoir combien de personnes visitent le site et ce qui les intéresse, nous comptons chaque visite de façon anonyme : les pages vues, la durée de la visite, le site qui vous a amené (Google, Facebook, WhatsApp…), le type d&apos;appareil, le navigateur, la langue et le pays. Le pays est déduit de votre adresse IP sur notre serveur, sans que l&apos;adresse soit enregistrée ni envoyée à qui que ce soit. Aucun identifiant n&apos;est déposé dans votre navigateur : nous ne pouvons pas vous reconnaître d&apos;une visite à l&apos;autre.</p>
      <h2>Le suivi détaillé (seulement si vous cliquez sur « Accepter »)</h2>
      <p>Si vous acceptez, nous enregistrons en plus votre <strong>adresse IP</strong> et un <strong>identifiant tiré au hasard</strong>, gardé dans votre navigateur, qui nous permet de savoir si vous revenez sur le site et de suivre votre parcours page par page. Si vous cliquez sur « Refuser le suivi détaillé », seule la mesure anonyme ci-dessus a lieu, et l&apos;identifiant éventuellement déposé avant est effacé.</p>
      <h2>Si vous nous avez déjà écrit ou si vous êtes client</h2>
      <p>Lorsque vous êtes connecté à votre espace client, ou après l&apos;envoi d&apos;une demande de devis, la visite en cours est rattachée à votre nom, que vous nous avez donné. Cela nous aide à mieux vous répondre.</p>
      <h2>Qui voit ces informations, et combien de temps ?</h2>
      <p>Seule l&apos;équipe Euliorix les voit, dans son espace d&apos;administration. Nos propres visites et celles des robots ne sont pas comptées. Tout est effacé automatiquement au bout de 13 mois. Les données restent sur notre hébergement : aucun service de statistiques extérieur (comme Google Analytics) n&apos;est utilisé.</p>
      <h2>Pas de publicité</h2>
      <p>Nous n&apos;utilisons aucun cookie publicitaire ni de suivi d&apos;un site à l&apos;autre.</p>
      <h2>Changer d&apos;avis</h2>
      <p>Vous pouvez modifier votre choix à tout moment :</p>
      <p><CookieSettingsLink className="btn-violet !mt-2" /></p>
    </LegalPage>
  );
}
