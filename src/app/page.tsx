import Link from "next/link";
import type { Metadata } from "next";
import { ProfileCard } from "@/components/ProfileCard";
import { facets, profileUrl, searchDirectory, type Filters } from "@/lib/public";
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.slice(0, 100) ?? "";

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const sp = await searchParams;
  const filtered = Boolean(
    one(sp.q) || one(sp.skill) || one(sp.subject) || one(sp.grade) || one(sp.researcher) || one(sp.projects),
  );
  return {
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    alternates: { canonical: siteUrl() },
    // Filtered views are for people; keep crawlers on the canonical directory + profile pages.
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

function buildFilterHref(current: Filters, patch: Partial<Filters>): string {
  const next: Filters = { ...current, ...patch };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.researcher) params.set("researcher", "1");
  if (next.hasProjects) params.set("projects", "1");
  if (next.grade) params.set("grade", next.grade);
  if (next.subject) params.set("subject", next.subject);
  if (next.skill) params.set("skill", next.skill);
  const qs = params.toString();
  return qs ? `/?${qs}` : "/";
}

export default async function DirectoryPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const f: Filters = {
    q: one(sp.q),
    skill: one(sp.skill),
    subject: one(sp.subject),
    grade: one(sp.grade),
    researcher: one(sp.researcher) === "1",
    hasProjects: one(sp.projects) === "1",
  };
  const { all, list } = await searchDirectory(f);
  const fc = facets(all);
  const active = Boolean(f.q || f.skill || f.subject || f.grade || f.researcher || f.hasProjects);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: siteUrl(),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: all.length,
      itemListElement: all.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: profileUrl(p.slug),
        name: p.name,
      })),
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="bg-gradient-to-br from-deep to-spark text-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-lilac">Buildemics Student Directory</p>
          <h1 className="max-w-2xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
            Students doing real research and building real things.
          </h1>
          <p className="mt-4 max-w-xl text-base text-white/80">
            Browse profiles of school students mentored by PhD researchers. Every profile is published by the student
            with their consent.
          </p>
          <form action="/" className="mt-8 flex max-w-2xl flex-col gap-2 sm:flex-row" role="search">
            {f.researcher && <input type="hidden" name="researcher" value="1" />}
            {f.hasProjects && <input type="hidden" name="projects" value="1" />}
            {f.grade && <input type="hidden" name="grade" value={f.grade} />}
            {f.subject && <input type="hidden" name="subject" value={f.subject} />}
            {f.skill && <input type="hidden" name="skill" value={f.skill} />}
            <input
              name="q"
              defaultValue={f.q}
              placeholder="Try “students who did climate research”, “python”, “robotics”…"
              className="input !rounded-full !border-transparent !py-3 !pl-5"
              aria-label="Search students"
            />
            <button className="btn rounded-full bg-ink px-6 py-3 text-white hover:bg-black">Search</button>
          </form>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="-mx-4 mb-6 flex items-center gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          <Link
            href={buildFilterHref(f, { researcher: !f.researcher })}
            className={`chip ${f.researcher ? "!bg-spark !text-white" : ""}`}
          >
            ★ Buildemics Researchers
          </Link>
          <Link
            href={buildFilterHref(f, { hasProjects: !f.hasProjects })}
            className={`chip ${f.hasProjects ? "!bg-spark !text-white" : ""}`}
          >
            Has projects
          </Link>
          {fc.grades.map(([g]) => (
            <Link
              key={g}
              href={buildFilterHref(f, { grade: f.grade === g ? "" : g })}
              className={`chip ${f.grade === g ? "!bg-spark !text-white" : ""}`}
            >
              {g}
            </Link>
          ))}
          <span className="mx-1 hidden h-4 w-px bg-ink/15 sm:block" />
          {fc.subjects.map(([s]) => (
            <Link
              key={s}
              href={buildFilterHref(f, { subject: f.subject === s ? "" : s })}
              className={`chip ${f.subject === s ? "!bg-spark !text-white" : ""}`}
            >
              {s}
            </Link>
          ))}
          {fc.skills.map(([s]) => (
            <Link
              key={s}
              href={buildFilterHref(f, { skill: f.skill === s ? "" : s })}
              className={`chip ${f.skill === s ? "!bg-spark !text-white" : ""}`}
            >
              {s}
            </Link>
          ))}
        </div>

        <div className="mb-4 flex items-center justify-between text-sm text-ink/60">
          <p aria-live="polite">
            {list.length} {list.length === 1 ? "student" : "students"}
            {active && " match your filters"}
          </p>
          {active && (
            <Link href="/" className="font-semibold text-spark hover:underline">
              Clear filters
            </Link>
          )}
        </div>

        {list.length === 0 ? (
          <div className="card p-10 text-center">
            <p className="font-semibold">{all.length === 0 ? "No profiles yet." : "No students match that search."}</p>
            <p className="mt-1 text-sm text-ink/60">
              {all.length === 0 ? "Be the first to publish a profile." : "Try a broader term or clear the filters."}
            </p>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p) => (
              <li key={p.slug}>
                <ProfileCard p={p} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
