import type { Profile } from "@prisma/client";
import { db } from "./db";
import { cosineSimilarity, embedText, hasEmbeddingKey, profileEmbeddingText } from "./embeddings";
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

const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "build", "built", "by", "did", "do",
  "does", "doing", "done", "find", "for", "from", "had", "has", "have", "in",
  "interested", "into", "is", "it", "made", "make", "me", "of", "on", "or",
  "researching", "show", "student", "students", "studying", "that", "the",
  "their", "them", "they", "this", "to", "used", "using", "was", "were",
  "what", "which", "who", "with", "work", "worked", "working",
]);

// Topic-expansion fallback when embeddings are unavailable or for short keywords.
const TOPICS: string[][] = [
  ["climate", "environment", "sustainability", "carbon", "emissions", "ecology", "renewable", "solar", "heat", "water"],
  ["ai", "machine learning", "ml", "neural", "deep learning", "nlp", "llm", "computer vision", "classifier"],
  ["health", "medical", "medicine", "biology", "disease", "biotech", "genetics", "epidemiology", "microbe", "microbiome"],
  ["space", "astronomy", "astrophysics", "physics", "satellite", "rocket", "orbit", "exoplanet", "telescope"],
  ["web", "frontend", "react", "javascript", "typescript", "app", "website", "accessibility"],
  ["data", "statistics", "analysis", "analytics", "visualization", "python"],
  ["chemistry", "materials", "polymer", "molecule", "battery", "biochemistry", "purification"],
  ["robotics", "hardware", "arduino", "iot", "sensor", "embedded", "electronics", "rover"],
  ["economics", "finance", "policy", "social science", "psychology", "behavioral", "behavioural"],
  ["math", "mathematics", "algebra", "geometry", "cryptography", "number theory", "olympiad"],
];

