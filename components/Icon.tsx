// Icônes des services et des valeurs : Phosphor, style plein, dans une pastille violette à angle coupé (comme le logo).
// L'entrée « /ssr » fonctionne aussi bien dans les composants serveur que dans les composants client.
import {
  ClipboardTextIcon, BrowsersIcon, DeviceMobileIcon, PenNibIcon, ShieldCheckIcon, MegaphoneSimpleIcon, SecurityCameraIcon, CubeFocusIcon,
  CrosshairIcon, HandshakeIcon, LightbulbFilamentIcon, SealCheckIcon,
} from "@phosphor-icons/react/ssr";
import type { Icon as PhosphorIcon } from "@phosphor-icons/react";
import type { IconName } from "@/lib/data";

const map: Record<IconName, PhosphorIcon> = {
  analyse: ClipboardTextIcon,
  web: BrowsersIcon,
  immersif: CubeFocusIcon,
  mobile: DeviceMobileIcon,
  design: PenNibIcon,
  securite: ShieldCheckIcon,
  communication: MegaphoneSimpleIcon,
  camera: SecurityCameraIcon,
  precision: CrosshairIcon,
  transparence: HandshakeIcon,
  creativite: LightbulbFilamentIcon,
  fiabilite: SealCheckIcon,
};

/** Icône pleine dans une pastille violette à angle coupé, point orange optionnel. */
export function IconBadge({ name, active = false, size = "md" }: { name: IconName; active?: boolean; size?: "md" | "lg" }) {
  const I = map[name];
  const lg = size === "lg";
  return (
    // Le découpage de l'angle est sur la pastille seule, pour ne pas rogner le point orange.
    <span className={`relative inline-flex shrink-0 ${lg ? "h-14 w-14" : "h-12 w-12"}`}>
      <span
        className="inline-flex h-full w-full items-center justify-center bg-violet text-white"
        style={{ clipPath: `polygon(0 0, calc(100% - ${lg ? 14 : 12}px) 0, 100% ${lg ? 14 : 12}px, 100% 100%, 0 100%)` }}
      >
        <I aria-hidden weight="fill" size={lg ? 28 : 24} />
      </span>
      {active && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-spark" />}
    </span>
  );
}
