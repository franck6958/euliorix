import { NextResponse } from "next/server";
import { confirmOnline } from "@/lib/payments";

export const runtime = "nodejs";

/**
 * Retour du client après la page de paiement NotchPay.
 * On redemande l'état du paiement à NotchPay (on ne se fie pas aux paramètres de l'adresse),
 * puis on renvoie le client vers son espace avec le résultat.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const site = (process.env.SITE_URL || u.origin).replace(/\/$/, "");
  // NotchPay renvoie notre référence dans « trxref » ou « reference » selon les cas : on essaie les deux.
  const refs = [u.searchParams.get("trxref"), u.searchParams.get("reference")].filter((x): x is string => !!x && x.length < 120);
  let result: { state: string; id?: string } = { state: "inconnu" };
  for (const r of refs) {
    result = await confirmOnline(r).catch(() => ({ state: "attente" }));
    if (result.state !== "inconnu") break;
  }
  const q = new URLSearchParams({ paiement: result.state });
  if (result.state === "ok" && result.id) q.set("recu", result.id);
  return NextResponse.redirect(`${site}/espace-client?${q}#mon-espace`, 303);
}
