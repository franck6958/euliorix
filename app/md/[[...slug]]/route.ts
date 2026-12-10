// Version Markdown des pages. On y arrive par le proxy (en-tête « Accept: text/markdown » ou adresse en « .md »).
import { isMarkdownPage, MARKDOWN_PAGES, pageMarkdown } from "@/lib/markdown";
import { site } from "@/lib/data";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return MARKDOWN_PAGES.map((p) => ({ slug: p === "/" ? [] : p.slice(1).split("/") }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params;
  const page = "/" + (slug ?? []).join("/");
  if (!isMarkdownPage(page)) return new Response("Not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const body = pageMarkdown(page);
  return new Response(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      Vary: "Accept",
      Link: `<${site.url}${page === "/" ? "/" : page}>; rel="canonical"; type="text/html"`,
      "X-Markdown-Tokens": String(Math.ceil(body.length / 4)),
    },
  });
}
