import type { ReactNode } from "react";
import { Sparkle } from "./Sparkle";

export function PageHero({ tag, title, intro, children }: { tag: string; title: string; intro: ReactNode; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-violet text-white">
      <div className="pattern absolute inset-0 opacity-100" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-5 pb-14 pt-28 sm:px-8 sm:pb-20 sm:pt-36">
        <p className="tag mb-4 !text-spark">{tag}</p>
        <h1 className="max-w-3xl text-[clamp(1.875rem,9vw,2.25rem)] font-extrabold !text-white sm:text-5xl lg:text-6xl">
          {/* le dernier mot reste collé à l'étincelle, pour qu'elle ne parte pas seule à la ligne */}
          {title.split(" ").slice(0, -1).join(" ")}{" "}
          <span className="whitespace-nowrap">
            {title.split(" ").slice(-1)}
            <Sparkle className="ml-2 h-7 w-7 align-middle sm:ml-3 sm:h-8 sm:w-8" />
          </span>
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/80 sm:mt-6 sm:text-xl">{intro}</p>
        {children}
      </div>
    </section>
  );
}
