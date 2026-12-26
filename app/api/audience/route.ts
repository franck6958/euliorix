import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { audience, type Period } from "@/lib/analytics";

export const runtime = "nodejs";

/** Statistiques d'audience pour l'espace équipe (rubrique « Audience »). */
export async function GET(req: Request) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "Votre session a expiré. Reconnectez-vous." }, { status: 401 });
  if (me.role !== "equipe") return NextResponse.json({ error: "Accès réservé à l'équipe." }, { status: 403 });
  const p = new URL(req.url).searchParams.get("period");
  const period: Period = p === "7d" || p === "30d" ? p : "today";
  try {
    return NextResponse.json(await audience(period), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[audience]", e instanceof Error ? e.message : "erreur");
    return NextResponse.json({ error: "Les statistiques n'ont pas pu être chargées." }, { status: 500 });
  }
}
