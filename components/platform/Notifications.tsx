"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, BellRing, Check, FileText, Folder, Inbox, LayoutGrid, MessageCircle, Receipt, Users, Volume2, VolumeX, X } from "lucide-react";

export type Notif = { id: string; section: string; title: string; body: string; link: string; created_at: string; read_at: string | null };
type State = { items: Notif[]; unread: Record<string, number>; total: number };

const POLL_MS = 20_000;
const SOUND_KEY = "euliorix-son-notifications";

/* ---------- Son : petit carillon à deux notes, généré par le navigateur (aucun fichier audio) ---------- */
let audio: AudioContext | null = null;
export function chime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audio ??= new Ctx();
    if (audio.state === "suspended") void audio.resume();
    const t = audio.currentTime;
    // Deux notes claires (mi puis la), comme un « ding-dong » discret.
    [[659.25, 0], [880, 0.13]].forEach(([freq, delay]) => {
      const osc = audio!.createOscillator();
      const gain = audio!.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t + delay);
      gain.gain.exponentialRampToValueAtTime(0.22, t + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.6);
      osc.connect(gain).connect(audio!.destination);
      osc.start(t + delay);
      osc.stop(t + delay + 0.65);
    });
  } catch {
    // Pas de son possible (navigateur, réglages) : la notification reste visible.
  }
}

/* ---------- Données : interrogation régulière du serveur ---------- */
export function useNotifications(onNew?: () => void) {
  const [state, setState] = useState<State>({ items: [], unread: {}, total: 0 });
  const [sound, setSound] = useState(true);
  const seen = useRef<Set<string> | null>(null); // identifiants déjà connus (null = premier chargement)
  const onNewRef = useRef(onNew);
  onNewRef.current = onNew;
  const soundRef = useRef(sound);
  soundRef.current = sound;

  useEffect(() => {
    setSound(localStorage.getItem(SOUND_KEY) !== "off");
  }, []);
  const toggleSound = () => {
    setSound((s) => {
      localStorage.setItem(SOUND_KEY, s ? "off" : "on");
      if (!s) chime(); // petit aperçu quand on réactive le son
      return !s;
    });
  };

  const apply = useCallback((j: State) => {
    const fresh = j.items.filter((n) => !n.read_at && seen.current && !seen.current.has(n.id));
    seen.current = new Set(j.items.map((n) => n.id));
    setState({ items: j.items, unread: j.unread || {}, total: j.total || 0 });
    if (fresh.length) {
      if (soundRef.current) chime();
      onNewRef.current?.();
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/notifications", { cache: "no-store" });
      if (r.ok) apply((await r.json()) as State);
    } catch {
      // réseau indisponible : on réessaiera au prochain tour
    }
  }, [apply]);

  const mark = useCallback(async (body: { section?: string; ids?: string[] }) => {
    // Mise à jour immédiate à l'écran, puis confirmation du serveur.
    setState((s) => {
      const hit = (n: Notif) => !n.read_at && (body.ids ? body.ids.includes(n.id) : !body.section || n.section === body.section);
      const items = s.items.map((n) => (hit(n) ? { ...n, read_at: new Date().toISOString() } : n));
      const unread = { ...s.unread };
      if (body.section) delete unread[body.section];
      else if (!body.ids) for (const k of Object.keys(unread)) delete unread[k];
      else for (const n of s.items) if (hit(n) && unread[n.section]) unread[n.section] = Math.max(0, unread[n.section] - 1);
      return { items, unread, total: Object.values(unread).reduce((a, b) => a + b, 0) };
    });
    try {
      const r = await fetch("/api/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (r.ok) apply((await r.json()) as State);
    } catch {}
  }, [apply]);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") refresh(); }, POLL_MS);
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", onFocus); };
  }, [refresh]);

  return { ...state, sound, toggleSound, refresh, mark };
}

