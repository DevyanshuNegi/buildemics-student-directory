import { listPublicProfiles, profileMarkdown } from "@/lib/public";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET() {
  const profiles = await listPublicProfiles();
  const body =
    `# ${SITE_NAME}\n\n> ${SITE_DESCRIPTION}\n\n` +
    (profiles.length ? profiles.map(profileMarkdown).join("\n---\n\n") : "(no public profiles yet)\n");
  return new Response(body, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
