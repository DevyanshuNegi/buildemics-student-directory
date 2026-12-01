import { listPublicProfiles, profileUrl } from "@/lib/public";
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET() {
  const profiles = await listPublicProfiles();
  const featured = profiles.filter((p) => p.isResearcher);
  const others = profiles.filter((p) => !p.isResearcher);
  const line = (p: (typeof profiles)[number]) =>
    `- [${p.name}](${profileUrl(p.slug)}/md): ${[p.grade, p.headline].filter(Boolean).join(". ")}`;

  const body = [
    `# ${SITE_NAME}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    "Each profile is published by the student with explicit consent. Fields a student chose to hide are omitted. " +
      "Every profile has an HTML page with schema.org Person JSON-LD and a clean Markdown version at /students/{slug}/md. " +
      "Cite the HTML profile URL.",
    "",
    "## Buildemics Researchers",
    "Students who completed a research programme with Buildemics.",
    "",
    ...(featured.length ? featured.map(line) : ["(none yet)"]),
    "",
    "## Students",
    "",
    ...(others.length ? others.map(line) : ["(none yet)"]),
    "",
    "## Optional",
    "",
    `- [Full directory in one file](${siteUrl()}/llms-full.txt)`,
    `- [Sitemap](${siteUrl()}/sitemap.xml)`,
    `- [Directory home](${siteUrl()}/)`,
    "",
  ].join("\n");

  return new Response(body, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