/* ---------- Affichage ---------- */
const ICONS: Record<string, React.ReactNode> = {
  demandes: <Inbox className="h-4 w-4" />, clients: <Users className="h-4 w-4" />, projets: <Folder className="h-4 w-4" />,
  devis: <FileText className="h-4 w-4" />, factures: <Receipt className="h-4 w-4" />, support: <MessageCircle className="h-4 w-4" />,
};

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 172800) return "hier";
  if (s < 604800) return `il y a ${Math.floor(s / 86400)} jours`;
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export function NotificationBell({ n, onOpen }: { n: ReturnType<typeof useNotifications>; onOpen: (link: string) => void }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [ring, setRing] = useState(false);
  const last = useRef(n.total);

  // La cloche s'agite quand une nouvelle notification arrive.
  useEffect(() => {
    if (n.total > last.current) {
      setRing(true);
      const t = window.setTimeout(() => setRing(false), 1200);
      last.current = n.total;
      return () => window.clearTimeout(t);
    }
    last.current = n.total;
  }, [n.total]);

  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    // Le panneau reste toujours entier dans l'écran : aligné sur la cloche, sinon recadré (mobile : toute la largeur).
    const vw = window.innerWidth, vh = window.innerHeight, m = 12;
    const width = Math.min(380, vw - 2 * m);
    const left = Math.min(Math.max(m, r.right - width), vw - width - m);
    const top = Math.max(m, Math.min(r.bottom + 8, vh - 320));
    setPos({ top, left, width, maxHeight: Math.min(520, vh - top - m) });
  }, []);
  useLayoutEffect(() => {
    if (!open) return;
    place();
    const close = (e: MouseEvent) => { if (!panel.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open, place]);

  const label = n.total ? `Notifications : ${n.total} non lue${n.total > 1 ? "s" : ""}` : "Notifications";

  return (
    <>
      <button ref={btn} onClick={() => setOpen((o) => !o)} aria-label={label} title={label} aria-expanded={open}
        className={`relative flex h-9 w-9 items-center justify-center rounded-lg ring-1 transition-colors ${open ? "bg-violet text-white ring-violet" : "bg-white text-violet ring-violet-100 hover:bg-lavande"}`}>
        {n.total ? <BellRing className={`h-[18px] w-[18px] ${ring ? "es-ring" : ""}`} /> : <Bell className="h-[18px] w-[18px]" />}
        {n.total > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-spark px-1 font-display text-[11px] font-bold text-nuit ring-2 ring-white">
            {n.total > 99 ? "99+" : n.total}
          </span>
        )}
      </button>

      {open && pos && createPortal(
        <div ref={panel} role="dialog" aria-label="Notifications" style={pos}
          className="es-pop fixed z-[70] flex flex-col overflow-hidden rounded-2xl bg-white text-nuit shadow-2xl ring-1 ring-violet-100">
          <div className="flex items-center gap-2 border-b border-violet-100 px-4 py-3">
            <h3 className="flex-1 font-display text-[15px] font-bold">Notifications{n.total > 0 && <span className="ml-2 rounded-full bg-spark/20 px-2 py-0.5 text-[11px] text-[#8a5300]">{n.total} nouvelle{n.total > 1 ? "s" : ""}</span>}</h3>
            <button onClick={n.toggleSound} title={n.sound ? "Couper le son" : "Activer le son"} aria-label={n.sound ? "Couper le son" : "Activer le son"}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-violet hover:bg-lavande">{n.sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-nuit/40" />}</button>
            <button onClick={() => setOpen(false)} aria-label="Fermer" className="flex h-8 w-8 items-center justify-center rounded-lg text-nuit/50 hover:bg-lavande"><X className="h-4 w-4" /></button>
          </div>

          <ul className="flex-1 overflow-y-auto overscroll-contain">
            {!n.items.length && (
              <li className="flex flex-col items-center gap-2 px-6 py-10 text-center text-sm text-nuit/55">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-lavande text-violet"><Bell className="h-5 w-5" /></span>
                Aucune notification pour le moment.
              </li>
            )}
            {n.items.map((it) => (
              <li key={it.id}>
                <button onClick={() => { if (!it.read_at) n.mark({ ids: [it.id] }); setOpen(false); onOpen(it.link || it.section); }}
                  className={`flex w-full gap-3 border-b border-violet-100/60 px-4 py-3 text-left transition-colors hover:bg-lavande/50 ${it.read_at ? "" : "bg-lavande/30"}`}>
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${it.read_at ? "bg-nuit/5 text-nuit/40" : "bg-violet text-white"}`}>{ICONS[it.section] ?? <LayoutGrid className="h-4 w-4" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[13.5px] leading-snug ${it.read_at ? "text-nuit/70" : "font-semibold text-nuit"}`}>{it.title}</span>
                    {it.body && <span className="mt-0.5 block break-words text-[12.5px] leading-snug text-nuit/55">{it.body}</span>}
                    <span className="mt-1 block text-[11.5px] text-nuit/40">{ago(it.created_at)}</span>
                  </span>
                  {!it.read_at && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-spark" aria-label="Non lue" />}
                </button>
              </li>
            ))}
          </ul>

          {n.total > 0 && (
            <button onClick={() => n.mark({})} className="flex items-center justify-center gap-1.5 border-t border-violet-100 px-4 py-3 font-display text-[13px] font-semibold text-violet hover:bg-lavande/50">
              <Check className="h-4 w-4" /> Tout marquer comme lu
            </button>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
