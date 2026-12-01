import type { Profile } from "@prisma/client";
import { db } from "./db";
import { siteUrl } from "./site";
import {
  linkSchema,
  projectSchema,
  researchSchema,
  safeUrl,
  type LinkItem,
  type Project,
  type Research,
} from "./schemas";
import { z } from "zod";

/**
 * The ONLY shape that ever leaves the server for public consumption.
 * Every public surface (cards, profile page, JSON-LD, sitemap, llms.txt,
 * markdown, OG image) goes through toPublic(), so a hidden field is hidden
 * everywhere at once.
 */
export type PublicProfile = {
  slug: string;
  name: string;
  school: string; // "" when hidden
  grade: string; // "" when hidden
  headline: string;
  bio: string;
  skills: string[];
  subjects: string[];
  projects: Project[];
  research: Research[];
  links: LinkItem[];
  email: string; // "" unless the student opted in
  isResearcher: boolean;
  isSample: boolean;
  updatedAt: Date;
};

export function toPublic(p: Profile): PublicProfile {
  const projects = z.array(projectSchema).safeParse(p.projects);
  const research = z.array(researchSchema).safeParse(p.research);
  const links = z.array(linkSchema).safeParse(p.links);
  return {
    slug: p.slug,
    name: p.name,
    school: p.hideSchool ? "" : p.school,
    grade: p.hideGrade ? "" : p.grade,
    headline: p.headline,
    bio: p.bio,
    skills: p.skills,
    subjects: p.subjects,
    projects: (projects.success ? projects.data : []).map((x) => ({ ...x, url: safeUrl(x.url) })),
    research: research.success ? research.data : [],
    links: (links.success ? links.data : [])
      .map((l) => ({ ...l, url: safeUrl(l.url) }))
      .filter((l) => l.url),
    email: p.showEmail ? p.contactEmail : "",
    isResearcher: p.isResearcher,
    isSample: p.isSample,
    updatedAt: p.updatedAt,
  };
}

const PUBLIC_WHERE = { consent: true, published: true, name: { not: "" } } as const;

export async function listPublicProfiles(): Promise<PublicProfile[]> {
  const rows = await db.profile.findMany({
    where: PUBLIC_WHERE,
    orderBy: [{ isResearcher: "desc" }, { publishedAt: "desc" }],
  });
  return rows.map(toPublic);
}

export async function getPublicProfile(slug: string): Promise<PublicProfile | null> {
  const row = await db.profile.findFirst({ where: { slug, ...PUBLIC_WHERE } });
  return row ? toPublic(row) : null;
}

/* ---------- search ---------- */

// Small topic-expansion table so "climate" also finds "sustainability" etc.
// This is keyword search with topic expansion, not embeddings.
const TOPICS: string[][] = [
  ["climate", "environment", "sustainability", "carbon", "emissions", "ecology", "renewable", "solar"],
  ["ai", "machine learning", "ml", "neural", "deep learning", "nlp", "llm", "computer vision"],
  ["health", "medical", "medicine", "biology", "disease", "biotech", "genetics", "epidemiology"],
  ["space", "astronomy", "astrophysics", "physics", "satellite", "rocket", "orbit"],
  ["web", "frontend", "react", "javascript", "typescript", "app", "website"],
  ["data", "statistics", "analysis", "analytics", "visualization", "python"],
  ["chemistry", "materials", "polymer", "molecule", "battery"],
  ["robotics", "hardware", "arduino", "iot", "sensor", "embedded", "electronics"],
  ["economics", "finance", "policy", "social science", "psychology", "behavioral"],
  ["math", "mathematics", "algebra", "geometry", "cryptography", "number theory"],
];

