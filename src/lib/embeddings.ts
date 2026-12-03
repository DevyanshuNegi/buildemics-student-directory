import type { PublicProfile } from "./public";

const CACHE_TTL_MS = 10 * 60 * 1000;
const queryCache = new Map<string, { vec: number[]; exp: number }>();

export function hasEmbeddingKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function profileEmbeddingText(p: PublicProfile): string {
  return [
    p.name,
    p.headline,
    p.grade,
    p.school,
    p.bio,
    p.subjects.length ? `Subjects: ${p.subjects.join(", ")}` : "",
    p.skills.length ? `Skills: ${p.skills.join(", ")}` : "",
    p.research.length
      ? `Research: ${p.research.map((r) => [r.title, r.role, r.description].filter(Boolean).join(" — ")).join("; ")}`
      : "",
    p.projects.length
      ? `Projects: ${p.projects.map((x) => [x.title, x.description].filter(Boolean).join(" — ")).join("; ")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 8000);
}

function l2Normalize(vec: number[]): number[] {
  let sum = 0;
  for (const x of vec) sum += x * x;
  const norm = Math.sqrt(sum);
  return norm > 0 ? vec.map((x) => x / norm) : vec;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i]! * b[i]!;
  return dot;
}

export async function embedText(
  text: string,
  taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY",
): Promise<number[] | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  const clean = text.trim();
  if (!key || !clean) return null;

  if (taskType === "RETRIEVAL_QUERY") {
    const cached = queryCache.get(clean.toLowerCase());
    if (cached && cached.exp > Date.now()) return cached.vec;
  }

  const model = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          model: `models/${model}`,
          content: { parts: [{ text: clean }] },
          taskType,
        }),
        signal: AbortSignal.timeout(4_000),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { embedding?: { values?: number[] } };
    const values = data.embedding?.values;
    if (!Array.isArray(values) || values.length === 0) return null;
    const vec = l2Normalize(values);

    if (taskType === "RETRIEVAL_QUERY") {
      if (queryCache.size > 100) {
        const firstKey = queryCache.keys().next().value;
        if (firstKey !== undefined) queryCache.delete(firstKey);
      }
      queryCache.set(clean.toLowerCase(), { vec, exp: Date.now() + CACHE_TTL_MS });
    }
    return vec;
  } catch {
    return null;
  }
}
