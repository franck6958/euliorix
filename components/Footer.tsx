import Link from "@/components/Lien";
import { Mail, MapPin, Phone } from "lucide-react";
import { FacebookLogo, InstagramLogo, LinkedinLogo, TiktokLogo, YoutubeLogo } from "@phosphor-icons/react/ssr";
import type { Icon as PhosphorIcon } from "@phosphor-icons/react";
import { clientSpace, nav, services, site, whatsappUrl } from "@/lib/data";
import { WhatsAppIcon } from "./WhatsAppIcon";
import { CookieSettingsLink } from "./CookieBanner";

/** Logo de chaque réseau social, d'après son nom. */
const SOCIAL_ICON: Record<string, PhosphorIcon> = { Facebook: FacebookLogo, Instagram: InstagramLogo, TikTok: TiktokLogo, YouTube: YoutubeLogo, LinkedIn: LinkedinLogo };

export function Footer() {
  return (
    <footer className="bg-nuit text-white/75">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-10 px-5 py-12 sm:px-8 sm:py-16 md:gap-12 lg:grid-cols-4">
        <div className="col-span-2 lg:col-span-1">
          <p className="font-display text-2xl font-bold text-white">Euliorix</p>
          <p className="mt-2 font-display text-lg font-semibold text-spark">{site.tagline}</p>
          <p className="mt-4 text-sm leading-relaxed">Ingénierie logicielle · Web · Mobile. Nous transformons vos idées en applications fiables, claires et utiles.</p>
        </div>
        <div>
          <p className="tag mb-4 !text-violet-300">Navigation</p>
          <ul className="space-y-2.5 text-sm">
            <li><Link href="/" className="hover:text-white">Accueil</Link></li>
            {nav.map((l) => (
              // « À propos » pointe vers /about (même page) : adresse reconnue par les assistants IA.
              <li key={l.href}><Link href={l.href === "/a-propos" ? "/apropos" : l.href} className="hover:text-white">{l.label}</Link></li>
            ))}
            <li><Link href="/contact" className="hover:text-white">Contact et devis</Link></li>
            <li><Link href={clientSpace.href} className="hover:text-white">{clientSpace.label}</Link></li>
          </ul>
        </div>
        <div>
          <p className="tag mb-4 !text-violet-300">Services</p>
          <ul className="space-y-2.5 text-sm">
            {services.map((s) => (
              <li key={s.slug}><Link href={`/services#${s.slug}`} className="hover:text-white">{s.title}</Link></li>
            ))}
          </ul>
        </div>
        <div className="col-span-2 lg:col-span-1">
          <p className="tag mb-4 !text-violet-300">Contact</p>
          <ul className="space-y-3 text-sm">
            <li><a href={`tel:+${site.phoneRaw}`} className="flex items-center gap-3 hover:text-white"><Phone className="h-4 w-4 shrink-0 text-spark" />{site.phone}</a></li>
            <li><a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 hover:text-white"><WhatsAppIcon className="h-4 w-4 shrink-0 text-spark" />{site.whatsapp}</a></li>
            <li><a href={`mailto:${site.email}`} className="flex items-center gap-3 hover:text-white"><Mail className="h-4 w-4 shrink-0 text-spark" />{site.email}</a></li>
            <li className="flex items-center gap-3"><MapPin className="h-4 w-4 shrink-0 text-spark" />{site.city}</li>
          </ul>
          {site.socials.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Euliorix sur les réseaux sociaux">
              {site.socials.map((s) => {
                const Ico = SOCIAL_ICON[s.label];
                return (
                  <li key={s.href}>
                    <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={`Euliorix sur ${s.label}`} title={s.label}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors hover:bg-spark hover:text-nuit focus-visible:bg-spark focus-visible:text-nuit">
                      {Ico ? <Ico className="h-[18px] w-[18px]" weight="fill" aria-hidden /> : <span className="text-xs font-semibold">{s.label.slice(0, 2)}</span>}
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="font-display">© {new Date().getFullYear()} Euliorix · Tous droits réservés</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            <li><Link href="/mentions-legales" className="hover:text-white">Mentions légales</Link></li>
            <li><Link href="/confidentialite" className="hover:text-white">Politique de confidentialité</Link></li>
            <li><Link href="/cookies" className="hover:text-white">Gestion des cookies</Link></li>
            <li><CookieSettingsLink className="hover:text-white" /></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
