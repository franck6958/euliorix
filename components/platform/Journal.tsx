"use client";
// Journal de sécurité : événements classés par jour, essais identiques regroupés, message clair d'abord et détail technique replié.
import { useState } from "react";
import { CreditCard, KeyRound, LifeBuoy, LogIn, LogOut, ShieldAlert, ShieldCheck, ShieldOff, type LucideIcon } from "lucide-react";
import { Badge, Card } from "./ui";

export type Ev = { id: string; kind: string; target: string; ip: string; detail?: string; created_at: string };
type Tone = "ok" | "warn" | "err" | "info";
type Kind = { title: string; text?: string; icon: LucideIcon; tone: Tone; tag: string };

const KINDS: Record<string, Kind> = {
  connexion_equipe: { title: "Connexion à l'espace équipe", icon: LogIn, tone: "info", tag: "Connexion" },
  code_faux: { title: "Code e-mail incorrect", text: "Un mauvais code a été saisi à la connexion.", icon: KeyRound, tone: "warn", tag: "À surveiller" },
  connexion_bloquee: { title: "Connexion bloquée", text: "Trop d'essais en peu de temps : l'accès a été bloqué temporairement.", icon: ShieldAlert, tone: "err", tag: "Bloqué" },
  "2fa_faux": { title: "Second code incorrect", text: "Le code de l'application d'authentification était faux.", icon: KeyRound, tone: "warn", tag: "À surveiller" },
  "2fa_active": { title: "Double authentification activée", icon: ShieldCheck, tone: "ok", tag: "Protection" },
  "2fa_desactivee": { title: "Double authentification désactivée", text: "Votre compte est moins protégé. Réactivez-la si ce n'était pas voulu.", icon: ShieldOff, tone: "warn", tag: "À surveiller" },
  secours_utilise: { title: "Code de secours utilisé", text: "Ce code ne pourra plus servir.", icon: LifeBuoy, tone: "warn", tag: "À surveiller" },
  sessions_fermees: { title: "Autres sessions fermées", icon: LogOut, tone: "ok", tag: "Protection" },
  paiement_saspay_refuse: { title: "Paiement en ligne non démarré", icon: CreditCard, tone: "err", tag: "Refusé" },
};
const TILE: Record<Tone, string> = { ok: "bg-emerald-50 text-emerald-700", warn: "bg-spark/15 text-[#8a5300]", err: "bg-red-50 text-red-700", info: "bg-lavande text-violet" };

/** Traduit la réponse technique de SasPay en phrase simple. */
export function explain(detail: string): string {
  const min = detail.match(/montant minimum est de\s*([\d\s.,]+?)\s*(?:XAF|FCFA)/i);
  if (min) return `Le montant était trop petit : SasPay accepte à partir de ${min[1].trim()} FCFA. Aucun argent n'a été débité.`;
  if (/invalid_customer|phone/i.test(detail)) return "Le numéro ou les informations du client ont été refusés. Aucun argent n'a été débité.";
  if (/invalid_method|no_route_available/i.test(detail)) return "Ce moyen de paiement était indisponible chez SasPay. Aucun argent n'a été débité.";
  if (/HTTP 40[13]/.test(detail)) return "SasPay a refusé l'accès : vérifiez la clé secrète installée dans Hostinger.";
  if (/HTTP 5\d\d/.test(detail)) return "SasPay était en panne au moment de l'essai. Le client peut réessayer plus tard.";
  return "SasPay n'a pas accepté la demande. Le détail technique ci-dessous en donne la raison.";
}

const clock = (d: string) => new Date(d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
function dayName(d: string) {
  const day = new Date(d), today = new Date(), yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (day.toDateString() === today.toDateString()) return "Aujourd'hui";
  if (day.toDateString() === yesterday.toDateString()) return "Hier";
  return day.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

type Group = { ev: Ev; n: number; from: string };
/** Du plus récent au plus ancien : les événements identiques qui se suivent le même jour ne font qu'une ligne. */
function byDay(events: Ev[]) {
  const days: { name: string; groups: Group[] }[] = [];
  for (const ev of events) {
    const name = dayName(ev.created_at);
    let day = days.at(-1);
    if (day?.name !== name) days.push((day = { name, groups: [] }));
    const g = day.groups.at(-1);
    if (g && g.ev.kind === ev.kind && g.ev.target === ev.target && g.ev.ip === ev.ip && (g.ev.detail || "") === (ev.detail || "")) { g.n++; g.from = ev.created_at; }
    else day.groups.push({ ev, n: 1, from: ev.created_at });
  }
  return days;
}

const SHORT = 8;

export function Journal({ events }: { events: Ev[] }) {
  const [all, setAll] = useState(false);
  const days = byDay(events);
  const total = days.reduce((n, d) => n + d.groups.length, 0);
  let room = all ? Infinity : SHORT;
  return (
    <Card>
      <h3 className="font-display font-bold">Journal de sécurité</h3>
      <p className="mt-1 text-[13px] text-nuit/60">Les connexions, les réglages de protection et les paiements refusés.</p>
      {!events.length && <p className="mt-4 text-[15px] text-nuit/60">Aucun événement pour le moment.</p>}
      {days.map((d) => {
        const shown = d.groups.slice(0, Math.max(0, room));
        room -= shown.length;
        if (!shown.length) return null;
        return (
          <section key={d.name} className="mt-5">
            <h4 className="mb-2 text-[13px] font-semibold text-nuit/60 first-letter:uppercase">{d.name}</h4>
            <ul className="divide-y divide-violet-100 rounded-2xl ring-1 ring-violet-100">
              {shown.map(({ ev, n, from }) => {
                const k: Kind = KINDS[ev.kind] ?? { title: ev.kind, icon: ShieldAlert, tone: "info", tag: "Événement" };
                const Icon = k.icon;
                const text = ev.detail && ev.kind === "paiement_saspay_refuse" ? explain(ev.detail) : k.text;
                return (
                  <li key={ev.id} className="flex gap-3.5 p-4">
                    <span aria-hidden className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${TILE[k.tone]}`}><Icon className="h-5 w-5" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <b className="font-display text-[15px] text-nuit">{k.title}</b>
                        <Badge tone={k.tone}>{k.tag}</Badge>
                        {n > 1 && <span className="rounded-full bg-nuit/5 px-2.5 py-0.5 text-xs font-semibold text-nuit/70">{n} fois</span>}
                      </div>
                      {text && <p className="mt-1 text-sm leading-relaxed text-nuit/75">{text}</p>}
                      <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-nuit/60">
                        <time dateTime={ev.created_at}>{clock(from) === clock(ev.created_at) ? clock(ev.created_at) : `De ${clock(from)} à ${clock(ev.created_at)}`}</time>
                        {ev.target && <span className="break-all">{ev.target}</span>}
                        {ev.ip && <span className="break-all">Adresse IP {ev.ip}</span>}
                      </p>
                      {ev.detail && (
                        <details className="mt-2 text-[13px]">
                          <summary className="w-fit cursor-pointer font-semibold text-violet hover:underline">Détail technique</summary>
                          <code className="mt-2 block break-words rounded-lg bg-lavande/60 px-3 py-2 font-mono text-xs leading-relaxed text-nuit/80">{ev.detail}</code>
                        </details>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {total > SHORT && <button type="button" className="btn-ghost mt-4" onClick={() => setAll(!all)}>{all ? "Afficher moins" : `Afficher tout (${total})`}</button>}
    </Card>
  );
}
