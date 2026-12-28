// Accès à la base Turso. À n'utiliser que côté serveur : le jeton donne un accès complet à la base.
import { createClient, type Client, type InValue } from "@libsql/client";

let client: Client | null = null;
let ready: Promise<void> | null = null;

const SCHEMA = [
  `create table if not exists profiles (
    id text primary key,
    email text not null default '',
    full_name text not null default '',
    company text not null default '',
    phone text not null default '',
    role text not null default 'client' check (role in ('client','equipe')),
    notif_wa integer not null default 1,
    notif_mail integer not null default 1,
    created_at text not null,
    deleted_at text,
    avatar text
  )`,
  `create index if not exists profiles_email on profiles(email)`,
  `create index if not exists profiles_phone on profiles(phone)`,
  `create table if not exists projects (
    id text primary key,
    client_id text not null references profiles(id) on delete cascade,
    name text not null,
    stage integer not null default 0,
    start_date text not null,
    eta text,
    mods_left integer not null default 2,
    created_at text not null
  )`,
  `create table if not exists project_events (
    id text primary key,
    project_id text not null references projects(id) on delete cascade,
    body text not null,
    created_at text not null
  )`,
  `create table if not exists deliverables (
    id text primary key,
    project_id text not null references projects(id) on delete cascade,
    name text not null,
    url text not null default '',
    status text not null default 'a_valider',
    note text not null default '',
    created_at text not null
  )`,
  `create table if not exists quotes (
    id text primary key,
    number text not null,
    client_id text not null references profiles(id) on delete cascade,
    status text not null default 'demande',
    lines text not null default '[]',
    signer text,
    signed_at text,
    project_id text,
    created_at text not null
  )`,
  `create table if not exists invoices (
    id text primary key,
    number text not null,
    client_id text not null references profiles(id) on delete cascade,
    quote_id text,
    label text not null,
    amount integer not null,
    due text not null,
    status text not null default 'a_payer',
    paid_at text,
    method text,
    created_at text not null
  )`,
  // Abonnements mensuels d'un devis signé. « next_date » : début du prochain mois à facturer ; « anchor_day » : jour de facturation.
  `create table if not exists subscriptions (
    id text primary key,
    client_id text not null references profiles(id) on delete cascade,
    quote_id text not null unique,
    project_id text,
    label text not null,
    amount integer not null,
    status text not null default 'attente' check (status in ('attente','actif','pause','arrete')),
    anchor_day integer,
    start_date text,
    next_date text,
    end_date text,
    created_at text not null
  )`,
  `create table if not exists tickets (
    id text primary key,
    client_id text not null references profiles(id) on delete cascade,
    subject text not null,
    status text not null default 'ouvert',
    created_at text not null
  )`,
  `create table if not exists messages (
    id text primary key,
    ticket_id text not null references tickets(id) on delete cascade,
    author_id text not null,
    from_team integer not null default 0,
    body text not null,
    created_at text not null
  )`,
  `create table if not exists leads (
    id text primary key,
    name text not null,
    email text not null default '',
    phone text not null default '',
    project_type text not null default '',
    budget text not null default '',
    delay text not null default '',
    message text not null default '',
    status text not null default 'nouveau',
    created_at text not null
  )`,
  `create table if not exists counters (name text primary key, value integer not null)`,
  // Connexion
  `create table if not exists sessions (
    token_hash text primary key,
    user_id text not null references profiles(id) on delete cascade,
    expires_at text not null,
    created_at text not null
  )`,
  // Paiements : un ou plusieurs par facture (acompte, solde…). Seuls les paiements vérifiés comptent.
  `create table if not exists payments (
    id text primary key,
    number text,
    invoice_id text not null references invoices(id) on delete cascade,
    client_id text not null references profiles(id) on delete cascade,
    amount integer not null,
    method text not null,
    channel text not null default 'manuel',
    status text not null default 'en_attente' check (status in ('en_attente','verifie','refuse')),
    reference text unique,
    note text not null default '',
    created_at text not null,
    verified_at text,
    verified_by text
  )`,
  `create index if not exists payments_invoice on payments(invoice_id)`,
  `create table if not exists login_codes (
    target text primary key,
    code_hash text not null,
    expires_at text not null,
    attempts integer not null default 0,
    sent_at text not null
  )`,
  `create table if not exists notifications (
    id text primary key,
    user_id text not null,
    section text not null,
    title text not null,
    body text not null default '',
    link text not null default '',
    created_at text not null,
    read_at text
  )`,
  `create index if not exists notifications_user on notifications(user_id, read_at, created_at)`,
  // Assistant IA : messages proposés aux clients, envoyés seulement après validation de l'équipe.
  `create table if not exists ai_drafts (
    id text primary key,
    client_id text not null references profiles(id) on delete cascade,
    kind text not null,
    ref_key text not null,
    facts text not null default '',
    subject text not null,
    body text not null,
    status text not null default 'brouillon' check (status in ('brouillon','envoye','ignore')),
    by_ai integer not null default 0,
    created_at text not null,
    sent_at text,
    sent_by text
  )`,
  `create index if not exists ai_drafts_ref on ai_drafts(ref_key, created_at)`,
  // Comptabilité : argent qui entre et qui sort, saisi par l'équipe.
  // Les paiements clients vérifiés n'y sont pas recopiés (ils sont lus dans « payments »),
  // sauf quand le client est supprimé définitivement : ils y sont alors conservés pour garder des comptes justes.
  `create table if not exists ledger (
    id text primary key,
    kind text not null check (kind in ('entree','sortie')),
    amount integer not null check (amount > 0),
    category text not null,
    label text not null,
    method text not null default 'Espèces',
    date text not null,
    client_id text,
    note text not null default '',
    recurring integer not null default 0,
    created_at text not null,
    created_by text
  )`,
  `create index if not exists ledger_date on ledger(date)`,
  // Double authentification de l'équipe (application type Google Authenticator) et codes de secours hachés.
  `create table if not exists team_totp (
    user_id text primary key references profiles(id) on delete cascade,
    secret text not null,
    enabled integer not null default 0,
    last_step integer not null default 0,
    recovery text not null default '[]',
    created_at text not null
  )`,
  // Journal de sécurité (conservé 90 jours).
  `create table if not exists security_events (
    id text primary key,
    kind text not null,
    target text not null default '',
    ip text not null default '',
    detail text not null default '',
    created_at text not null
  )`,
  `create index if not exists security_events_date on security_events(created_at)`,
  // Mesure d'audience (rubrique « Audience » de l'espace équipe). Sans consentement : comptage anonyme
  // (ni identifiant de visiteur, ni adresse IP). Avec « Accepter » : identifiant au hasard et adresse IP.
  `create table if not exists visits (
    id text primary key,
    visitor text,
    detailed integer not null default 0,
    ip text,
    user_id text,
    lead_id text,
    started_at text not null,
    last_seen text not null,
    pages integer not null default 1,
    entry text not null,
    current text not null,
    source text not null default 'Direct',
    referrer text not null default '',
    campaign text not null default '',
    device text not null default '',
    os text not null default '',
    browser text not null default '',
    screen text not null default '',
    lang text not null default '',
    country text not null default ''
  )`,
  `create index if not exists visits_started on visits(started_at)`,
  `create index if not exists visits_seen on visits(last_seen)`,
  `create table if not exists pageviews (
    id text primary key,
    visit_id text not null,
    path text not null,
    at text not null
  )`,
  `create index if not exists pageviews_visit on pageviews(visit_id)`,
  `create index if not exists pageviews_at on pageviews(at)`,
  // Limites de tentatives (connexion, codes, formulaires) : une ligne par clé « type:ip » ou « type:adresse ».
  `create table if not exists rate_limits (key text primary key, count integer not null, reset_at integer not null)`,
];

