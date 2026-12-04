import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { publicOrigin } from "@/lib/origin";

export const runtime = "nodejs";

/** Redirige vers Google. Le jeton « state » protège le retour contre les falsifications. */
export async function GET(req: Request) {
  const origin = publicOrigin(req);
  const id = process.env.GOOGLE_CLIENT_ID;
  if (!id) return NextResponse.redirect(`${origin}/espace-client?erreur=google#mon-espace`);
  const state = randomBytes(16).toString("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: id,
    redirect_uri: `${origin}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set("g_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 600 });
  return res;
}
