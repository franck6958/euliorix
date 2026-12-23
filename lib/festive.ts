"use client";
import { useEffect, useState } from "react";

// Période des décorations de fêtes (guirlande, chapeau sur le logo) : du 23 décembre 2026
// au 20 janvier 2027 inclus, heure du Cameroun (UTC+1). La date est vérifiée dans le navigateur
// du visiteur : les décorations disparaissent d'elles-mêmes, sans redéploiement.
const START = Date.parse("2026-12-23T00:00:00+01:00");
const END = Date.parse("2027-01-21T00:00:00+01:00");

export function useFestive() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const check = () => {
      const now = Date.now();
      setOn(now >= START && now < END);
    };
    check();
    const id = window.setInterval(check, 60 * 60 * 1000);
    return () => window.clearInterval(id);
  }, []);
  return on;
}
