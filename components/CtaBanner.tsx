import Link from "@/components/Lien";
import { ArrowRight } from "lucide-react";
import { whatsappUrl } from "@/lib/data";
import { WhatsAppIcon } from "./WhatsAppIcon";
import { Reveal } from "./Reveal";
import { TypeWriter } from "./TypeWriter";

export function CtaBanner({ title = "Une idée ? Racontez-la-nous.", text = "Un message suffit pour démarrer. Nous vous répondons rapidement, avec des conseils concrets et un devis gratuit." }: { title?: string; text?: string }) {
  return (
    <section className="px-5 py-14 sm:py-20 sm:px-8">
      <Reveal className="cut cut-lg relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-nuit px-6 py-10 text-center sm:px-16 sm:py-14">
        <div className="pattern absolute inset-0" aria-hidden />
        <div className="relative">
          <p className="tag mb-4 !text-spark">Nouveau projet</p>
          <h2 className="mx-auto max-w-2xl text-3xl font-bold !text-white sm:text-4xl">
            <TypeWriter text={title} />
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-white/75 sm:text-lg">{text}</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link href="/contact" className="btn-spark">
              Démarrer un projet <ArrowRight className="h-4 w-4" />
            </Link>
            <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="btn-ghost-dark">
              <WhatsAppIcon className="h-5 w-5" /> Discuter sur WhatsApp
            </a>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
