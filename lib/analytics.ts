// Mesure d'audience du site, sans service extérieur. Côté serveur uniquement.
// - Tous les visiteurs sont comptés de façon anonyme : page, provenance, appareil, navigateur, pays.
// - Avec « Accepter » dans le bandeau : en plus, un identifiant au hasard (visiteur qui revient) et l'adresse IP.
// - L'équipe et les robots ne sont pas comptés. Les données sont effacées après 13 mois.
import path from "node:path";
import { all, now, one, run, uid } from "./db";

/** Un visiteur est « en ligne » s'il a donné signe de vie depuis moins de 45 s (signal toutes les 15 s). */
export const ONLINE_MS = 45_000;
/** Conservation des données d'audience. */
const KEEP_MS = 396 * 864e5; // 13 mois

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp\/|embedly|headless|lighthouse|pingdom|monitor|curl|wget|python|axios|node-fetch|go-http|java\/|httpclient|semrush|ahrefs|bingpreview/i;
export const isBot = (ua: string) => !ua || ua.length < 20 || BOT.test(ua);

/* ---------- Appareil, système, navigateur (d'après l'en-tête User-Agent) ---------- */
export function parseAgent(ua: string) {
  const device = /iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua) ? "Tablette" : /Mobi|iPhone|iPod|Android.*Mobile|Opera Mini|IEMobile/i.test(ua) ? "Téléphone" : "Ordinateur";
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad|iPod/i.test(ua) ? "iOS" : /Windows/i.test(ua) ? "Windows" : /Mac OS X|Macintosh/i.test(ua) ? "macOS" : /CrOS/i.test(ua) ? "ChromeOS" : /Linux/i.test(ua) ? "Linux" : "Autre";
  const browser =
    /FBAN|FBAV|FB_IAB/i.test(ua) ? "Facebook (appli)" :
    /Instagram/i.test(ua) ? "Instagram (appli)" :
    /musical_ly|TikTok|BytedanceWebview/i.test(ua) ? "TikTok (appli)" :
    /Edg\//i.test(ua) ? "Edge" :
    /OPR\/|Opera/i.test(ua) ? "Opera" :
    /SamsungBrowser/i.test(ua) ? "Samsung Internet" :
    /UCBrowser/i.test(ua) ? "UC Browser" :
    /Firefox|FxiOS/i.test(ua) ? "Firefox" :
    /Chrome|CriOS/i.test(ua) ? "Chrome" :
    /Safari/i.test(ua) ? "Safari" : "Autre";
  return { device, os, browser };
}

/* ---------- Provenance ---------- */
const SOURCES: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$|(^|\.)duckduckgo\.com$|(^|\.)yahoo\.|(^|\.)ecosia\.org$|(^|\.)qwant\.com$/, "Autres moteurs"],
  [/(^|\.)facebook\.com$|(^|\.)fb\.com$|(^|\.)fb\.me$|(^|\.)messenger\.com$/, "Facebook"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)linkedin\.com$|(^|\.)lnkd\.in$/, "LinkedIn"],
  [/(^|\.)whatsapp\.(com|net)$|(^|\.)wa\.me$/, "WhatsApp"],
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, "YouTube"],
  [/(^|\.)t\.co$|(^|\.)twitter\.com$|(^|\.)x\.com$/, "X (Twitter)"],
  [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$|(^|\.)perplexity\.ai$|(^|\.)claude\.ai$|(^|\.)gemini\.google\.com$/, "Assistants IA"],
];
const UTM: Record<string, string> = { google: "Google", facebook: "Facebook", fb: "Facebook", instagram: "Instagram", ig: "Instagram", tiktok: "TikTok", linkedin: "LinkedIn", whatsapp: "WhatsApp", wa: "WhatsApp", youtube: "YouTube", twitter: "X (Twitter)", x: "X (Twitter)" };

/** Provenance lisible d'après le lien de campagne (utm_source) ou le site d'origine. */
export function sourceOf(referrer: string, utm: string, siteHost: string) {
  const u = utm.trim().toLowerCase();
  if (u) return UTM[u] || utm.trim().slice(0, 40);
  let host = "";
  try {
    host = new URL(referrer).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return { source: "Direct", host: "" };
  }
  if (!host || host === siteHost.replace(/^www\./, "")) return { source: "Direct", host: "" };
  const hit = SOURCES.find(([re]) => re.test(host));
  return { source: hit ? hit[1] : host, host };
}

/* ---------- Pays (base DB-IP Country Lite, sur le serveur : l'adresse IP n'est envoyée nulle part) ---------- */
type Reader = { get: (ip: string) => { country?: { iso_code?: string; names?: Record<string, string> } } | null };
let reader: Promise<Reader | null> | null = null;
function geo() {
  if (!reader) {
    reader = import("maxmind")
      .then((m) => m.open(path.join(process.cwd(), "data", "geo", "dbip-country-lite.mmdb")) as unknown as Promise<Reader>)
      .catch((e) => {
        console.error("[audience] base des pays indisponible", e instanceof Error ? e.message : "");
        return null;
      });
  }
  return reader;
}
export async function countryOf(ip: string | null) {
  if (!ip) return "";
  try {
    const r = await geo();
    const c = r?.get(ip)?.country;
    return c?.names?.fr || c?.names?.en || c?.iso_code || "";
  } catch {
    return "";
  }
}

