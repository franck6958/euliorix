"use client";
// WebMCP : déclare au navigateur des outils que les assistants IA intégrés (agents dans le navigateur)
// peuvent appeler directement, au lieu de deviner en lisant la page. Sans effet si le navigateur ne connaît pas WebMCP.
import { useEffect } from "react";
import { AGENT_TOOLS, EMPTY_INPUT_SCHEMA, markdownUrl } from "@/lib/agent-tools";

type ToolResult = { content: { type: "text"; text: string }[] };
type ToolDef = { name: string; description: string; inputSchema: object; execute: (input: Record<string, unknown>) => Promise<ToolResult>; annotations?: object };
type ModelContext = { registerTool?: (tool: ToolDef, options?: { signal?: AbortSignal }) => unknown };

const text = (t: string): ToolResult => ({ content: [{ type: "text", text: t }] });

const TOOLS: ToolDef[] = [
  ...AGENT_TOOLS.map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: EMPTY_INPUT_SCHEMA,
    annotations: { readOnlyHint: true },
    execute: async () => {
      const res = await fetch(markdownUrl(t.page), { headers: { Accept: "text/markdown" } });
      return text(res.ok ? await res.text() : `Impossible de lire ${t.page} (erreur ${res.status}).`);
    },
  })),
  {
    name: "start_quote_request",
    description:
      "Ouvre le formulaire de devis gratuit d'Euliorix, pré-rempli avec la description du projet. La personne vérifie, complète ses coordonnées et envoie elle-même la demande.",
    inputSchema: {
      type: "object",
      properties: {
        message: { type: "string", description: "Description du projet, en quelques phrases (en français si possible).", maxLength: 2500 },
      },
      required: ["message"],
      additionalProperties: false,
    },
    execute: async (input) => {
      const message = String(input?.message ?? "").slice(0, 2500);
      window.location.assign(`/contact?projet=${encodeURIComponent(message)}`);
      return text("Le formulaire de devis est ouvert avec la description du projet. La personne doit encore choisir le type de projet, indiquer ses coordonnées et envoyer.");
    },
  },
];

export function WebMcpTools() {
  useEffect(() => {
    // Chrome expose l'API sur « document » ; les premières versions l'exposaient sur « navigator ».
    const mc =
      (document as Document & { modelContext?: ModelContext }).modelContext ??
      (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
    if (!mc?.registerTool) return;
    // Annuler le signal retire les outils (il n'existe plus de unregisterTool).
    const controller = new AbortController();
    for (const tool of TOOLS) {
      try {
        // registerTool renvoie une promesse : un refus ne doit pas provoquer d'erreur sur la page.
        Promise.resolve(mc.registerTool(tool, { signal: controller.signal })).catch(() => {});
      } catch {
        // Outil déjà enregistré ou refusé par le navigateur : on l'ignore.
      }
    }
    return () => controller.abort();
  }, []);
  return null;
}
