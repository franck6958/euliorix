import { ogImage, ogSize } from "@/lib/og";

export const alt = "Offres et tarifs Euliorix";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ tag: "Offres et tarifs", title: "Des prix clairs, affichés" });
}