/* ---------- Enregistrement ---------- */
const cleanPath = (p: unknown) => {
  const s = String(p || "/").slice(0, 300);
  return s.startsWith("/") && !s.startsWith("//") ? s.split("#")[0] : "/";
};
const cleanId = (v: unknown) => (typeof v === "string" && /^[\w-]{8,64}$/.test(v) ? v : null);

export type Hit = {
  k: "start" | "page" | "ping" | "consent";
  v?: string; // visite
  id?: string; // identifiant du visiteur (consentement uniquement)
  d?: boolean; // consentement au suivi détaillé
  p?: string;
  r?: string;
  u?: string; // utm_source
  c?: string; // utm_campaign
  s?: string;
  l?: string;
};

/** Enregistre un événement du navigateur. Renvoie l'identifiant de la visite. */
export async function record(h: Hit, ctx: { ua: string; ip: string | null; userId: string | null; siteHost: string }) {
  const t = now();
  const detailed = h.d === true;
  const visitor = detailed ? cleanId(h.id) : null;
  const ip = detailed ? ctx.ip : null;
  const visitId = cleanId(h.v);

  if (h.k === "start" || !visitId) {
    const { device, os, browser } = parseAgent(ctx.ua);
    const src = sourceOf(String(h.r || ""), String(h.u || ""), ctx.siteHost);
    const source = typeof src === "string" ? src : src.source;
    const host = typeof src === "string" ? "" : src.host;
    const page = cleanPath(h.p);
    const id = uid();
    await run(
      `insert into visits(id, visitor, detailed, ip, user_id, started_at, last_seen, pages, entry, current, source, referrer, campaign, device, os, browser, screen, lang, country)
       values (?,?,?,?,?,?,?,1,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, visitor, detailed ? 1 : 0, ip, ctx.userId, t, t, page, page, source, host.slice(0, 120), String(h.c || "").slice(0, 80), device, os, browser,
        /^\d{2,5}x\d{2,5}$/.test(String(h.s)) ? String(h.s) : "", String(h.l || "").slice(0, 12), await countryOf(ctx.ip)],
    );
    await run("insert into pageviews(id, visit_id, path, at) values (?,?,?,?)", [uid(), id, page, t]);
    if (Math.random() < 0.02) await purge();
    return id;
  }

  const v = await one<{ id: string; last_seen: string }>("select id, last_seen from visits where id = ?", [visitId]);
  // Visite inconnue ou interrompue depuis plus de 30 min : on en commence une nouvelle.
  if (!v || Date.now() - Date.parse(v.last_seen) > 30 * 60_000) return record({ ...h, k: "start", v: undefined }, ctx);

  if (h.k === "page") {
    const page = cleanPath(h.p);
    await run("update visits set last_seen = ?, current = ?, pages = pages + 1 where id = ?", [t, page, visitId]);
    await run("insert into pageviews(id, visit_id, path, at) values (?,?,?,?)", [uid(), visitId, page, t]);
  } else {
    await run("update visits set last_seen = ? where id = ?", [t, visitId]);
  }
  if (ctx.userId) await run("update visits set user_id = ? where id = ? and user_id is null", [ctx.userId, visitId]);
  // Le visiteur vient d'accepter : la visite passe en suivi détaillé.
  if (detailed) await run("update visits set detailed = 1, visitor = coalesce(?, visitor), ip = coalesce(?, ip) where id = ?", [visitor, ip, visitId]);
  // Il vient de refuser : on retire ce qui l'identifie.
  if (h.k === "consent" && !detailed) await run("update visits set detailed = 0, visitor = null, ip = null where id = ?", [visitId]);
  return visitId;
}

/** Une demande de devis a été envoyée pendant cette visite. */
export async function linkLead(visitId: unknown, leadId: string) {
  const id = cleanId(visitId);
  if (id) await run("update visits set lead_id = ? where id = ? and lead_id is null", [leadId, id]).catch(() => undefined);
}

async function purge() {
  const before = new Date(Date.now() - KEEP_MS).toISOString();
  await run("delete from pageviews where at < ?", [before]);
  await run("delete from visits where started_at < ?", [before]);
}

/* ---------- Statistiques (rubrique « Audience ») ---------- */
export type Period = "today" | "7d" | "30d";
const DOUALA = 60 * 60_000; // Cameroun : UTC+1, sans heure d'été

/** Début de la période (et de la période précédente, de même durée), à l'heure du Cameroun. */
function bounds(p: Period) {
  const nowMs = Date.now();
  const local = new Date(nowMs + DOUALA);
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - DOUALA;
  const days = p === "today" ? 1 : p === "7d" ? 7 : 30;
  const from = midnight - (days - 1) * 864e5;
  const span = p === "today" ? nowMs - midnight : nowMs - from;
  return { from: new Date(from).toISOString(), prevFrom: new Date(from - (p === "today" ? 864e5 : days * 864e5)).toISOString(), prevTo: new Date(from - (p === "today" ? 864e5 : days * 864e5) + span).toISOString(), days, fromMs: from };
}

type Totals = { visitors: number; visits: number; views: number; avg: number; quotes: number };
async function totals(from: string, to: string): Promise<Totals> {
  const r = await one<{ visitors: number; visits: number; views: number; avg: number | null; quotes: number }>(
    `select count(distinct coalesce(visitor, id)) visitors, count(*) visits, coalesce(sum(pages), 0) views,
       avg(case when last_seen > started_at then (julianday(last_seen) - julianday(started_at)) * 86400 end) avg,
       count(lead_id) quotes
     from visits where started_at >= ? and started_at < ?`,
    [from, to],
  );
  return { visitors: Number(r?.visitors ?? 0), visits: Number(r?.visits ?? 0), views: Number(r?.views ?? 0), avg: Math.round(Number(r?.avg ?? 0)), quotes: Number(r?.quotes ?? 0) };
}

const top = (col: string, from: string, limit = 8) =>
  all<{ k: string; n: number }>(`select coalesce(nullif(${col}, ''), 'Inconnu') k, count(*) n from visits where started_at >= ? group by k order by n desc limit ${limit}`, [from]);

export async function audience(p: Period) {
  const b = bounds(p);
  const nowIso = new Date().toISOString();
  const onlineSince = new Date(Date.now() - ONLINE_MS).toISOString();
  const [cur, prev, live, pages, sources, devices, browsers, countries, series] = await Promise.all([
    totals(b.from, nowIso),
    totals(b.prevFrom, b.prevTo),
    all<{
      id: string; detailed: number; visitor: string | null; ip: string | null; started_at: string; last_seen: string; pages: number; current: string; entry: string;
      source: string; device: string; os: string; browser: string; country: string; name: string | null; email: string | null; known: string | null; seen_before: number;
    }>(
      `select v.id, v.detailed, v.visitor, v.ip, v.started_at, v.last_seen, v.pages, v.current, v.entry, v.source, v.device, v.os, v.browser, v.country,
         coalesce(nullif(pr.full_name, ''), l.name) name, coalesce(pr.email, l.email) email,
         case when pr.id is not null then 'client' when l.id is not null then 'devis' end known,
         (select count(*) from visits o where o.visitor = v.visitor and v.visitor is not null and o.started_at < v.started_at) seen_before
       from visits v left join profiles pr on pr.id = v.user_id left join leads l on l.id = v.lead_id
       where v.last_seen >= ? order by v.started_at desc limit 50`,
      [onlineSince],
    ),
    all<{ k: string; n: number }>("select path k, count(*) n from pageviews where at >= ? group by path order by n desc limit 10", [b.from]),
    top("source", b.from),
    top("device", b.from, 4),
    top("browser", b.from, 6),
    top("country", b.from, 8),
    all<{ at: string; visitor: string | null; id: string }>("select started_at at, visitor, id from visits where started_at >= ?", [b.from]),
  ]);

  // Visiteurs par heure (aujourd'hui) ou par jour, à l'heure du Cameroun.
  const slots = p === "today" ? 24 : b.days;
  const buckets = Array.from({ length: slots }, () => new Set<string>());
  for (const r of series) {
    const ms = Date.parse(r.at) - b.fromMs;
    const i = p === "today" ? Math.floor(ms / 3600e3) : Math.floor(ms / 864e5);
    if (i >= 0 && i < slots) buckets[i].add(r.visitor || r.id);
  }
  const chart = buckets.map((s, i) => {
    const d = new Date(b.fromMs + DOUALA + (p === "today" ? i * 3600e3 : i * 864e5));
    return { label: p === "today" ? `${String(d.getUTCHours()).padStart(2, "0")} h` : `${d.getUTCDate()}/${d.getUTCMonth() + 1}`, n: s.size };
  });

  // Parcours des visiteurs en ligne (10 dernières pages).
  const ids = live.map((v) => v.id);
  const trail = ids.length
    ? await all<{ visit_id: string; path: string; at: string }>(`select visit_id, path, at from pageviews where visit_id in (${ids.map(() => "?").join(",")}) order by at`, ids)
    : [];

  return {
    period: p,
    generated_at: nowIso,
    totals: cur,
    previous: prev,
    chart,
    pages, sources, devices, browsers, countries,
    online: live.map((v) => ({
      id: v.id,
      detailed: !!v.detailed,
      ip: v.ip,
      started_at: v.started_at,
      pages: Number(v.pages),
      current: v.current,
      entry: v.entry,
      source: v.source,
      device: v.device,
      os: v.os,
      browser: v.browser,
      country: v.country,
      name: v.name,
      email: v.email,
      known: v.known as "client" | "devis" | null,
      returning: Number(v.seen_before) > 0,
      trail: trail.filter((t) => t.visit_id === v.id).slice(-10).map((t) => ({ path: t.path, at: t.at })),
    })),
  };
}

export type Audience = Awaited<ReturnType<typeof audience>>;
