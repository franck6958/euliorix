import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";
import { CookieSettingsLink } from "@/components/CookieBanner";

export const metadata: Metadata = { title: "Gestion des cookies", alternates: { canonical: "/cookies" } };

export default function Cookies() {
  return (
    <LegalPage tag="<cookies />" title="Gestion des cookies" intro="Les cookies sont de petits fichiers qui mémorisent votre visite. La loi veut qu'on vous demande poliment la permission : c'est ce que nous faisons." updated="décembre 2026">
      <h2>Les cookies indispensables</h2>
      <p>Un seul élément est enregistré sans vous demander : votre choix concernant les cookies (accepter ou refuser), pour ne pas vous reposer la question à chaque page. Il est stocké dans votre navigateur et ne nous est pas transmis.</p>
      <h2>Les cookies de mesure d&apos;audience</h2>
      <p>Si vous cliquez sur « Accepter », nous mesurons de façon anonyme le nombre de visites, les pages consultées et la provenance des visiteurs, pour améliorer le site. Si vous cliquez sur « Tout refuser », rien n&apos;est mesuré.</p>
      <h2>Pas de publicité</h2>
      <p>Nous n&apos;utilisons aucun cookie publicitaire ni de suivi d&apos;un site à l&apos;autre.</p>
      <h2>Changer d&apos;avis</h2>
      <p>Vous pouvez modifier votre choix à tout moment :</p>
      <p><CookieSettingsLink className="btn-violet !mt-2" /></p>
    </LegalPage>
  );
}
