import { NextResponse } from "next/server";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { budgets, delays, projectTypes, site } from "@/lib/data";
import { clientIp, verifyTurnstile } from "@/lib/turnstile";
import { now as nowISO, run as dbRun, uid } from "@/lib/db";
import { notifyTeam } from "@/lib/notify";
import { linkLead } from "@/lib/analytics";
import { guard, readJson, tooMany } from "@/lib/security";

export const runtime = "nodejs";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  // 5 demandes / 10 min par adresse IP, enregistré en base (tient après un redémarrage du serveur).
  const ip = clientIp(req) || "local";
  if (await tooMany(`devis:${ip}`, 5, 600).catch(() => false)) {
    return NextResponse.json({ error: "Trop de demandes envoyées. Merci de patienter quelques minutes." }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = await readJson<Record<string, unknown>>(req);
  } catch {
    return NextResponse.json({ error: "Demande invalide." }, { status: 400 });
  }

  // Anti-spam : champ piège rempli, ou formulaire envoyé en moins de 3 secondes.
  if (str(body.website, 200) || Number(body.elapsed) < 3000) {
    return NextResponse.json({ ok: true });
  }

  // Anti-robot Cloudflare Turnstile
  if (!(await verifyTurnstile(body.captcha, clientIp(req)))) {
    return NextResponse.json({ error: "La vérification anti-robot a échoué. Merci de réessayer." }, { status: 400 });
  }

  const d = {
    name: str(body.name, 100),
    email: str(body.email, 150),
    phone: str(body.phone, 30),
    projectType: str(body.projectType, 60),
    budget: str(body.budget, 60),
    delay: str(body.delay, 60),
    message: str(body.message, 3000),
    consent: body.consent === "oui",
  };

  if (!d.name || !d.phone || d.message.length < 10) {
    return NextResponse.json({ error: "Merci de remplir les champs obligatoires." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) {
    return NextResponse.json({ error: "L'adresse e-mail ne semble pas valide." }, { status: 400 });
  }
  if (!projectTypes.includes(d.projectType) || (d.budget && !budgets.includes(d.budget)) || (d.delay && !delays.includes(d.delay))) {
    return NextResponse.json({ error: "Merci de choisir une option dans les listes." }, { status: 400 });
  }
  if (!d.consent) {
    return NextResponse.json({ error: "Merci de cocher la case de consentement." }, { status: 400 });
  }

  const record = { ...d, receivedAt: new Date().toISOString() };

  // 1. Enregistrement dans la base de l'espace client (visible côté équipe, rubrique « Demandes du site »).
  let stored = false;
  try {
    const leadId = uid();
    await dbRun(
      "insert into leads(id, name, email, phone, project_type, budget, delay, message, created_at) values (?,?,?,?,?,?,?,?,?)",
      [leadId, d.name, d.email, d.phone, d.projectType, d.budget || "", d.delay || "", d.message || "", nowISO()],
    );
    // Visite qui a mené à cette demande (rubrique « Audience »).
    await linkLead(body.visit, leadId);
    stored = true;
    await notifyTeam("demandes", `Nouvelle demande : ${d.name}`, `${d.projectType}${d.budget ? " · " + d.budget : ""}`, "demandes");
  } catch (e) {
    console.error("[devis] enregistrement en base impossible", e);
  }

  // 1 bis. Secours si la base ne répond pas : fichier local (sinon, pas de copie des données personnelles sur le disque).
  if (!stored) {
    try {
      const dir = path.join(process.cwd(), "data");
      await mkdir(dir, { recursive: true });
      await appendFile(path.join(dir, "devis.jsonl"), JSON.stringify(record) + "\n", "utf8");
      stored = true;
    } catch (e) {
      console.error("[devis] enregistrement impossible", e);
    }
  }

  // 2. Envoi par e-mail via Resend, si la clé est configurée.
  let mailed = false;
  const key = process.env.RESEND_API_KEY;
  if (key) {
    const rows: [string, string][] = [
      ["Nom", d.name], ["E-mail", d.email], ["Téléphone / WhatsApp", d.phone],
      ["Type de projet", d.projectType], ["Budget", d.budget || "—"], ["Délai", d.delay || "—"],
    ];
    const html = `<h2 style="font-family:sans-serif;color:#5F1D6D">Nouvelle demande de devis</h2>
<table style="font-family:sans-serif;font-size:14px;border-collapse:collapse">${rows
      .map(([k, v]) => `<tr><td style="padding:6px 12px;color:#8A4A98">${k}</td><td style="padding:6px 12px"><b>${esc(v)}</b></td></tr>`)
      .join("")}</table>
<p style="font-family:sans-serif;font-size:14px;white-space:pre-wrap;background:#F6F1F7;padding:16px;border-radius:8px">${esc(d.message)}</p>`;
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.DEVIS_EMAIL_FROM || "Site Euliorix <onboarding@resend.dev>",
          to: [process.env.DEVIS_EMAIL_TO || site.email],
          reply_to: d.email,
          subject: `Demande de devis : ${d.projectType} · ${d.name}`,
          html,
        }),
      });
      mailed = res.ok;
      if (!res.ok) console.error("[devis] Resend", res.status, await res.text());
    } catch (e) {
      console.error("[devis] envoi e-mail impossible", e);
    }
  } else {
    console.info("[devis] RESEND_API_KEY absente : demande enregistrée sans e-mail"); // pas de données personnelles dans les journaux
  }

  if (!stored && !mailed) {
    return NextResponse.json({ error: "Votre demande n'a pas pu être transmise." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
