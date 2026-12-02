"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X, ArrowRight } from "lucide-react";
import { nav } from "@/lib/data";
import { Logo } from "./Logo";

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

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
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
        <Logo />
        <nav aria-label="Navigation principale" className="hidden items-center gap-1 lg:flex">
          {nav.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              className={`relative rounded-lg px-4 py-2 font-display text-[15px] font-semibold transition-colors hover:bg-lavande ${isActive(l.href) ? "text-violet" : "text-nuit/75"}`}
            >
              {l.label}
              {isActive(l.href) && <span className="absolute bottom-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-spark" />}
            </Link>
          ))}
          <Link href="/contact" className="btn-spark ml-3 !py-2.5">
            Contact et devis <ArrowRight className="h-4 w-4" />
          </Link>
        </nav>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="menu-mobile"
          aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          className="flex h-11 w-11 items-center justify-center rounded-xl text-violet hover:bg-lavande lg:hidden"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
      {open && (
        <nav id="menu-mobile" aria-label="Navigation mobile" className="h-[calc(100dvh-72px)] overflow-y-auto border-t border-violet-100 bg-white px-5 pb-10 pt-4 lg:hidden">
          <ul className="space-y-1">
            {[{ href: "/", label: "Accueil" }, ...nav, { href: "/contact", label: "Contact et devis" }].map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className={`flex items-center justify-between rounded-xl px-4 py-4 font-display text-lg font-semibold ${pathname === l.href ? "bg-lavande text-violet" : "text-nuit"}`}
                >
                  {l.label}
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
