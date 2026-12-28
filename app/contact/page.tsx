import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumb, webPage } from "@/lib/seo";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { site, whatsappUrl } from "@/lib/data";
import { PageHero } from "@/components/PageHero";
import { WhatsAppIcon } from "@/components/WhatsAppIcon";
import { QuoteForm } from "./QuoteForm";

export const metadata: Metadata = {
  title: "Contact et devis gratuit",
  description: "Parlez-nous de votre projet de site web ou d'application : formulaire de devis gratuit, WhatsApp ou e-mail. Réponse rapide.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ offre?: string; service?: string; projet?: string }> }) {
  const { offre, service, projet } = await searchParams;
  const initialMessage = projet ? projet.slice(0, 2500) : offre ? `Bonjour, je suis intéressé(e) par la formule « ${offre} ». ` : service ? `Bonjour, j'aimerais en savoir plus sur : ${service}. ` : "";

  return (
    <>
      <JsonLd data={[webPage("ContactPage", "Contact et devis", "/contact", metadata.description as string), breadcrumb("Contact et devis", "/contact")]} />
      <PageHero tag="Contact et devis" title="Parlons de votre projet" intro="Racontez-nous votre idée en quelques lignes. Le devis est gratuit et sans engagement." />
      <section className="es-scene px-3 py-12 sm:px-8 sm:py-20">
        <div aria-hidden className="es-decor"><i /><i /><i /></div>
        <div className="verre relative mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-4 sm:gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="verre-panneau verre-connexion min-w-0 px-4 py-6 sm:p-10">
            {/* Raccourci WhatsApp en tête de formulaire sur mobile */}
            <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="mb-6 flex items-center gap-3 rounded-xl bg-[#25D366] px-4 py-3 text-white lg:hidden">
              <WhatsAppIcon className="h-7 w-7 shrink-0" />
              <span className="text-[15px] leading-tight"><span className="block font-display font-bold">Plus rapide : WhatsApp</span><span className="text-[13px] text-white/90">Écrivez-nous directement</span></span>
            </a>
            <h2 className="text-2xl font-bold">Demande de devis</h2>
            <p className="mt-2 text-[15px] text-nuit/70">Les champs marqués d&apos;un * sont obligatoires. Comptez 2 minutes.</p>
            <QuoteForm initialMessage={initialMessage} initialOffer={offre ?? service} />
          </div>

          <aside className="verre-cote-plat space-y-4">
            <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="hidden items-center gap-4 rounded-[1.75rem] bg-[#25D366] p-6 text-white lg:flex transition-transform hover:-translate-y-0.5">
              <WhatsAppIcon className="h-10 w-10 shrink-0" />
              <span>
                <span className="block font-display text-lg font-bold">Écrivez-nous sur WhatsApp</span>
                <span className="text-sm text-white/90">Le plus rapide pour démarrer</span>
              </span>
            </a>
            <div className="verre-panneau sans-neige space-y-5 p-6">
              <ContactLine icon={<Phone className="h-5 w-5" />} label="Téléphone (appels)">
                <a href={`tel:+${site.phoneRaw}`} className="hover:text-violet">{site.phone}</a>
              </ContactLine>
              <ContactLine icon={<WhatsAppIcon className="h-5 w-5" />} label="WhatsApp (messages)">
                <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="hover:text-violet">{site.whatsapp}</a>
              </ContactLine>
              <ContactLine icon={<Mail className="h-5 w-5" />} label="E-mail">
                <a href={`mailto:${site.email}`} className="hover:text-violet">{site.email}</a>
              </ContactLine>
              <ContactLine icon={<MapPin className="h-5 w-5" />} label="Ville">{site.city}</ContactLine>
              <ContactLine icon={<Clock className="h-5 w-5" />} label="Horaires de réponse">{site.hours}</ContactLine>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}

function ContactLine({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lavande text-violet">{icon}</span>
      <div>
        <p className="font-mono text-xs text-violet-500">{label}</p>
        <p className="font-medium text-nuit">{children}</p>
      </div>
    </div>
  );
}
