// Sert la version Markdown d'une page aux assistants IA qui la demandent :
//  - en-tête « Accept: text/markdown » sur l'adresse normale (ex. GET / avec Accept: text/markdown) ;
//  - ou adresse en « .md » (ex. /offres.md, /index.md pour l'accueil).
// Les navigateurs n'envoient jamais « text/markdown » : les visiteurs reçoivent toujours le HTML.
import { NextResponse, type NextRequest } from "next/server";

// Liste recopiée de lib/markdown.ts (le proxy ne doit pas dépendre des modules de l'application).
const PAGES = new Set(["/", "/services", "/offres", "/realisations", "/a-propos", "/contact"]);

const wantsMarkdown = (accept: string | null) =>
  !!accept &&
  accept.split(",").some((part) => {
    const [type, ...params] = part.trim().toLowerCase().split(";");
    const q = params.find((p) => p.trim().startsWith("q="));
    return type.trim() === "text/markdown" && (!q || Number(q.trim().slice(2)) > 0);
  });

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  let page: string | null = null;
  if (pathname.endsWith(".md")) {
    const base = pathname === "/index.md" ? "/" : pathname.slice(0, -3);
    if (PAGES.has(base)) page = base;
  } else if (PAGES.has(pathname) && wantsMarkdown(request.headers.get("accept"))) {
    page = pathname;
  }

  if (page) {
    const url = request.nextUrl.clone();
    url.pathname = page === "/" ? "/md" : `/md${page}`;
    url.search = "";
    return NextResponse.rewrite(url);
  }

  // Même adresse, deux formats : les caches doivent tenir compte de l'en-tête Accept.
  const res = NextResponse.next();
  res.headers.append("Vary", "Accept");
  return res;
}

export const config = {
  matcher: ["/", "/services", "/offres", "/realisations", "/a-propos", "/contact", "/:page(index|services|offres|realisations|a-propos|contact).md"],
};
