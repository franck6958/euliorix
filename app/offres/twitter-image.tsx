import { ogImage, ogSize } from "@/lib/og";

export const alt = "Offres et tarifs Euliorix";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ tag: "Offres et tarifs", title: "Des prix clairs, affichés", text: "Site One Page dès 80 000 FCFA, e-commerce, sites métier et logiciels de gestion." });
}
