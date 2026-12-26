"use client";
// Simple repère d'affichage : ce navigateur a-t-il un espace ouvert ? Il ne donne aucun droit (seul le serveur décide)
// et il est remis à jour à chaque ouverture de l'espace client.
import { useSyncExternalStore } from "react";

const KEY = "euliorix-connecte";
const EVENT = "euliorix-connecte";

function read() {
  try { return window.localStorage.getItem(KEY) === "1"; } catch { return false; }
}

export function rememberSignedIn(on: boolean) {
  try {
    if (on) window.localStorage.setItem(KEY, "1");
    else window.localStorage.removeItem(KEY);
  } catch { /* stockage bloqué : le bouton garde son texte par défaut */ }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
}

export const useSignedIn = () => useSyncExternalStore(subscribe, read, () => false);
