import { ogImage, ogSize } from "@/lib/og";

export const alt = "Espace client Euliorix";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ tag: "Espace client", title: "Suivez votre projet en ligne", text: "Avancement, devis signés, factures payées par Orange Money, MTN MoMo ou carte." });
}
