import { getPublicProfile, profileMarkdown } from "@/lib/public";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getPublicProfile(slug);
  if (!p) return new Response("Not found", { status: 404 });
  return new Response(profileMarkdown(p), {
    headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
