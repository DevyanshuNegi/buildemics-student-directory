import { NextResponse } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateCard } from "@/lib/ai";

export const maxDuration = 60;

const MAX_PDF_BYTES = 4 * 1024 * 1024; // stays under the serverless request body limit
const MAX_AI_RUNS = 10; // per account, protects the LLM budget on an open-signup demo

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
  const projectsText = String(form.get("projects") ?? "");
  const notes = String(form.get("notes") ?? "");

  let resumeText = "";
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_PDF_BYTES) {
      return NextResponse.json({ error: "PDF is too large (max 4 MB)." }, { status: 413 });
    }
    const buf = new Uint8Array(await file.arrayBuffer());
    // Check the real file signature, not just the filename.
    if (String.fromCharCode(...buf.slice(0, 5)) !== "%PDF-") {
      return NextResponse.json({ error: "That file is not a PDF." }, { status: 400 });
    }
    try {
      const pdf = await getDocumentProxy(buf);
      const { text } = await extractText(pdf, { mergePages: true });
      resumeText = text;
    } catch {
      return NextResponse.json(
        { error: "Could not read that PDF. If it is a scan, add your details as projects or notes instead." },
        { status: 422 },
      );
    }
    if (resumeText.trim().length < 30) {
      return NextResponse.json(
        { error: "No readable text in that PDF (it may be a scan). Add details as projects or notes instead." },
        { status: 422 },
      );
    }
  }

  if (!resumeText && !projectsText.trim() && !notes.trim()) {
    return NextResponse.json({ error: "Upload a resume PDF or add at least one project." }, { status: 400 });
  }

  await db.user.update({ where: { id: user.id }, data: { aiRuns: { increment: 1 } } });
  const result = await generateCard({ resumeText, projectsText, notes, fallbackName: "" });
  return NextResponse.json(result);
}
