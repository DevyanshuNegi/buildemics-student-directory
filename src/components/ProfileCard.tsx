import Link from "next/link";
import type { PublicProfile } from "@/lib/public";

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

export function ResearcherBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-lilac to-spark px-2.5 py-1 text-[11px] font-semibold text-white ${className}`}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2z" />
      </svg>
      Buildemics Researcher
    </span>
  );
}

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  return (
    <div
      className="grid shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-lilac to-spark font-bold text-white"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      aria-hidden="true"
    >
      {initials(name)}
    </div>
  );
}

export function ProfileCard({ p }: { p: PublicProfile }) {
  const meta = [p.grade, p.school].filter(Boolean).join(" · ");
  const counts = [
    p.research.length > 0 ? `${p.research.length} research` : "",
    p.projects.length > 0 ? `${p.projects.length} ${p.projects.length === 1 ? "project" : "projects"}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <article
      className={`card group relative flex h-full flex-col gap-3 p-5 transition hover:-translate-y-0.5 hover:border-spark/40 hover:shadow-lg hover:shadow-spark/10 ${
        p.isResearcher ? "ring-1 ring-lilac/60" : ""
      }`}
    >
      <div className="flex items-start gap-3">
        <Avatar name={p.name} />
        <div className="min-w-0">
          <h3 className="truncate font-semibold leading-tight">
            <Link href={`/students/${p.slug}`} className="after:absolute after:inset-0 after:content-['']">
              {p.name}
            </Link>
          </h3>
          {meta && <p className="truncate text-xs text-ink/60">{meta}</p>}
        </div>
      </div>
      {(p.isResearcher || p.isSample) && (
        <div className="flex flex-wrap gap-1.5">
          {p.isResearcher && <ResearcherBadge />}
          {p.isSample && (
            <span className="rounded-full bg-ink/5 px-2 py-1 text-[11px] font-medium text-ink/60">Demo</span>
          )}
        </div>
      )}
      <p className="line-clamp-3 text-sm text-ink/80">{p.headline || p.bio}</p>
      <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
        {p.skills.slice(0, 5).map((s) => (
          <Link key={s} href={`/?skill=${encodeURIComponent(s)}`} className="chip relative z-10">
            {s}
          </Link>
        ))}
      </div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-ink/50">{counts}</span>
        <span className="font-semibold text-spark opacity-0 transition group-hover:opacity-100 max-sm:opacity-100">
          View profile →
        </span>
      </div>
    </article>
  );
}
