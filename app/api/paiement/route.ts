import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { ONLINE_METHODS, OtpNeeded, PayError, confirmOnline, startPush } from "@/lib/payments";
import { publicOrigin } from "@/lib/origin";
import { guard, readJson, tooMany } from "@/lib/security";

export const runtime = "nodejs";

/** Adresse publique du site, pour le retour quand l'opérateur passe par une page de paiement. */
function siteUrl(req: Request) {
  return (process.env.SITE_URL || publicOrigin(req)).replace(/\/$/, "");
}

/**
 * Le client lance un paiement Mobile Money : SasPay envoie la demande sur son téléphone.
 * Réponse : { id, url, instructions } — `url` n'est renseignée que si l'opérateur impose sa page de paiement.
 */
export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "Votre session a expiré. Reconnectez-vous." }, { status: 401 });
  try {
    if (await tooMany(`pay:${me.id}`, 10, 600)) throw new PayError("Trop de tentatives de paiement. Réessayez dans quelques minutes.");
    const b = await readJson<{ invoice?: string; amount?: number; method?: string; phone?: string; idem?: string; otp?: string }>(req);
    const inv = await one<{ client_id: string }>("select client_id from invoices where id = ?", [String(b.invoice)]);
    if (!inv || inv.client_id !== me.id) throw new PayError("Facture introuvable");
    const method = ONLINE_METHODS.find((m) => m === b.method);
    if (!method) throw new PayError("Choisissez un moyen de paiement.");
    const r = await startPush({
      invoiceId: String(b.invoice),
      client: me,
      amount: Math.round(Number(b.amount)),
      method,
      phone: String(b.phone || ""),
      idem: String(b.idem || ""),
      otp: b.otp ? String(b.otp) : undefined,
      siteUrl: siteUrl(req),
    });
    return NextResponse.json(r);
  } catch (e) {
    if (e instanceof OtpNeeded) return NextResponse.json({ error: e.message, otp: e.instructions }, { status: 400 });
    if (e instanceof PayError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[paiement]", e instanceof Error ? e.message : "erreur");
    return NextResponse.json({ error: "Une erreur est survenue. Réessayez dans un instant." }, { status: 500 });
  }
}

/** État d'un paiement en ligne du client (interrogé toutes les quelques secondes pendant l'attente). */
export async function GET(req: Request) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "Votre session a expiré. Reconnectez-vous." }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^[\w-]{6,64}$/.test(id)) return NextResponse.json({ error: "Paiement introuvable" }, { status: 400 });
  const pay = await one<{ client_id: string }>("select client_id from payments where id = ? and channel = 'saspay'", [id]);
  if (!pay || pay.client_id !== me.id) return NextResponse.json({ error: "Paiement introuvable" }, { status: 404 });
  if (await tooMany(`paystate:${me.id}`, 40, 60)) return NextResponse.json({ state: "attente" });
  const r = await confirmOnline(id).catch(() => ({ state: "attente" as const }));
  return NextResponse.json({ state: r.state }, { headers: { "Cache-Control": "no-store" } });
}
