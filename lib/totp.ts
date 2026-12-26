// Double authentification de l'équipe : codes à 6 chiffres d'une application (RFC 6238) et codes de secours.
// Côté serveur uniquement.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { now, one, run } from "./db";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP = 30;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

function toBase32(buf: Buffer) {
  let bits = "";
  for (const b of buf) bits += b.toString(2).padStart(8, "0");
  return (bits.match(/.{5}/g) ?? []).map((x) => ALPHABET[parseInt(x, 2)]).join("");
}
function fromBase32(s: string) {
  const bits = [...s].map((c) => ALPHABET.indexOf(c).toString(2).padStart(5, "0")).join("");
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((x) => parseInt(x, 2)));
}

/** Code à 6 chiffres pour un intervalle de 30 secondes donné. */
export function totpAt(secret: string, step: number) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", fromBase32(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

type Row = { secret: string; enabled: number; last_step: number; recovery: string };
const row = (userId: string) => one<Row>("select secret, enabled, last_step, recovery from team_totp where user_id = ?", [userId]);
export const totpEnabled = async (userId: string) => Number((await row(userId))?.enabled) === 1;

/** Prépare un nouveau secret (inactif tant qu'un premier code n'a pas été vérifié). Ne remplace jamais un secret actif. */
export async function startTotp(userId: string, email: string) {
  if (await totpEnabled(userId)) return null;
  const secret = toBase32(randomBytes(20));
  await run(
    `insert into team_totp(user_id, secret, enabled, last_step, recovery, created_at) values (?,?,0,0,'[]',?)
     on conflict(user_id) do update set secret = excluded.secret, last_step = 0, recovery = '[]', created_at = excluded.created_at where team_totp.enabled = 0`,
    [userId, secret, now()],
  );
  return { secret, uri: `otpauth://totp/Euliorix:${encodeURIComponent(email)}?secret=${secret}&issuer=Euliorix` };
}

/** Vérifie un code de l'application (à 30 secondes près). Chaque code ne sert qu'une fois. */
export async function checkTotp(userId: string, code: string) {
  const r = await row(userId);
  if (!r || !/^\d{6}$/.test(code)) return false;
  const cur = Math.floor(Date.now() / 1000 / STEP);
  for (const step of [cur - 1, cur, cur + 1]) {
    if (!timingSafeEqual(Buffer.from(totpAt(r.secret, step)), Buffer.from(code))) continue;
    const u = await run("update team_totp set last_step = ? where user_id = ? and last_step < ?", [step, userId, step]);
    return u.rowsAffected > 0;
  }
  return false;
}

/** Active la double authentification et renvoie les codes de secours (affichés une seule fois, seules leurs empreintes sont gardées). */
export async function enableTotp(userId: string) {
  const codes = Array.from({ length: 8 }, () => toBase32(randomBytes(10)).slice(0, 12).replace(/(.{4})(?=.)/g, "$1-"));
  await run("update team_totp set enabled = 1, recovery = ? where user_id = ? and enabled = 0", [JSON.stringify(codes.map(sha)), userId]);
  return codes;
}

/** Utilise un code de secours (une seule fois chacun). */
export async function useRecovery(userId: string, code: string) {
  const r = await row(userId);
  if (!r || Number(r.enabled) !== 1) return false;
  const list = JSON.parse(r.recovery) as string[];
  const h = sha(code.trim().toUpperCase());
  if (!list.includes(h)) return false;
  const u = await run("update team_totp set recovery = ? where user_id = ? and recovery = ?", [JSON.stringify(list.filter((x) => x !== h)), userId, r.recovery]);
  return u.rowsAffected > 0;
}

export const disableTotp = (userId: string) => run("delete from team_totp where user_id = ?", [userId]);
