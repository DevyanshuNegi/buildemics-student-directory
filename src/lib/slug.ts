import { randomBytes } from "node:crypto";

export function makeSlug(base: string): string {
  const clean = base
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = randomBytes(2).toString("hex");
  return `${clean || "student"}-${suffix}`;
}
