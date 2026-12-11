import {
  ClipboardCheck, AppWindow, Smartphone, PenTool, ShieldCheck, Megaphone, Cctv,
  Eye, MessageSquareText, Pencil, ShieldCheck as Shield, type LucideIcon,
} from "lucide-react";
import type { IconName } from "@/lib/data";

const map: Record<IconName, LucideIcon> = {
  analyse: ClipboardCheck,
  web: AppWindow,
  mobile: Smartphone,
  design: PenTool,
  securite: ShieldCheck,
  communication: Megaphone,
  camera: Cctv,
  precision: Eye,
  transparence: MessageSquareText,
  creativite: Pencil,
  fiabilite: Shield,
};

/** Icône au trait de 2 px dans une pastille violette, point orange optionnel. */
export function IconBadge({ name, active = false, size = "md" }: { name: IconName; active?: boolean; size?: "md" | "lg" }) {
  const I = map[name];
  const box = size === "lg" ? "h-14 w-14 rounded-2xl" : "h-11 w-11 rounded-xl";
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center bg-violet text-white ${box}`}>
      <I aria-hidden strokeWidth={2} className={size === "lg" ? "h-7 w-7" : "h-5 w-5"} />
      {active && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-spark" />}
    </span>
  );
}
