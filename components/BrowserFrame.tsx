import Image from "next/image";

/** Capture d'écran présentée dans une fenêtre de navigateur. */
export function BrowserFrame({ src, alt, url, priority = false, className = "" }: { src: string; alt: string; url: string; priority?: boolean; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-xl bg-white shadow-2xl shadow-violet/25 ring-1 ring-violet-100 ${className}`}>
      <div className="flex items-center gap-2 border-b border-violet-100 bg-lavande px-3 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-violet-300" />
        <span className="h-2.5 w-2.5 rounded-full bg-violet-100" />
        <span className="h-2.5 w-2.5 rounded-full bg-violet-100" />
        <span className="ml-2 flex-1 truncate rounded-md bg-white px-3 py-1 font-mono text-[11px] text-nuit/50">{url}</span>
      </div>
      <div className="relative aspect-[1440/876]">
        <Image src={src} alt={alt} fill priority={priority} sizes="(min-width: 1024px) 560px, 90vw" className="object-cover object-top" />
      </div>
    </div>
  );
}
