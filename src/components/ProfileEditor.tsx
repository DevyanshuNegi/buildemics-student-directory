"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ProfileCard } from "./ProfileCard";
import type { LinkItem, Project, Research } from "@/lib/schemas";

export type EditorProfile = {
  slug: string;
  name: string;
  school: string;
  grade: string;
  headline: string;
  bio: string;
  skills: string[];
  subjects: string[];
  projects: Project[];
  research: Research[];
  links: LinkItem[];
  consent: boolean;
  published: boolean;
  isResearcher: boolean;
  hideSchool: boolean;
  hideGrade: boolean;
  showEmail: boolean;
  contactEmail: string;
};

const csv = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-semibold">{label}</p>
        {description && <p className="mt-0.5 text-xs text-ink/60">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${checked ? "bg-spark" : "bg-ink/20"}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </div>
  );
}

export function ProfileEditor({ initial }: { initial: EditorProfile }) {
  const [p, setP] = useState<EditorProfile>(initial);
  const [skillsText, setSkillsText] = useState(initial.skills.join(", "));
  const [subjectsText, setSubjectsText] = useState(initial.subjects.join(", "));
  const [notice, setNotice] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState<"" | "generate" | "save" | "consent">("");
  const [dirty, setDirty] = useState(false);
  const [projectsText, setProjectsText] = useState("");
  const [projectFileNames, setProjectFileNames] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const projectFilesRef = useRef<HTMLInputElement>(null);

  const isPublic = p.consent && p.published;
  const set = <K extends keyof EditorProfile>(k: K, v: EditorProfile[K]) => {
    setP((prev) => ({ ...prev, [k]: v }));
    setDirty(true);
  };

  function payload() {
    return {
      name: p.name,
      school: p.school,
      grade: p.grade,
      headline: p.headline,
      bio: p.bio,
      skills: csv(skillsText),
      subjects: csv(subjectsText),
      projects: p.projects,
      research: p.research,
      links: p.links,
      hideSchool: p.hideSchool,
      hideGrade: p.hideGrade,
      showEmail: p.showEmail,
      contactEmail: p.contactEmail,
    };
  }

  async function put(body: Record<string, unknown>) {
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Could not save");
    return data.profile as { consent: boolean; published: boolean };
  }

  async function toggleConsent(v: boolean) {
    setBusy("consent");
    setNotice(null);
    try {
      const saved = await put({ consent: v });
      setP((prev) => ({ ...prev, consent: saved.consent, published: saved.published }));
      setNotice({
        kind: "ok",
        text: v
          ? p.published
            ? "Consent given. Your profile is now public."
            : "Consent given. Build and publish your card below to appear in the directory."
          : "Consent withdrawn. Your profile is no longer public.",
      });
    } catch (e) {
      setNotice({ kind: "err", text: (e as Error).message });
    } finally {
      setBusy("");
    }
  }

  async function generate() {
    const file = fileRef.current?.files?.[0];
    const projectFiles = Array.from(projectFilesRef.current?.files ?? []);
    if (!file && projectFiles.length === 0 && !projectsText.trim() && !notes.trim()) {
      setNotice({ kind: "err", text: "Upload a resume PDF, project file, or describe at least one project." });
      return;
    }
    setBusy("generate");
    setNotice(null);
    try {
      const form = new FormData();
      if (file) form.set("resume", file);
      for (const pf of projectFiles) form.append("projectFiles", pf);
      form.set("projects", projectsText);
      form.set("notes", notes);
      const res = await fetch("/api/profile/generate", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Generation failed");
      const c = data.card;
      setP((prev) => ({
        ...prev,
        name: c.name || prev.name,
        school: c.school,
        grade: c.grade,
        headline: c.headline,
        bio: c.bio,
        skills: c.skills,
        subjects: c.subjects,
        projects: c.projects,
        research: c.research,
        links: c.links,
      }));
      setSkillsText(c.skills.join(", "));
      setSubjectsText(c.subjects.join(", "));
      setDirty(true);
      setNotice({
        kind: data.warning ? "warn" : "ok",
        text: data.warning ?? "Card generated. Review every field below, fix anything wrong, then publish.",
      });
    } catch (e) {
      setNotice({ kind: "err", text: (e as Error).message });
    } finally {
      setBusy("");
    }
  }

  async function save(publish?: boolean) {
    setBusy("save");
    setNotice(null);
    try {
      const saved = await put({ ...payload(), ...(publish !== undefined && { publish }) });
      setP((prev) => ({ ...prev, consent: saved.consent, published: saved.published }));
      setDirty(false);
      setNotice({
        kind: "ok",
        text:
          publish === true
            ? "Published. Your card is live in the directory."
            : publish === false
              ? "Unpublished. Your card is hidden."
              : "Draft saved.",
      });
    } catch (e) {
      setNotice({ kind: "err", text: (e as Error).message });
    } finally {
      setBusy("");
    }
  }

  const preview = {
    slug: p.slug,
    name: p.name || "Your name",
    school: p.hideSchool ? "" : p.school,
    grade: p.hideGrade ? "" : p.grade,
    headline: p.headline,
    bio: p.bio,
    skills: csv(skillsText),
    subjects: csv(subjectsText),
    projects: p.projects,
    research: p.research,
    links: p.links,
    email: "",
    isResearcher: p.isResearcher,
    isSample: false,
    updatedAt: new Date(),
  };

  return (
    <div className="mt-6 space-y-6">
      {notice && (
        <p
          role="status"
          className={`rounded-xl px-4 py-3 text-sm ${
            notice.kind === "ok" ? "bg-emerald-50 text-emerald-800" : notice.kind === "warn" ? "bg-amber-50 text-amber-900" : "bg-red-50 text-red-700"
          }`}
        >
          {notice.text}
        </p>
      )}

      {/* 1. Consent */}
      <section className="card space-y-3 p-6">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-spark">Step 1 · Consent</h2>
        <Toggle
          checked={p.consent}
          disabled={busy === "consent"}
          onChange={toggleConsent}
          label="Show my profile in the Buildemics public directory."
          description="Nothing is public without this. Anyone on the internet, including search engines and AI assistants, can read a published profile. You can turn this off at any time and your profile disappears immediately."
        />
        <p className="text-sm">
          Status:{" "}
          {isPublic ? (
            <>
              <strong className="text-emerald-700">Public</strong> at{" "}
              <Link className="font-semibold text-spark hover:underline" href={`/students/${p.slug}`}>
                /students/{p.slug}
              </Link>
            </>
          ) : (
            <strong className="text-ink/70">
              Private{p.consent ? " (consent given, card not published yet)" : p.published ? " (consent is off)" : ""}
            </strong>
          )}
        </p>
      </section>

      {/* 2. Upload */}
      <section className="card space-y-4 p-6">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-spark">Step 2 · Upload</h2>
        <div>
          <label className="label" htmlFor="resume">Resume (PDF, max 4 MB)</label>
          <input id="resume" ref={fileRef} type="file" accept="application/pdf,.pdf" className="input file:mr-3 file:rounded-full file:border-0 file:bg-lavender file:px-3 file:py-1 file:text-sm file:font-semibold file:text-spark" />
          <p className="mt-1 text-xs text-ink/50">We read the text to build your card and do not store the file.</p>
        </div>
        <div>
          <label className="label" htmlFor="projects">Projects (links or short descriptions)</label>
          <textarea
            id="projects"
            rows={4}
            value={projectsText}
            onChange={(e) => setProjectsText(e.target.value)}
            placeholder={"Weather station with Arduino\nLogs temperature every minute. https://github.com/you/weather\n\nAnother project title\nOne or two lines about it."}
            className="input"
          />
          <p className="mt-1 text-xs text-ink/50">One project per paragraph: title on the first line, then details and links.</p>
        </div>
        <div>
          <label className="label" htmlFor="project-files">Project files (optional — PDF, TXT, or Markdown, up to 3)</label>
          <input
            id="project-files"
            ref={projectFilesRef}
            type="file"
            multiple
            accept=".pdf,.txt,.md,.markdown,.csv,application/pdf,text/plain,text/markdown"
            onChange={(e) => setProjectFileNames(Array.from(e.target.files ?? []).map((f) => f.name))}
            className="input file:mr-3 file:rounded-full file:border-0 file:bg-lavender file:px-3 file:py-1 file:text-sm file:font-semibold file:text-spark"
          />
          {projectFileNames.length > 0 && (
            <p className="mt-1 text-xs text-ink/70">Selected: {projectFileNames.join(", ")}</p>
          )}
        </div>
        <div>
          <label className="label" htmlFor="notes">Anything else? (optional)</label>
          <textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Grade, school, research interests, mentors…" className="input" />
        </div>
        <button onClick={generate} disabled={busy === "generate"} className="btn-primary">
          {busy === "generate" ? "Reading your files…" : "✨ Build my card with AI"}
        </button>
      </section>

      {/* 3. Review */}
      <section className="card space-y-4 p-6">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-spark">Step 3 · Review and edit</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="f-name">Name</label>
            <input id="f-name" className="input" value={p.name} onChange={(e) => set("name", e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="f-grade">Grade</label>
            <input id="f-grade" className="input" value={p.grade} onChange={(e) => set("grade", e.target.value)} placeholder="Grade 11" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="f-school">School</label>
            <input id="f-school" className="input" value={p.school} onChange={(e) => set("school", e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="f-headline">Headline</label>
            <input id="f-headline" className="input" maxLength={140} value={p.headline} onChange={(e) => set("headline", e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="f-bio">Bio</label>
            <textarea id="f-bio" rows={3} maxLength={900} className="input" value={p.bio} onChange={(e) => set("bio", e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="f-skills">Skills (comma separated)</label>
            <input id="f-skills" className="input" value={skillsText} onChange={(e) => { setSkillsText(e.target.value); setDirty(true); }} />
          </div>
          <div>
            <label className="label" htmlFor="f-subjects">Subjects (comma separated)</label>
            <input id="f-subjects" className="input" value={subjectsText} onChange={(e) => { setSubjectsText(e.target.value); setDirty(true); }} />
          </div>
        </div>

        <ListEditor
          title="Research"
          items={p.research}
          onChange={(v) => set("research", v)}
          blank={{ title: "", description: "", role: "" }}
          fields={[
            { key: "title", label: "Title" },
            { key: "role", label: "Your role" },
            { key: "description", label: "What was done", area: true },
          ]}
        />
        <ListEditor
          title="Projects"
          items={p.projects}
          onChange={(v) => set("projects", v)}
          blank={{ title: "", description: "", url: "" }}
          fields={[
            { key: "title", label: "Title" },
            { key: "url", label: "Link" },
            { key: "description", label: "Description", area: true },
          ]}
        />
        <ListEditor
          title="Links"
          items={p.links}
          onChange={(v) => set("links", v)}
          blank={{ label: "", url: "" }}
          fields={[
            { key: "label", label: "Label" },
            { key: "url", label: "URL" },
          ]}
        />
      </section>

      {/* 4. Privacy */}
      <section className="card space-y-4 p-6">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-spark">Privacy controls</h2>
        <Toggle checked={p.hideSchool} onChange={(v) => set("hideSchool", v)} label="Hide my school name" description="Removed from the card, profile page, search and AI-readable files." />
        <Toggle checked={p.hideGrade} onChange={(v) => set("hideGrade", v)} label="Hide my grade" />
        <Toggle checked={p.showEmail} onChange={(v) => set("showEmail", v)} label="Show a contact email publicly" description="Off by default. Your sign-in email is never shown unless you turn this on." />
        {p.showEmail && (
          <input className="input" type="email" value={p.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} aria-label="Public contact email" />
        )}
      </section>

      {/* 5. Preview + publish */}
      <section className="card space-y-4 p-6">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-spark">Step 4 · Preview and publish</h2>
        <div className="max-w-sm">
          <ProfileCard p={preview} />
        </div>
        {p.isResearcher && <p className="text-xs text-ink/60">You have the Buildemics Researcher badge, set by the Buildemics team.</p>}
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={() => save()} disabled={busy === "save" || !dirty} className="btn-ghost">
            Save draft
          </button>
          <button
            onClick={() => save(true)}
            disabled={busy === "save" || !p.consent || !p.name.trim()}
            className="btn-primary"
          >
            {p.published ? "Save and keep published" : "Publish my card"}
          </button>
          {p.published && (
            <button onClick={() => save(false)} disabled={busy === "save"} className="btn-ghost">
              Unpublish
            </button>
          )}
          {!p.consent && <span className="text-xs text-ink/60">Turn on consent in Step 1 to publish.</span>}
        </div>
      </section>
    </div>
  );
}

type FieldDef<T> = { key: keyof T & string; label: string; area?: boolean };

function ListEditor<T extends Record<string, string>>({
  title,
  items,
  onChange,
  blank,
  fields,
}: {
  title: string;
  items: T[];
  onChange: (v: T[]) => void;
  blank: T;
  fields: FieldDef<T>[];
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold">{title}</h3>
        <button type="button" className="text-sm font-semibold text-spark hover:underline" onClick={() => onChange([...items, { ...blank }])}>
          + Add
        </button>
      </div>
      {items.length === 0 && <p className="text-sm text-ink/50">None yet.</p>}
      <ul className="space-y-3">
        {items.map((item, i) => (
          <li key={i} className="rounded-xl bg-lavender/60 p-3">
            <div className="grid gap-2 sm:grid-cols-2">
              {fields.map((f) => (
                <div key={f.key} className={f.area ? "sm:col-span-2" : ""}>
                  <label className="label">{f.label}</label>
                  {f.area ? (
                    <textarea rows={2} className="input" value={item[f.key] ?? ""} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))} />
                  ) : (
                    <input className="input" value={item[f.key] ?? ""} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))} />
                  )}
                </div>
              ))}
            </div>
            <button type="button" className="mt-2 text-xs font-semibold text-red-600 hover:underline" onClick={() => onChange(items.filter((_, j) => j !== i))}>
              Remove
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
