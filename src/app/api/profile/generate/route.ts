import { NextResponse } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateCard } from "@/lib/ai";

export const maxDuration = 60;

const MAX_FILE_BYTES = 4 * 1024 * 1024; // stays under the serverless request body limit
const MAX_PROJECT_FILES = 3;
const MAX_AI_RUNS = 10; // per account, protects the LLM budget on an open-signup demo
const TEXT_EXT_RE = /\.(txt|md|markdown|csv)$/i;

async function readPdf(file: File): Promise<{ text?: string; error?: string; status?: number }> {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (String.fromCharCode(...buf.slice(0, 5)) !== "%PDF-") {
    return { error: `"${file.name}" is not a valid PDF.`, status: 400 };
  }
  try {
    const pdf = await getDocumentProxy(buf);
    const { text } = await extractText(pdf, { mergePages: true });
    if (text.trim().length < 20) {
      return {
        error: `No readable text in "${file.name}" (it may be a scan). Add details as text instead.`,
        status: 422,
      };
    }
    return { text };
  } catch {
    return {
      error: `Could not read "${file.name}". If it is a scan, add details as projects or notes instead.`,
      status: 422,
    };
  }
}

async function readProjectFile(file: File): Promise<{ text?: string; error?: string; status?: number }> {
  if (file.size > MAX_FILE_BYTES) {
    return { error: `"${file.name}" is too large (max 4 MB per file).`, status: 413 };
  }
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (isPdf) return readPdf(file);

  const isText =
    TEXT_EXT_RE.test(file.name) ||
    file.type.startsWith("text/");
  if (!isText) {
    return {
      error: `Unsupported file "${file.name}". Upload a PDF, TXT, Markdown, or CSV file.`,
      status: 400,
    };
  }
  const buf = new Uint8Array(await file.arrayBuffer());
  if (buf.includes(0)) {
    return { error: `"${file.name}" appears to be binary, not readable text.`, status: 400 };
  }
  const text = new TextDecoder("utf-8", { fatal: false }).decode(buf).trim();
  if (!text) return { error: `"${file.name}" is empty.`, status: 400 };
  return { text: text.slice(0, 8000) };
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const account = await db.user.findUnique({ where: { id: user.id }, select: { aiRuns: true } });
  if ((account?.aiRuns ?? 0) >= MAX_AI_RUNS) {
    return NextResponse.json(
      { error: `Card generation limit reached (${MAX_AI_RUNS} per account). You can still edit your card by hand.` },
      { status: 429 },
    );
  }

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Invalid upload" }, { status: 400 });

  const file = form.get("resume");
  const projectFiles = form.getAll("projectFiles").filter((f): f is File => f instanceof File && f.size > 0);
  const projectsText = String(form.get("projects") ?? "");
  const notes = String(form.get("notes") ?? "");

  if (projectFiles.length > MAX_PROJECT_FILES) {
    return NextResponse.json(
      { error: `Upload at most ${MAX_PROJECT_FILES} project files at a time.` },
      { status: 400 },
    );
  }

  let resumeText = "";
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: "PDF is too large (max 4 MB)." }, { status: 413 });
    }
    const res = await readPdf(file);
    if (res.error) return NextResponse.json({ error: res.error }, { status: res.status ?? 400 });
    resumeText = res.text ?? "";
  }

  const fileSections: string[] = [];
  for (const pf of projectFiles) {
    const res = await readProjectFile(pf);
    if (res.error) return NextResponse.json({ error: res.error }, { status: res.status ?? 400 });
    if (res.text) fileSections.push(`--- File: ${pf.name} ---\n${res.text}`);
  }
  const projectFilesText = fileSections.join("\n\n");

  if (!resumeText && !projectFilesText && !projectsText.trim() && !notes.trim()) {
    return NextResponse.json(
      { error: "Upload a resume PDF, project file, or add at least one project." },
      { status: 400 },
    );
  }

  await db.user.update({ where: { id: user.id }, data: { aiRuns: { increment: 1 } } });
  const result = await generateCard({ resumeText, projectsText, projectFilesText, notes, fallbackName: "" });
  return NextResponse.json(result);
}
