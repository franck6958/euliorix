import { ogImage, ogSize } from "@/lib/og";

export const alt = "Les services d’Euliorix";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ tag: "Nos services", title: "Du site web à l’application mobile" });
}
