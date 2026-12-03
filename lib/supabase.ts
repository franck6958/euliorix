"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Clé « publishable » : faite pour être visible dans le navigateur. La sécurité repose sur les règles RLS de la base.
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://vcxgazcyunqjtxzdagqc.supabase.co";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_myjU-4niirVEuCJVH9Ef5w_9cmucizY";

let client: SupabaseClient | null = null;
export function supabase() {
  if (!client) {
    client = createClient(URL, KEY, {
      auth: { flowType: "implicit", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "euliorix-auth" },
    });
  }
  return client;
}
