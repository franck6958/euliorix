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

export async function ogImage({ tag, title, text }: { tag: string; title: string; text: string }) {
  const [src, bold, semi] = await Promise.all([loadLogo(), sora(800), sora(600)]);
  const font = bold && semi ? "Sora" : "sans-serif";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#5F1D6D", color: "white", padding: 64, position: "relative", fontFamily: font }}>
        {/* halos décoratifs */}
        <div style={{ position: "absolute", right: -160, top: -160, width: 520, height: 520, borderRadius: 9999, background: "#ff9d00", opacity: 0.22, display: "flex" }} />
        <div style={{ position: "absolute", right: 120, bottom: -220, width: 420, height: 420, borderRadius: 9999, background: "#9b4fb0", opacity: 0.35, display: "flex" }} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", background: "white", borderRadius: 20, padding: "16px 26px" }}>
            <img src={src} width={290} height={70} alt="" />
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "rgba(255,255,255,.75)" }}>euliorix.com</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginTop: "auto" }}>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 700, letterSpacing: 4, textTransform: "uppercase", color: "#ff9d00" }}>{tag}</div>
          <div style={{ display: "flex", fontSize: title.length > 40 ? 62 : 76, fontWeight: 800, lineHeight: 1.05, marginTop: 14, maxWidth: 1000 }}>{title}</div>
          <div style={{ display: "flex", fontSize: 30, lineHeight: 1.35, marginTop: 22, color: "rgba(255,255,255,.82)", maxWidth: 940 }}>{text}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 40, fontSize: 24, color: "rgba(255,255,255,.8)" }}>
          <div style={{ display: "flex", width: 56, height: 6, borderRadius: 9999, background: "#ff9d00" }} />
          Du code qui prend vie. · Cameroun
        </div>
      </div>
    ),
    {
      ...ogSize,
      fonts: bold && semi ? [{ name: "Sora", data: bold, weight: 800, style: "normal" }, { name: "Sora", data: semi, weight: 600, style: "normal" }] : undefined,
    },
  );
}
