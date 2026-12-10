// Carte du serveur MCP (SEP-1649) : décrit le serveur /mcp pour que les assistants IA le trouvent et s'y connectent.
import { AGENT_TOOLS, EMPTY_INPUT_SCHEMA, MCP_SERVER } from "@/lib/agent-tools";
import { site } from "@/lib/data";

export const dynamic = "force-static";

export function GET() {
  const endpoint = `${site.url}/mcp`;
  const card = {
    $schema: "https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json",
    version: "1.0",
    protocolVersion: MCP_SERVER.protocolVersion,
    // Champs à plat repris de serverInfo, pour les lecteurs qui les attendent au premier niveau.
    name: MCP_SERVER.name,
    title: MCP_SERVER.title,
    serverVersion: MCP_SERVER.version,
    endpoint,
    serverInfo: { name: MCP_SERVER.name, title: MCP_SERVER.title, version: MCP_SERVER.version },
    description: MCP_SERVER.instructions,
    websiteUrl: site.url,
    iconUrl: `${site.url}/favicon-512.png`,
    transport: { type: "streamable-http", endpoint },
    remotes: [{ type: "streamable-http", url: endpoint }],
    capabilities: { tools: { listChanged: false } },
    authentication: { required: false, schemes: [] },
    instructions: MCP_SERVER.instructions,
    tools: AGENT_TOOLS.map((t) => ({
      name: t.name,
      title: t.title,
      description: t.description,
      inputSchema: EMPTY_INPUT_SCHEMA,
      annotations: { readOnlyHint: true },
    })),
  };
  return new Response(JSON.stringify(card, null, 2), {
    headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" },
  });
}
