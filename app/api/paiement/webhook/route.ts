import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { confirmOnline, paymentBySaspayId, recheckPending } from "@/lib/payments";
import { readText } from "@/lib/security";

export const runtime = "nodejs";

/**
 * Notification envoyée par SasPay quand une transaction change d'état.
 * Signature : en-tête X-Webhook-Signature = HMAC-SHA256 (hexadécimal) de « horodatage.corps brut »,
 * avec le secret de signature du webhook ; l'horodatage (X-Webhook-Timestamp) doit dater de moins de 5 minutes.
 * Une fois la signature vérifiée, on redemande l'état du paiement à SasPay avant de valider quoi que ce soit
 * (montant et devise contrôlés). Un même événement reçu plusieurs fois est sans effet : un paiement n'est validé qu'une fois.
 */
export async function POST(req: Request) {
  const secret = process.env.SASPAY_WEBHOOK_SECRET;
  let raw: string;
  try {
    raw = await readText(req, 64_000);
  } catch {
    return NextResponse.json({ error: "Requête trop volumineuse" }, { status: 413 });
  }
  const ts = req.headers.get("x-webhook-timestamp") || "";
  const sig = (req.headers.get("x-webhook-signature") || "").toLowerCase();
  // Vérification de l'adresse par SasPay à la création du webhook (requête non signée), ou secret pas encore
  // enregistré : on répond que l'adresse est joignable, sans rien traiter.
  if (!sig || !secret) {
    if (!secret && sig) console.error("[paiement/webhook] SASPAY_WEBHOOK_SECRET manquant : événement ignoré");
    return NextResponse.json({ ok: true, ignored: true });
  }
  const age = Math.abs(Date.now() / 1000 - Number(ts));
  if (!/^\d+$/.test(ts) || !(age <= 300)) return NextResponse.json({ error: "Horodatage invalide" }, { status: 401 });
  const expected = createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: "Signature invalide" }, { status: 401 });

  try {
    const evt = JSON.parse(raw) as { event?: string; data?: { id?: string } };
    if (evt.event?.startsWith("transaction.")) {
      const id = await paymentBySaspayId(String(evt.data?.id || ""));
      if (id) await confirmOnline(id);
      else await recheckPending(undefined, 10);
    }
  } catch (e) {
    console.error("[paiement/webhook]", e);
  }
  return NextResponse.json({ ok: true });
}

/** Vérification de disponibilité (GET/HEAD) : aucune donnée renvoyée. */
export function GET() {
  return NextResponse.json({ ok: true });
}
export function HEAD() {
  return new Response(null, { status: 200 });
}
