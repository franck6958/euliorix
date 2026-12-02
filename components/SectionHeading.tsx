import type { ReactNode } from "react";
import { Sparkle } from "./Sparkle";

export function SectionHeading({ tag, title, intro, sparkle = false, center = false, light = false }: { tag: string; title: ReactNode; intro?: ReactNode; sparkle?: boolean; center?: boolean; light?: boolean }) {
  return (
    <div className={`mb-12 max-w-2xl ${center ? "mx-auto text-center" : ""}`}>
      <p className={`tag mb-3 ${light ? "!text-violet-300" : ""}`}>{tag}</p>
      <h2 className={`text-3xl font-bold sm:text-4xl ${light ? "!text-white" : ""}`}>
        {title}
        {sparkle && <Sparkle className="ml-3 h-6 w-6 align-middle" />}
      </h2>
      {intro && <p className={`mt-4 text-lg leading-relaxed ${light ? "text-white/80" : "text-nuit/70"}`}>{intro}</p>}
    </div>
  );
}
