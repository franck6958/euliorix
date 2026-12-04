import { ogImage, ogSize } from "@/lib/og";

export const alt = "À propos d’Euliorix";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ tag: "Qui sommes-nous", title: "À propos d’Euliorix", text: "Transformer une idée en application web ou mobile fiable, claire et utile." });
}
