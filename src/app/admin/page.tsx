import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ResearcherToggle } from "@/components/ResearcherToggle";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user?.isAdmin) notFound();

  const rows = await db.profile.findMany({
    orderBy: [{ isResearcher: "desc" }, { updatedAt: "desc" }],
    include: { user: { select: { email: true } } },
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Admin</h1>
      <p className="mt-1 text-sm text-ink/60">
        Mark students who completed a Buildemics programme. They get the “Buildemics Researcher” badge and are shown first.
      </p>
      <ul className="mt-6 space-y-2">
        {rows.map((r) => (
          <li key={r.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="truncate font-semibold">{r.name || "(no name yet)"}</p>
              <p className="truncate text-xs text-ink/60">
                {r.user.email} · {r.consent && r.published ? "public" : "private"}
              </p>
            </div>
            <ResearcherToggle id={r.id} initial={r.isResearcher} />
          </li>
        ))}
      </ul>
    </div>
  );
}