function tokens(q: string): string[] {
  return q.toLowerCase().split(/[^a-z0-9+#.]+/).filter((t) => t.length > 1);
}

function expand(term: string): string[] {
  const out = new Set([term]);
  for (const group of TOPICS) {
    if (group.some((g) => g === term || g.includes(term) || term.includes(g))) {
      group.forEach((g) => out.add(g));
    }
  }
  return [...out];
}

function haystack(p: PublicProfile) {
  return {
    strong: [p.name, p.headline, ...p.skills, ...p.subjects].join(" ").toLowerCase(),
    weak: [
      p.bio,
      p.school,
      ...p.projects.flatMap((x) => [x.title, x.description]),
      ...p.research.flatMap((x) => [x.title, x.description]),
    ]
      .join(" ")
      .toLowerCase(),
  };
}

export type Filters = { q?: string; skill?: string; subject?: string; grade?: string; researcher?: boolean };

export function filterProfiles(all: PublicProfile[], f: Filters): PublicProfile[] {
  let list = all;
  if (f.skill) list = list.filter((p) => p.skills.some((s) => s.toLowerCase() === f.skill!.toLowerCase()));
  if (f.subject) list = list.filter((p) => p.subjects.some((s) => s.toLowerCase() === f.subject!.toLowerCase()));
  if (f.grade) list = list.filter((p) => p.grade.toLowerCase() === f.grade!.toLowerCase());
  if (f.researcher) list = list.filter((p) => p.isResearcher);

  const terms = tokens(f.q ?? "");
  if (!terms.length) return list;

  const scored = list
    .map((p) => {
      const h = haystack(p);
      let score = 0;
      for (const t of terms) {
        const variants = expand(t);
        let best = 0;
        for (const v of variants) {
          const exact = v === t;
          if (h.strong.includes(v)) best = Math.max(best, exact ? 5 : 3);
          else if (h.weak.includes(v)) best = Math.max(best, exact ? 2 : 1);
        }
        if (best === 0) return { p, score: 0 }; // every term must match something
        score += best;
      }
      return { p, score: score + (p.isResearcher ? 0.5 : 0) };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.map((x) => x.p);
}

export function facets(all: PublicProfile[]) {
  const count = (items: string[]) => {
    const m = new Map<string, number>();
    for (const i of items) m.set(i, (m.get(i) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  return {
    skills: count(all.flatMap((p) => p.skills)).slice(0, 14),
    subjects: count(all.flatMap((p) => p.subjects)).slice(0, 10),
    grades: count(all.map((p) => p.grade).filter(Boolean)),
  };
}

/* ---------- AI-readable renderings ---------- */

export function profileUrl(slug: string) {
  return `${siteUrl()}/students/${slug}`;
}

export function profileJsonLd(p: PublicProfile) {
  const url = profileUrl(p.slug);
  const person: Record<string, unknown> = {
    "@type": "Person",
    "@id": `${url}#person`,
    name: p.name,
    url,
    description: p.bio || p.headline,
    jobTitle: p.headline || undefined,
    knowsAbout: [...p.skills, ...p.subjects],
    sameAs: p.links.map((l) => l.url),
    image: `${url}/opengraph-image`,
    email: p.email ? `mailto:${p.email}` : undefined,
    alumniOf: p.school ? { "@type": "EducationalOrganization", name: p.school } : undefined,
    memberOf: p.isResearcher
      ? { "@type": "Organization", name: "Buildemics", url: siteUrl() }
      : undefined,
    hasOccupation: p.isResearcher
      ? { "@type": "Occupation", name: "Buildemics Researcher" }
      : undefined,
  };
  const works = [
    ...p.research.map((r) => ({
      "@type": "ResearchProject",
      name: r.title,
      description: r.description,
    })),
    ...p.projects.map((x) => ({
      "@type": "CreativeWork",
      name: x.title,
      description: x.description,
      url: x.url || undefined,
    })),
  ];
  if (works.length) person.subjectOf = works;
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": url,
    url,
    dateModified: p.updatedAt.toISOString(),
    isPartOf: { "@type": "WebSite", name: "Buildemics Student Directory", url: siteUrl() },
    mainEntity: person,
  };
}

export function profileMarkdown(p: PublicProfile): string {
  const lines: string[] = [];
  lines.push(`# ${p.name}${p.isResearcher ? " (Buildemics Researcher)" : ""}`);
  if (p.headline) lines.push(`\n_${p.headline}_`);
  const meta = [p.grade && `Grade: ${p.grade}`, p.school && `School: ${p.school}`].filter(Boolean);
  if (meta.length) lines.push(`\n${meta.join(" · ")}`);
  if (p.bio) lines.push(`\n${p.bio}`);
  if (p.subjects.length) lines.push(`\n**Subjects:** ${p.subjects.join(", ")}`);
  if (p.skills.length) lines.push(`\n**Skills:** ${p.skills.join(", ")}`);
  if (p.research.length) {
    lines.push("\n## Research");
    for (const r of p.research) lines.push(`- **${r.title}**${r.role ? ` (${r.role})` : ""}: ${r.description}`);
  }
  if (p.projects.length) {
    lines.push("\n## Projects");
    for (const x of p.projects)
      lines.push(`- **${x.title}**: ${x.description}${x.url ? ` — ${x.url}` : ""}`);
  }
  if (p.links.length) {
    lines.push("\n## Links");
    for (const l of p.links) lines.push(`- [${l.label}](${l.url})`);
  }
  if (p.email) lines.push(`\nContact: ${p.email}`);
  lines.push(`\nSource: ${profileUrl(p.slug)}`);
  return lines.join("\n") + "\n";
}
