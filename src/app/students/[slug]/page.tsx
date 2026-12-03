import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Avatar, ResearcherBadge } from "@/components/ProfileCard";
import { ShareButton } from "@/components/ShareButton";
import { getPublicProfile, profileJsonLd, profileUrl } from "@/lib/public";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getPublicProfile(slug);
  if (!p) return { title: "Profile not found", robots: { index: false } };
  const description = p.bio || p.headline;
  return {
    title: p.name,
    description,
    alternates: {
      canonical: profileUrl(p.slug),
      types: { "text/markdown": `/students/${p.slug}/md` },
    },
    openGraph: { type: "profile", title: `${p.name} · Buildemics Student`, description, url: profileUrl(p.slug) },
    twitter: { card: "summary_large_image", title: p.name, description },
  };
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card p-6">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink/60">{title}</h2>
      {children}
    </section>
  );
}

export default async function StudentPage({ params }: Props) {
  const { slug } = await params;
  const p = await getPublicProfile(slug);
  if (!p) notFound();

  const meta = [p.grade, p.school].filter(Boolean).join(" · ");
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(profileJsonLd(p)).replace(/</g, "\\u003c") }}
      />
      <Link href="/" className="text-sm font-medium text-spark hover:underline">
        ← All students
      </Link>

      <article className="mt-4 space-y-4">
        <header className={`card p-6 ${p.isResearcher ? "bg-lavender ring-1 ring-lilac/60" : ""}`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <Avatar name={p.name} size={72} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">{p.name}</h1>
                {p.isResearcher && <ResearcherBadge />}
                {p.isSample && <span className="rounded-full bg-ink/5 px-2 py-1 text-[11px] font-medium text-ink/60">Demo profile</span>}
              </div>
              {meta && <p className="mt-0.5 text-sm text-ink/60">{meta}</p>}
              {p.headline && <p className="mt-2 text-base text-ink/80">{p.headline}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/students/${p.slug}/md`} className="btn-ghost !py-1.5 text-xs">
                Markdown
              </Link>
              <ShareButton title={`${p.name} · Buildemics Student`} url={profileUrl(p.slug)} />
            </div>
          </div>
          {p.bio && <p className="mt-4 text-sm leading-relaxed text-ink/80">{p.bio}</p>}
          {p.subjects.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {p.subjects.map((s) => (
                <Link key={s} href={`/?subject=${encodeURIComponent(s)}`} className="chip">
                  {s}
                </Link>
              ))}
            </div>
          )}
        </header>

        {p.skills.length > 0 && (
          <Section title="Skills">
            <div className="flex flex-wrap gap-1.5">
              {p.skills.map((s) => (
                <Link key={s} href={`/?skill=${encodeURIComponent(s)}`} className="chip">
                  {s}
                </Link>
              ))}
            </div>
          </Section>
        )}

        {p.research.length > 0 && (
          <Section title="Research">
            <ul className="space-y-4">
              {p.research.map((r, i) => (
                <li key={i}>
                  <h3 className="font-semibold">{r.title}</h3>
                  {r.role && <p className="text-xs text-ink/60">{r.role}</p>}
                  {r.description && <p className="mt-1 text-sm text-ink/80">{r.description}</p>}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {p.projects.length > 0 && (
          <Section title="Projects">
            <ul className="space-y-4">
              {p.projects.map((x, i) => (
                <li key={i}>
                  <h3 className="font-semibold">
                    {x.url ? (
                      <a href={x.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="text-spark hover:underline">
                        {x.title} ↗
                      </a>
                    ) : (
                      x.title
                    )}
                  </h3>
                  {x.description && <p className="mt-1 text-sm text-ink/80">{x.description}</p>}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {(p.links.length > 0 || p.email) && (
          <Section title="Links">
            <ul className="flex flex-wrap gap-2">
              {p.links.map((l) => (
                <li key={l.url}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="btn-ghost !py-1.5">
                    {l.label} ↗
                  </a>
                </li>
              ))}
              {p.email && (
                <li>
                  <a href={`mailto:${p.email}`} className="btn-ghost !py-1.5">
                    {p.email}
                  </a>
                </li>
              )}
            </ul>
          </Section>
        )}
      </article>
    </div>
  );
}
