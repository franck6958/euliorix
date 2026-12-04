// Images de partage (WhatsApp, Facebook, LinkedIn, X…) générées aux couleurs d'Euliorix.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const ogSize = { width: 1200, height: 630 };

let logo: Promise<string> | null = null;
const loadLogo = () =>
  (logo ??= readFile(join(process.cwd(), "public", "logo-euliorix-site.png")).then((b) => `data:image/png;base64,${b.toString("base64")}`));

// Police Sora (titres du site), récupérée une fois chez Google Fonts. En cas d'échec, police par défaut.
const fonts = new Map<number, Promise<ArrayBuffer | null>>();
const sora = (weight: number) => {
  if (!fonts.has(weight))
    fonts.set(weight, (async () => {
      try {
        const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Sora:wght@${weight}&display=swap`)).text();
        const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
        return url ? await (await fetch(url)).arrayBuffer() : null;
      } catch {
        return null;
      }
    })());
  return fonts.get(weight)!;
};

// WhatsApp affiche souvent une petite vignette carrée découpée au centre de l'image (≈ 630 × 630 px) :
// tout ce qui compte (logo, rubrique, titre) tient dans ce carré central ; les côtés ne portent que du décor.
export async function ogImage({ tag, title }: { tag: string; title: string }) {
  const [src, bold, semi] = await Promise.all([loadLogo(), sora(800), sora(600)]);
  const font = bold && semi ? "Sora" : "sans-serif";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#5F1D6D", color: "white", position: "relative", fontFamily: font }}>
        {/* halos décoratifs, sur les côtés */}
        <div style={{ position: "absolute", right: -180, top: -180, width: 520, height: 520, borderRadius: 9999, background: "#ff9d00", opacity: 0.22, display: "flex" }} />
        <div style={{ position: "absolute", left: -200, bottom: -220, width: 480, height: 480, borderRadius: 9999, background: "#9b4fb0", opacity: 0.4, display: "flex" }} />
        <div style={{ display: "flex", background: "white", borderRadius: 24, padding: "20px 30px" }}>
          <img src={src} width={330} height={80} alt="" />
        </div>
        <div style={{ display: "flex", marginTop: 40, fontSize: 24, fontWeight: 600, letterSpacing: 4, textTransform: "uppercase", color: "#ff9d00" }}>{tag}</div>
        <div style={{ display: "flex", justifyContent: "center", textAlign: "center", marginTop: 14, maxWidth: 600, fontSize: title.length > 30 ? 48 : 58, fontWeight: 800, lineHeight: 1.1 }}>{title}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 40, fontSize: 24, fontWeight: 600, color: "rgba(255,255,255,.8)" }}>
          <div style={{ display: "flex", width: 40, height: 5, borderRadius: 9999, background: "#ff9d00" }} />
          euliorix.com
          <div style={{ display: "flex", width: 40, height: 5, borderRadius: 9999, background: "#ff9d00" }} />
        </div>
      </div>
    ),
    {
      ...ogSize,
      fonts: bold && semi ? [{ name: "Sora", data: bold, weight: 800, style: "normal" }, { name: "Sora", data: semi, weight: 600, style: "normal" }] : undefined,
    },
  );
}
