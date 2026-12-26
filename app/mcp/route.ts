// Serveur MCP minimal (transport « Streamable HTTP », sans état, réponses JSON) : les assistants IA
// peuvent y lire les informations publiques d'Euliorix. Lecture seule, aucune donnée personnelle.
import { AGENT_TOOLS, EMPTY_INPUT_SCHEMA, MCP_SERVER } from "@/lib/agent-tools";
import { pageMarkdown } from "@/lib/markdown";
import { BodyTooLarge, readText } from "@/lib/security";

/** Nombre maximal d'appels groupés dans une requête : évite qu'une petite requête produise une réponse géante. */
const MAX_BATCH = 10;

type RpcRequest = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

const SUPPORTED_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id",
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS } });

const ok = (id: RpcRequest["id"], result: unknown) => ({ jsonrpc: "2.0", id, result });
const fail = (id: RpcRequest["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

function handle(msg: RpcRequest) {
  const { id, method, params } = msg;
  switch (method) {
    case "initialize": {
      const asked = typeof params?.protocolVersion === "string" ? params.protocolVersion : "";
      return ok(id, {
        protocolVersion: SUPPORTED_VERSIONS.includes(asked) ? asked : MCP_SERVER.protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: MCP_SERVER.name, title: MCP_SERVER.title, version: MCP_SERVER.version },
        instructions: MCP_SERVER.instructions,
      });
    }
    case "ping":
      return ok(id, {});
    case "tools/list":
      return ok(id, {
        tools: AGENT_TOOLS.map((t) => ({
          name: t.name,
          title: t.title,
          description: t.description,
          inputSchema: EMPTY_INPUT_SCHEMA,
          annotations: { readOnlyHint: true, openWorldHint: false },
        })),
      });
    case "tools/call": {
      const tool = AGENT_TOOLS.find((t) => t.name === params?.name);
      if (!tool) return fail(id, -32602, `Outil inconnu : ${String(params?.name)}`);
      return ok(id, { content: [{ type: "text", text: pageMarkdown(tool.page) }], isError: false });
    }
    default:
      return fail(id, -32601, `Méthode non prise en charge : ${String(method)}`);
  }
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = JSON.parse(await readText(req, 64_000));
  } catch (e) {
    if (e instanceof BodyTooLarge) return json(fail(null, -32600, "Requête trop volumineuse."), 413);
    return json(fail(null, -32700, "JSON invalide."), 400);
  }
  if (Array.isArray(body) && body.length > MAX_BATCH) return json(fail(null, -32600, "Trop d'appels groupés."), 400);
  const messages = (Array.isArray(body) ? body : [body]) as RpcRequest[];
  // Les notifications (sans id) n'appellent pas de réponse.
  const replies = messages.filter((m) => m && typeof m === "object" && m.id !== undefined && m.id !== null).map(handle);
  if (replies.length === 0) return new Response(null, { status: 202, headers: CORS });
  return json(Array.isArray(body) ? replies : replies[0]);
}

// Pas de flux SSE côté serveur : ce serveur ne fait que répondre aux requêtes.
export function GET() {
  return new Response("Method Not Allowed\n", { status: 405, headers: { Allow: "POST, OPTIONS", ...CORS } });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
