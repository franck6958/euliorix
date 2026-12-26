"use client";
// Mesure d'audience du site (rubrique « Audience » de l'espace équipe).
// Tous les visiteurs sont comptés de façon anonyme ; après « Accepter », un identifiant au hasard
// (gardé dans ce navigateur) permet de reconnaître un visiteur qui revient.
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { getConsent } from "./CookieBanner";

const VID = "euliorix-vid";
const PING_MS = 15_000;

declare global {
  interface Window {
    __euliorixVisit?: string;
  }
}

function visitorId(detailed: boolean) {
  try {
    if (!detailed) {
      localStorage.removeItem(VID);
      return undefined;
    }
    let id = localStorage.getItem(VID);
    if (!id || !/^[\w-]{8,64}$/.test(id)) {
      id = crypto.randomUUID();
      localStorage.setItem(VID, id);
    }
    return id;
  } catch {
    return undefined;
  }
}

export function Tracker() {
  const pathname = usePathname();
  const visit = useRef<string | null>(null);
  const stopped = useRef(false);
  const started = useRef(false);
  const lastPath = useRef("");

  async function send(body: Record<string, unknown>) {
    if (stopped.current) return;
    const detailed = getConsent() === "accepted";
    try {
      const res = await fetch("/api/t", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, v: visit.current ?? undefined, d: detailed, id: visitorId(detailed) }),
        keepalive: true,
        credentials: "same-origin",
      });
      const j = (await res.json().catch(() => ({}))) as { v?: string; skip?: boolean };
      if (j.skip) stopped.current = true; // équipe connectée ou robot : on ne mesure pas
      if (j.v) {
        visit.current = j.v;
        window.__euliorixVisit = j.v;
      }
    } catch {
      /* hors ligne : rien */
    }
  }

  // Arrivée sur le site, puis chaque changement de page.
  useEffect(() => {
    if (navigator.webdriver) return;
    const path = pathname + window.location.search;
    if (path === lastPath.current) return;
    lastPath.current = path;
    if (!started.current) {
      started.current = true;
      const q = new URLSearchParams(window.location.search);
      void send({ k: "start", p: path, r: document.referrer, u: q.get("utm_source") || "", c: q.get("utm_campaign") || "", s: `${screen.width}x${screen.height}`, l: navigator.language });
    } else void send({ k: "page", p: path });
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // Présence : un signal toutes les 15 s tant que la page est visible, et au changement de choix des cookies.
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible" && visit.current) void send({ k: "ping" });
    }, PING_MS);
    const onVisible = () => document.visibilityState === "visible" && visit.current && void send({ k: "ping" });
    const onConsent = () => visit.current && void send({ k: "consent" });
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("euliorix-consent", onConsent);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("euliorix-consent", onConsent);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}
