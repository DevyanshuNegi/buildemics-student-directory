import type { MetadataRoute } from "next";
import { listPublicProfiles, profileUrl } from "@/lib/public";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const profiles = await listPublicProfiles();
  return [
    { url: siteUrl(), changeFrequency: "daily", priority: 1, lastModified: new Date() },
    ...profiles.map((p) => ({
      url: profileUrl(p.slug),
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: p.isResearcher ? 0.9 : 0.7,
    })),
  ];
}
