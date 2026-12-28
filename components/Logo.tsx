import Image from "next/image";
import Link from "@/components/Lien";
import { SantaHat } from "./SantaHat";

/** Logo horizontal d'origine (logo-euliorix-site.png, 1729 × 418). Hauteur 36–44 px ordinateur, 28–32 px mobile. */
export function Logo({ className = "h-8 w-auto lg:h-10" }: { className?: string }) {
  return (
    <Link href="/" aria-label="Euliorix, retour à l'accueil" className="group relative inline-flex shrink-0 rounded-xl bg-[#fff] px-2.5 py-1.5">
      <Image src="/logo-euliorix-site.png" alt="Euliorix" width={1729} height={418} priority className={className} style={{ minWidth: 120 }} />
      <SantaHat />
    </Link>
  );
}
