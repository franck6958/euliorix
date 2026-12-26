"use client";
// Présentation et démonstration : utiles aux visiteurs, masquées dès qu'un espace est ouvert sur ce navigateur.
import type { ReactNode } from "react";
import { useSignedIn } from "@/components/signedIn";

export function HorsConnexion({ children }: { children: ReactNode }) {
  return useSignedIn() ? <div className="h-16" /> : children;
}
