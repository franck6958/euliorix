import type { ReactNode } from "react";
import { PageHero } from "./PageHero";

export function LegalPage({ tag, title, intro, updated, children }: { tag: string; title: string; intro: string; updated: string; children: ReactNode }) {
  return (
    <>
      <PageHero tag={tag} title={title} intro={intro} />
      <div className="px-3 pb-16 sm:px-8"><article className="verre-bloc mx-auto max-w-3xl rounded-3xl px-5 py-8 sm:px-12 sm:py-12 [&_a]:font-semibold [&_a]:text-violet [&_a]:underline [&_a]:underline-offset-2 [&_h2]:mb-3 [&_h2]:mt-12 [&_h2]:text-2xl [&_h2]:font-bold [&_li]:mt-2 [&_p]:mt-3 [&_p]:leading-relaxed [&_p]:text-nuit/80 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:text-nuit/80">
        <p className="font-mono text-xs !text-violet-500">Dernière mise à jour : {updated}</p>
        {children}
      </article></div>
    </>
  );
}
