import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { confirmOnline } from "@/lib/payments";

export const runtime = "nodejs";

/**
 * Notification envoyée par NotchPay quand un paiement change d'état.
 * La signature (en-tête X-Notch-Signature, HMAC-SHA256 du corps brut avec la clé de hachage) est vérifiée,
 * puis l'état est redemandé à NotchPay avant de valider quoi que ce soit.
 */
export async function POST(req: Request) {
  const secret = process.env.NOTCHPAY_HASH_KEY;
  if (!secret) return NextResponse.json({ error: "Webhook non configuré" }, { status: 503 });
  const raw = await req.text();
  const sig = req.headers.get("x-notch-signature") || "";
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: "Signature invalide" }, { status: 401 });

  try {
    const evt = JSON.parse(raw) as { type?: string; data?: { reference?: string; merchant_reference?: string; trxref?: string } };
    if (evt.type?.startsWith("payment.")) {
      const refs = [evt.data?.reference, evt.data?.merchant_reference, evt.data?.trxref].filter((x): x is string => !!x);
      for (const r of refs) {
        const res = await confirmOnline(r);
        if (res.state !== "inconnu") break;
      }
    }
  } catch (e) {
    console.error("[paiement/webhook]", e);
  }
  return NextResponse.json({ ok: true });
}
