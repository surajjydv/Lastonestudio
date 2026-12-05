import { readFile } from "node:fs/promises";
import path from "node:path";
import { notFound } from "next/navigation";

const LEGACY_PAGES = new Set([
  "about.html",
  "academy.html",
  "client-portal.html",
  "commercial-production.html",
  "digital-creative.html",
  "film-production.html",
  "index.html",
  "internships.html",
  "login.html",
  "photography-videography.html",
  "portfolio.html",
  "post-production.html",
  "start-project.html",
  "student-portal.html",
  "studio-pm.html"
]);

export type LegacyPageData = {
  html: string;
  bodyClass: string;
  stylesheets: string[];
  scripts: Array<{ src: string; type: "module" | "text/javascript" }>;
  title: string;
  description: string;
};

async function loadSource(filename: string): Promise<string> {
  if (!LEGACY_PAGES.has(filename)) notFound();
  const sourcePath = path.join(process.cwd(), "public", "legacy-pages", filename);
  try {
    return await readFile(sourcePath, "utf8");
  } catch {
    notFound();
  }
}

function extractDocument(source: string): LegacyPageData {
  const title = source.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "LAST ONE STUDIO";
  const description =
    source.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["'][^>]*>/i)?.[1]?.trim() ?? "";
  const bodyMatch = source.match(/<body\b([^>]*)>([\s\S]*?)<\/body>/i);
  if (!bodyMatch) notFound();

  const bodyClass = bodyMatch[1].match(/\bclass=["']([^"']*)["']/i)?.[1] ?? "";
  let html = bodyMatch[2].replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  if (/<\/nav>/i.test(html)) {
    html = html.replace(/<\/nav>/i, '<a href="/learning">AI Learning Workspace</a></nav>');
  }

  const stylesheets = [...source.matchAll(/<link\b([^>]*\brel=["']stylesheet["'][^>]*)>/gi)]
    .map((match) => match[1].match(/\bhref=["']([^"']+)["']/i)?.[1])
    .filter((href): href is string =>
      Boolean(href && (href.startsWith("css/") || href.startsWith("https://fonts.googleapis.com/")))
    )
    .map((href) => href.startsWith("css/") ? `/${href}` : href);

  const scripts = [...bodyMatch[2].matchAll(/<script\b([^>]*)>\s*<\/script>/gi)]
    .map((match) => {
      const attributes = match[1];
      const src = attributes.match(/\bsrc=["']([^"']+)["']/i)?.[1];
      if (!src || !/^js\/[a-z0-9-]+\.js$/i.test(src)) return null;
      return {
        src: `/${src}`,
        type: /\btype=["']module["']/i.test(attributes) ? "module" as const : "text/javascript" as const
      };
    })
    .filter((script): script is NonNullable<typeof script> => script !== null);

  return { html, bodyClass, stylesheets, scripts, title, description };
}

export async function loadLegacyPage(filename: string): Promise<LegacyPageData> {
  return extractDocument(await loadSource(filename));
}

export async function loadLegacyMetadata(filename: string): Promise<Pick<LegacyPageData, "title" | "description">> {
  const source = await loadSource(filename);
  return {
    title: source.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "LAST ONE STUDIO",
    description:
      source.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["'][^>]*>/i)?.[1]?.trim() ?? ""
  };
}
