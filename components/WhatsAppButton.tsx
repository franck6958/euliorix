import { whatsappUrl } from "@/lib/data";
import { WhatsAppIcon } from "./WhatsAppIcon";

export function WhatsAppButton() {
  return (
    <a
      href={whatsappUrl()}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Nous écrire sur WhatsApp"
      className="group fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg shadow-nuit/20 transition-transform hover:scale-105"
    >
      <WhatsAppIcon className="h-7 w-7" />
      <span className="pointer-events-none absolute right-16 whitespace-nowrap rounded-lg bg-nuit px-3 py-1.5 text-sm font-medium opacity-0 transition-opacity group-hover:opacity-100">
        Écrivez-nous sur WhatsApp
      </span>
    </a>
  );
}
