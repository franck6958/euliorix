import { NextResponse } from "next/server";
import { confirmOnline } from "@/lib/payments";
import { publicOrigin } from "@/lib/origin";

export const runtime = "nodejs";

/**
 * Retour du client après une page de paiement SasPay (anciens paiements, ou opérateur qui impose sa page).
 * On redemande l'état du paiement à SasPay (on ne se fie pas à l'adresse elle-même),
 * puis on renvoie le client vers son espace avec le résultat.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const site = (process.env.SITE_URL || publicOrigin(req)).replace(/\/$/, "");
  const p = u.searchParams.get("p") || "";
  let result: { state: string; id?: string } = { state: "inconnu" };
  if (/^[\w-]{6,64}$/.test(p)) result = await confirmOnline(p).catch(() => ({ state: "attente" }));
  const q = new URLSearchParams({ paiement: result.state });
  if (result.state === "ok" && result.id) q.set("recu", result.id);
  return NextResponse.redirect(`${site}/espace-client?${q}#mon-espace`, 303);
}
