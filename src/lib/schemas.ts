import { z } from "zod";

const str = (max: number) => z.string().trim().max(max);

export const projectSchema = z.object({
  title: str(120),
  description: str(600).default(""),
  url: str(300).default(""),
});

export const researchSchema = z.object({
  title: str(160),
  description: str(600).default(""),
  role: str(100).default(""),
});

export const linkSchema = z.object({
  label: str(60),
  url: str(300),
});

export const cardSchema = z.object({
  name: str(100).default(""),
  school: str(150).default(""),
  grade: str(40).default(""),
  headline: str(140).default(""),
  bio: str(900).default(""),
  skills: z.array(str(40)).max(20).default([]),
  subjects: z.array(str(40)).max(8).default([]),
  projects: z.array(projectSchema).max(12).default([]),
  research: z.array(researchSchema).max(8).default([]),
  links: z.array(linkSchema).max(8).default([]),
});

// NOTE: deliberately not cardSchema.partial(): zod applies .default() to missing keys even under
// partial(), which would silently wipe a field (e.g. name) when only `consent` is sent.
export const profileUpdateSchema = z.object({
  name: str(100).optional(),
  school: str(150).optional(),
  grade: str(40).optional(),
  headline: str(140).optional(),
  bio: str(900).optional(),
  skills: z.array(str(40)).max(20).optional(),
  subjects: z.array(str(40)).max(8).optional(),
  projects: z.array(projectSchema).max(12).optional(),
  research: z.array(researchSchema).max(8).optional(),
  links: z.array(linkSchema).max(8).optional(),
}).extend({
  consent: z.boolean().optional(),
  publish: z.boolean().optional(),
  hideSchool: z.boolean().optional(),
  hideGrade: z.boolean().optional(),
  showEmail: z.boolean().optional(),
  contactEmail: str(150).optional(),
});

export type Card = z.infer<typeof cardSchema>;
export type Project = z.infer<typeof projectSchema>;
export type Research = z.infer<typeof researchSchema>;
export type LinkItem = z.infer<typeof linkSchema>;

/** Only http(s) URLs may become clickable links. */
export function safeUrl(u: string): string {
  try {
    const url = new URL(u.trim().startsWith("http") ? u.trim() : `https://${u.trim()}`);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

export function cleanList(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const s = raw.trim().replace(/\s+/g, " ");
    const k = s.toLowerCase();
    if (s && !seen.has(k)) {
      seen.add(k);
      out.push(s);
    }
  }
  return out;
}
