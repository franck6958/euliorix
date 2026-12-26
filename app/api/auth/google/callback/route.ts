import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createProfile, createSession, findByEmail } from "@/lib/auth";
import { publicOrigin } from "@/lib/origin";
import { clientIp } from "@/lib/turnstile";

export const runtime = "nodejs";

/** Retour de Google : vérifie « state », échange le code, puis ouvre la session. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = publicOrigin(req);
  const fail = () => NextResponse.redirect(`${origin}/espace-client?erreur=google#mon-espace`);
  const jar = await cookies();
  const expected = jar.get("g_state")?.value;
  jar.delete("g_state");
  const code = url.searchParams.get("code");
  if (!code || !expected || url.searchParams.get("state") !== expected) return fail();

  try {
    const tok = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID || "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    if (!tok.ok) return fail();
    const { access_token } = (await tok.json()) as { access_token?: string };
    const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${access_token}` } });
    if (!info.ok) return fail();
    const u = (await info.json()) as { email?: string; email_verified?: boolean; name?: string };
    if (!u.email || !u.email_verified) return fail();

    const user = (await findByEmail(u.email)) ?? (await createProfile({ email: u.email, full_name: u.name }));
    await createSession(user.id, clientIp(req));
    return NextResponse.redirect(`${origin}/espace-client#mon-espace`);
  } catch (e) {
    console.error("[auth/google]", e);
    return fail();
  }
}
