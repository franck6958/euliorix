import { NextResponse } from "next/server";
import { destroySession } from "@/lib/auth";
import { guard } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  await destroySession();
  return NextResponse.json({ ok: true });
}
