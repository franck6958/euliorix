import { ogImage, ogSize } from "@/lib/og";

export const alt = "Réalisations d’Euliorix";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ tag: "Études de cas", title: "Nos réalisations" });
}
