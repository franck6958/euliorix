import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { ONLINE_METHODS, PayError, startOnline } from "@/lib/payments";
import { publicOrigin } from "@/lib/origin";
import { guard, readJson, tooMany } from "@/lib/security";

export const runtime = "nodejs";

/** Adresse publique du site, pour le retour après paiement. */
function siteUrl(req: Request) {
  return (process.env.SITE_URL || publicOrigin(req)).replace(/\/$/, "");
}

/** Le client démarre un paiement en ligne : on renvoie l'adresse de la page de paiement NotchPay. */
export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "Votre session a expiré. Reconnectez-vous." }, { status: 401 });
  try {
    if (await tooMany(`pay:${me.id}`, 10, 600)) throw new PayError("Trop de tentatives de paiement. Réessayez dans quelques minutes.");
    const b = await readJson<{ invoice?: string; amount?: number; method?: string }>(req);
    const inv = await one<{ client_id: string }>("select client_id from invoices where id = ?", [String(b.invoice)]);
    if (!inv || inv.client_id !== me.id) throw new PayError("Facture introuvable");
    const method = ONLINE_METHODS.find((m) => m === b.method);
    if (!method) throw new PayError("Choisissez un moyen de paiement.");
    const url = await startOnline({ invoiceId: String(b.invoice), client: me, amount: Math.round(Number(b.amount)), method, siteUrl: siteUrl(req) });
    return NextResponse.json({ url });
  } catch (e) {
    if (e instanceof PayError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[paiement]", e);
    return NextResponse.json({ error: "Une erreur est survenue. Réessayez dans un instant." }, { status: 500 });
  }
}