function tokens(q: string): string[] {
  const raw = q.toLowerCase().split(/[^a-z0-9+#.]+/).filter((t) => t.length > 1);
  const meaningful = raw.filter((t) => !STOPWORDS.has(t));
  return meaningful.length ? meaningful : raw;
}

function expand(term: string): string[] {
  const out = new Set([term]);
  for (const group of TOPICS) {
    if (
      group.some((g) => {
        if (g === term || g.split(/\s+/).includes(term)) return true;
        return term.length >= 4 && g.length >= 4 && (g.startsWith(term) || term.startsWith(g));
      })
    ) {
      group.forEach((g) => out.add(g));
    }
  }
  return [...out];
}

function haystack(p: PublicProfile) {
  return {
    strong: [
      p.name,
      p.headline,
      ...p.skills,
      ...p.subjects,
      p.research.length ? "research" : "",
      p.projects.length ? "project projects" : "",
    ]
      .join(" ")
      .toLowerCase(),
    weak: [
      p.bio,
      p.school,
      p.grade,
      ...p.projects.flatMap((x) => [x.title, x.description]),
      ...p.research.flatMap((x) => [x.title, x.role, x.description]),
    ]
      .join(" ")
      .toLowerCase(),
  };
}

export type Filters = {
  q?: string;
  skill?: string;
  subject?: string;
  grade?: string;
  researcher?: boolean;
  hasProjects?: boolean;
};

function applyFacetFilters(all: PublicProfile[], f: Filters): PublicProfile[] {
  let list = all;
  if (f.skill) list = list.filter((p) => p.skills.some((s) => s.toLowerCase() === f.skill!.toLowerCase()));
  if (f.subject) list = list.filter((p) => p.subjects.some((s) => s.toLowerCase() === f.subject!.toLowerCase()));
  if (f.grade) list = list.filter((p) => p.grade.toLowerCase() === f.grade!.toLowerCase());
  if (f.researcher) list = list.filter((p) => p.isResearcher);
  if (f.hasProjects) list = list.filter((p) => p.projects.length > 0);
  return list;
}

function hasTerm(text: string, term: string): boolean {
  if (term.length <= 3 && /^[a-z0-9]+$/i.test(term)) {
    return new RegExp(`(?:^|[^a-z0-9])${term}(?:$|[^a-z0-9])`).test(text);
  }
  return text.includes(term);
}

function lexicalScore(p: PublicProfile, terms: string[]): { score: number; matched: number } {
  const h = haystack(p);
  let score = 0;
  let matched = 0;
  for (const t of terms) {
    const variants = expand(t);
    let best = 0;
    for (const v of variants) {
      const exact = v === t;
      if (hasTerm(h.strong, v)) best = Math.max(best, exact ? 5 : 3);
      else if (hasTerm(h.weak, v)) best = Math.max(best, exact ? 2.5 : 1);
    }
    if (best > 0) {
      matched += 1;
      score += best;
    }
  }
  if (matched === terms.length && terms.length > 1) score += 6;
  return { score, matched };
}

export function filterProfiles(all: PublicProfile[], f: Filters): PublicProfile[] {
  const list = applyFacetFilters(all, f);
  const terms = tokens(f.q ?? "");
  if (!terms.length) return list;

  const minMatched = terms.length <= 2 ? terms.length : Math.ceil(terms.length / 2);
  return list
    .map((p) => {
      const { score, matched } = lexicalScore(p, terms);
      return { p, score: matched >= minMatched ? score + (p.isResearcher ? 0.5 : 0) : 0 };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.p);
}

/**
 * Hybrid semantic + lexical directory search. Uses Gemini embeddings when
 * GEMINI_API_KEY is configured and gracefully falls back to topic-expanded
 * lexical search otherwise.
 */
export async function searchDirectory(f: Filters): Promise<{ all: PublicProfile[]; list: PublicProfile[]; semantic: boolean }> {
  const rows = await db.profile.findMany({
    where: PUBLIC_WHERE,
    orderBy: [{ isResearcher: "desc" }, { publishedAt: "desc" }],
  });
  const pairs = rows.map((row) => ({ row, pub: toPublic(row) }));
  const all = pairs.map((x) => x.pub);
  const filteredPairs = applyFacetFilters(all, f);
  const q = (f.q ?? "").trim();

  if (!q) return { all, list: filteredPairs, semantic: false };

  const terms = tokens(q);
  const allowedSlugs = new Set(filteredPairs.map((p) => p.slug));
  const candidatePairs = pairs.filter((x) => allowedSlugs.has(x.pub.slug));

  if (hasEmbeddingKey() && candidatePairs.length > 0) {
    const missing = candidatePairs.filter((x) => x.row.embedding.length === 0).slice(0, 12);
    if (missing.length > 0) {
      await Promise.all(
        missing.map(async (item) => {
          const vec = await embedText(profileEmbeddingText(item.pub), "RETRIEVAL_DOCUMENT");
          if (vec) {
            item.row.embedding = vec;
            await db.profile.update({ where: { id: item.row.id }, data: { embedding: vec } }).catch(() => {});
          }
        }),
      );
    }

    const queryVec = await embedText(q, "RETRIEVAL_QUERY");
    if (queryVec) {
      const scored = candidatePairs
        .map(({ row, pub }) => {
          const lex = terms.length ? lexicalScore(pub, terms) : { score: 0, matched: 0 };
          const sim = row.embedding.length ? cosineSimilarity(queryVec, row.embedding) : 0;
          const semScore = sim >= 0.67 ? (sim - 0.65) * 40 : 0;
          const total = lex.score + semScore;
          return {
            pub,
            total: total > 0 ? total + (pub.isResearcher ? 0.5 : 0) : 0,
          };
        })
        .filter((x) => x.total > 0)
        .sort((a, b) => b.total - a.total)
        .map((x) => x.pub);

      return { all, list: scored, semantic: true };
    }
  }

  return { all, list: filterProfiles(all, f), semantic: false };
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
    mainEntityOfPage: url,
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
