import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { listFor, markRead } from "@/lib/notify";
import { guard, readJson } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Notifications de la personne connectée : les 40 dernières et le nombre de non lues par rubrique. */
export async function GET() {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  return NextResponse.json(await listFor(me.id));
}

/** Marque comme lues : { section } pour une rubrique, { ids } pour une liste, rien pour tout. */
export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "Non connecté" }, { status: 401 });
  const b = (await readJson(req).catch(() => ({}))) as { section?: string; ids?: unknown };
  await markRead(me.id, { section: typeof b.section === "string" ? b.section : undefined, ids: Array.isArray(b.ids) ? b.ids.map(String) : undefined });
  return NextResponse.json({ ok: true, ...(await listFor(me.id)) });
}
