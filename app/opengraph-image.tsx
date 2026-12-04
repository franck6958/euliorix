import { ogImage, ogSize } from "@/lib/og";

export const alt = "Euliorix, création de sites web et d’applications au Cameroun";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ tag: "Ingénierie logicielle", title: "Sites web et applications qui prennent vie", text: "Sites vitrines, e-commerce, applications web et mobiles. Prix affichés, délais tenus, sans jargon." });
}
