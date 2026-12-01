import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getSessionUser()) redirect("/profile");
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="mx-auto mb-6 max-w-sm text-center">
        <h1 className="text-2xl font-bold tracking-tight">Join the directory</h1>
        <p className="mt-1 text-sm text-ink/60">
          Create a profile from your resume. Nothing is public until you say so.
        </p>
      </div>
      <AuthForm />
    </div>
  );
}
