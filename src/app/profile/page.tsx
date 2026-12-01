import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { makeSlug } from "@/lib/slug";
import { ProfileEditor, type EditorProfile } from "@/components/ProfileEditor";

export const metadata: Metadata = { title: "My profile", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const p =
    (await db.profile.findUnique({ where: { userId: user.id } })) ??
    (await db.profile.create({ data: { userId: user.id, slug: makeSlug(user.email.split("@")[0]) } }));

  const initial: EditorProfile = {
    slug: p.slug,
    name: p.name,
    school: p.school,
    grade: p.grade,
    headline: p.headline,
    bio: p.bio,
    skills: p.skills,
    subjects: p.subjects,
    projects: (p.projects as EditorProfile["projects"]) ?? [],
    research: (p.research as EditorProfile["research"]) ?? [],
    links: (p.links as EditorProfile["links"]) ?? [],
    consent: p.consent,
    published: p.published,
    isResearcher: p.isResearcher,
    hideSchool: p.hideSchool,
    hideGrade: p.hideGrade,
    showEmail: p.showEmail,
    contactEmail: p.contactEmail || user.email,
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight">My profile</h1>
      <p className="mt-1 text-sm text-ink/60">Signed in as {user.email}</p>
      <ProfileEditor initial={initial} />
    </div>
  );
}