export function db() {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url) throw new Error("TURSO_DATABASE_URL manquant");
    client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  }
  return client;
}

/** Crée les tables au premier appel (idempotent). */
export function ensureSchema() {
  if (!ready) {
    ready = db()
      .batch(SCHEMA.map((sql) => ({ sql, args: [] })), "write")
      // Colonnes ajoutées après coup sur une base existante (erreur ignorée si elles existent déjà).
      .then(() => db().execute("alter table profiles add column deleted_at text").catch(() => undefined))
      .then(() => db().execute("alter table profiles add column avatar text").catch(() => undefined))
      .then(() => db().execute("alter table leads add column deleted_at text").catch(() => undefined))
      // Session en attente du second facteur (0), ou complète (1, valeur des sessions existantes).
      .then(() => db().execute("alter table sessions add column mfa_ok integer not null default 1").catch(() => undefined))
      // Empreinte du navigateur qui a demandé le code de connexion.
      .then(() => db().execute("alter table login_codes add column nonce text").catch(() => undefined))
      // Clé d'idempotence d'un paiement en ligne : un même essai (double clic, réseau coupé) ne crée qu'un paiement.
      .then(() => db().execute("alter table payments add column idem text").catch(() => undefined))
      .then(() => db().execute("create unique index if not exists payments_idem on payments(client_id, idem)").catch(() => undefined))
      // Date de l'alerte « paiement en ligne sans confirmation » envoyée à l'équipe (une seule par paiement).
      .then(() => db().execute("alter table payments add column alerted_at text").catch(() => undefined))
      // Date d'envoi du devis au client (début des 30 jours de validité) et motif d'un refus.
      .then(() => db().execute("alter table quotes add column sent_at text").catch(() => undefined))
      .then(() => db().execute("alter table quotes add column note text not null default ''").catch(() => undefined))
      // Type de facture : « acompte » ou « solde » d'un devis, vide pour une facture libre. Une seule de chaque par devis.
      .then(() => db().execute("alter table invoices add column kind text").catch(() => undefined))
      .then(() => db().execute("update invoices set kind = 'acompte' where quote_id is not null and kind is null").catch(() => undefined))
      .then(() => db().execute("create unique index if not exists invoices_quote_kind on invoices(quote_id, kind)").catch(() => undefined))
      // Facture mensuelle d'un abonnement : une seule par abonnement et par mois (« period » : premier jour du mois facturé).
      .then(() => db().execute("alter table invoices add column subscription_id text").catch(() => undefined))
      .then(() => db().execute("alter table invoices add column period text").catch(() => undefined))
      .then(() => db().execute("create unique index if not exists invoices_sub_period on invoices(subscription_id, period)"))
      // Facture annulée (statut « annulee ») : date et motif, montré au client.
      .then(() => db().execute("alter table invoices add column cancelled_at text").catch(() => undefined))
      .then(() => db().execute("alter table invoices add column cancel_reason text not null default ''").catch(() => undefined))
      .then(() => undefined)
      .catch((e) => {
        ready = null;
        throw e;
      });
  }
  return ready;
}

export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export const todayISO = () => new Date().toISOString().slice(0, 10);
export const addDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

export async function all<T>(sql: string, args: InValue[] = []): Promise<T[]> {
  await ensureSchema();
  const r = await db().execute({ sql, args });
  return r.rows.map((row) => ({ ...row }) as T);
}
export async function one<T>(sql: string, args: InValue[] = []): Promise<T | null> {
  return (await all<T>(sql, args))[0] ?? null;
}
export async function run(sql: string, args: InValue[] = []) {
  await ensureSchema();
  return db().execute({ sql, args });
}

/** Numéro suivant pour les devis (DEV-2026-0001), les factures (FAC-2026-0001) et les reçus (REC-2026-0001). */
export async function nextNumber(prefix: "DEV" | "FAC" | "REC") {
  await ensureSchema();
  const r = await db().execute({
    sql: "insert into counters(name, value) values (?, 1) on conflict(name) do update set value = value + 1 returning value",
    args: [prefix],
  });
  const n = Number(r.rows[0].value);
  return `${prefix}-${new Date().getFullYear()}-${String(n).padStart(4, "0")}`;
}
