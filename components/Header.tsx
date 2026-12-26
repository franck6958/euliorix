"use client";
import NextLink, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X, ArrowRight, LoaderCircle, MessageSquareText, UserLock } from "lucide-react";
import { clientSpace, nav } from "@/lib/data";
import Link, { LoadingBar } from "./Lien";
import { Logo } from "./Logo";
import { Garland } from "./Garland";
import { useSignedIn } from "./signedIn";

/** Icône du bouton : elle tourne pendant le chargement de la page, pour montrer que le clic est pris en compte. */
function LoginIcon({ className = "" }: { className?: string }) {
  const { pending } = useLinkStatus();
  return pending
    ? <LoaderCircle className="h-4 w-4 animate-spin" strokeWidth={2.2} aria-label="Chargement" />
    : <UserLock className={`h-4 w-4 ${className}`} strokeWidth={2.2} aria-hidden="true" />;
}

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  // Déjà connecté sur ce navigateur : le bouton mène au tableau de bord, pas au formulaire.
  const loginLabel = useSignedIn() ? "Mon espace" : "Se connecter";

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all ${scrolled || open ? "bg-white/95 shadow-sm shadow-violet/5 backdrop-blur" : "bg-white"}`}>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-spark focus:px-4 focus:py-2 focus:text-nuit">
        Aller au contenu
      </a>
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-3 px-5 sm:gap-6 sm:px-8">
        <Logo />
        <nav aria-label="Navigation principale" className="hidden items-center gap-1 lg:flex">
          {nav.map((l) => (
            <Link
              later
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              className={`relative whitespace-nowrap rounded-lg px-2 py-2 font-display text-[14px] xl:px-4 xl:text-[15px] font-semibold transition-colors hover:bg-lavande ${isActive(l.href) ? "text-violet" : "text-nuit/75"}`}
            >
              {l.label}
              {isActive(l.href) && <span className="absolute bottom-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-spark" />}
            </Link>
          ))}
          <NextLink
            href={`${clientSpace.href}#mon-espace`}
            aria-current={isActive(clientSpace.href) ? "page" : undefined}
            className={`ml-2 flex h-11 items-center px-3 text-[14px] xl:ml-3 xl:px-4 xl:text-[15px] gap-2 whitespace-nowrap rounded-full border-2 font-display font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-spark focus-visible:ring-offset-2 ${isActive(clientSpace.href) ? "border-violet bg-violet text-white" : "border-violet/25 bg-white text-violet hover:border-violet hover:bg-violet hover:text-white"}`}
          >
            <LoginIcon /> {loginLabel}
            <LoadingBar />
          </NextLink>
          <Link
            later
            href="/contact"
            aria-current={isActive("/contact") ? "page" : undefined}
            className="ml-2 flex h-11 items-center px-3 text-[14px] xl:px-4 xl:text-[15px] gap-2 whitespace-nowrap rounded-full border-2 font-display font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet focus-visible:ring-offset-2 border-spark bg-spark text-nuit hover:border-spark-600 hover:bg-spark-600"
          >
            <MessageSquareText className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" /> Contact et devis
          </Link>
        </nav>
        <div className="flex items-center gap-2 lg:hidden">
          <NextLink
            href={`${clientSpace.href}#mon-espace`}
            aria-current={isActive(clientSpace.href) ? "page" : undefined}
            className={`flex h-11 items-center px-3 text-[13px] sm:px-4 sm:text-[15px] gap-2 whitespace-nowrap rounded-full border-2 font-display font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-spark focus-visible:ring-offset-2 ${isActive(clientSpace.href) ? "border-violet bg-violet text-white" : "border-violet/25 bg-white text-violet hover:border-violet hover:bg-violet hover:text-white"}`}
          >
            <LoginIcon className="min-[360px]:max-[419px]:hidden" /> <span className="max-[359px]:sr-only">{loginLabel}</span>
            <LoadingBar />
          </NextLink>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="menu-mobile"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-violet hover:bg-lavande"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>
      {!open && <Garland />}
      {open && (
        <nav id="menu-mobile" aria-label="Navigation mobile" className="h-[calc(100dvh-72px)] overflow-y-auto border-t border-violet-100 bg-white px-5 pb-10 pt-4 lg:hidden">
          <ul className="space-y-1">
            {[{ href: "/", label: "Accueil" }, ...nav, { href: "/contact", label: "Contact et devis" }, clientSpace].map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className={`flex items-center justify-between rounded-xl px-4 py-4 font-display text-lg font-semibold ${pathname === l.href ? "bg-lavande text-violet" : "text-nuit"}`}
                >
                  <span className="flex items-center gap-3">
                    {l.href === clientSpace.href && (
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-violet text-white">
                        <UserLock className="h-[18px] w-[18px]" strokeWidth={2.2} />
                      </span>
                    )}
                    {l.label}
                  </span>
                  {pathname === l.href && <span className="h-2 w-2 rounded-full bg-spark" />}
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/contact" className="btn-spark mt-6 w-full">
            Démarrer un projet <ArrowRight className="h-4 w-4" />
          </Link>
        </nav>
      )}
    </header>
  );
}
