import type { ReactNode } from "react";
import { Sparkle } from "./Sparkle";

export function PageHero({ tag, title, intro, children }: { tag: string; title: string; intro: ReactNode; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-violet text-white">
      <div className="pattern absolute inset-0 opacity-100" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-36 sm:px-8">
        <p className="tag mb-4 !text-spark">{tag}</p>
        <h1 className="max-w-3xl text-4xl font-extrabold !text-white sm:text-5xl lg:text-6xl">
          {title}
          <Sparkle className="ml-3 h-8 w-8 align-middle" />
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/80 sm:text-xl">{intro}</p>
        {children}
      </div>
    </section>
  );
}
