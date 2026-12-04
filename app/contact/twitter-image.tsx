import { ogImage, ogSize } from "@/lib/og";

export const alt = "Contact et devis gratuit Euliorix";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ tag: "Devis gratuit", title: "Parlons de votre projet" });
}
