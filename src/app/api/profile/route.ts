import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { embedText, hasEmbeddingKey, profileEmbeddingText } from "@/lib/embeddings";
import { toPublic } from "@/lib/public";
import { cleanList, linkSchema, profileUpdateSchema, safeUrl } from "@/lib/schemas";
import { makeSlug } from "@/lib/slug";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const profile = await db.profile.findUnique({ where: { userId: user.id } });
  return NextResponse.json({ profile, email: user.email });
}

export async function PUT(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const parsed = profileUpdateSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  const d = parsed.data;

  const current =
    (await db.profile.findUnique({ where: { userId: user.id } })) ??
    (await db.profile.create({ data: { userId: user.id, slug: makeSlug(user.email.split("@")[0]) } }));

  // Publishing needs consent and a name. A profile is public only while consent AND published are both
  // true, so switching consent off hides it immediately and switching it back on restores it.
  const consent = d.consent ?? current.consent;
  const nextName = d.name ?? current.name;
  const published = d.publish ?? current.published;
  if (d.publish && !consent) {
    return NextResponse.json({ error: "Turn on consent before publishing." }, { status: 400 });
  }
  if (d.publish && !nextName.trim()) {
    return NextResponse.json({ error: "Add your name before publishing." }, { status: 400 });
  }

  const links = d.links
    ? d.links.map((l) => ({ label: l.label, url: safeUrl(l.url) })).filter((l) => l.url && linkSchema.safeParse(l).success)
    : undefined;

  const updated = await db.profile.update({
    where: { id: current.id },
    data: {
      ...(d.name !== undefined && { name: d.name }),
      ...(d.school !== undefined && { school: d.school }),
      ...(d.grade !== undefined && { grade: d.grade }),
      ...(d.headline !== undefined && { headline: d.headline }),
      ...(d.bio !== undefined && { bio: d.bio }),
      ...(d.skills && { skills: cleanList(d.skills) }),
      ...(d.subjects && { subjects: cleanList(d.subjects) }),
      ...(d.projects && { projects: d.projects.filter((p) => p.title.trim()) }),
      ...(d.research && { research: d.research.filter((r) => r.title.trim()) }),
      ...(links && { links }),
      ...(d.hideSchool !== undefined && { hideSchool: d.hideSchool }),
      ...(d.hideGrade !== undefined && { hideGrade: d.hideGrade }),
      ...(d.showEmail !== undefined && { showEmail: d.showEmail }),
      ...(d.contactEmail !== undefined && { contactEmail: d.contactEmail }),
      consent,
      published,
      publishedAt: published && !current.published ? new Date() : current.publishedAt,
    },
  });

  if (updated.consent && updated.published && updated.name.trim()) {
    const embedding = hasEmbeddingKey()
      ? (await embedText(profileEmbeddingText(toPublic(updated)), "RETRIEVAL_DOCUMENT")) ?? []
      : [];
    await db.profile.update({ where: { id: updated.id }, data: { embedding } });
  } else if (updated.embedding.length > 0) {
    await db.profile.update({ where: { id: updated.id }, data: { embedding: [] } });
  }

  return NextResponse.json({ profile: updated });
}
