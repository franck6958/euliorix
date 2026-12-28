"use client";
// Entrée de l'espace : volontairement légère. Le tableau de bord n'est téléchargé qu'une fois la personne connectée.
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { rememberSignedIn, useSignedIn } from "@/components/signedIn";
import { AuthCard } from "./AuthCard";
import { signOut } from "./api";
import type { Data } from "./Workspace";

const Wait = () => <div role="status" aria-label="Chargement" className="verre flex h-64 items-center justify-center rounded-3xl bg-lavande/60"><div className="h-9 w-9 animate-spin rounded-full border-4 border-violet-100 border-t-violet" /></div>;
const Workspace = dynamic(() => import("./Workspace"), { ssr: false, loading: Wait });
const MfaCard = dynamic(() => import("./Security").then((m) => m.MfaCard), { ssr: false, loading: Wait });

export function Portal() {
  const known = useSignedIn();
  const [signedIn, setSignedIn] = useState<boolean | undefined>(undefined);
  const [mfa, setMfa] = useState(false); // première étape passée, second facteur attendu
  const [initial, setInitial] = useState<{ uid: string; data: Data } | null>(null);

  const check = useCallback(async () => {
    try {
      const r = await fetch("/api/espace", { cache: "no-store" });
      const j = (await r.json()) as { user: { id: string } | null; mfa?: boolean; data?: Data };
      setMfa(Boolean(j.mfa));
      if (j.user && j.data) setInitial({ uid: j.user.id, data: j.data });
      setSignedIn(Boolean(j.user));
      if (r.ok) rememberSignedIn(Boolean(j.user));
    } catch {
      setSignedIn(false);
    }
  }, []);
  useEffect(() => { check(); }, [check]);

  // Aucun espace ouvert connu sur ce navigateur : le formulaire s'affiche tout de suite, sans attendre le serveur.
  if (signedIn === undefined && known) {
    return <Wait />;
  }
  if (mfa) return <MfaCard onDone={check} onCancel={signOut} />;
  return signedIn && initial ? <Workspace uid={initial.uid} initial={initial.data} /> : <AuthCard onSignedIn={check} />;
}
