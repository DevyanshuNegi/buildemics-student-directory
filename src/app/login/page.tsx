import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { getSessionUser, isGoogleAuthConfigured } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getSessionUser()) redirect("/profile");
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="mx-auto mb-6 max-w-sm text-center">
        <h1 className="text-2xl font-bold tracking-tight">Join the directory</h1>
        <p className="mt-1 text-sm text-ink/60">
          Sign in or register with Google to turn your resume into a profile card. Nothing is public until you say so.
        </p>
      </div>
      <Suspense fallback={<div className="card mx-auto h-56 w-full max-w-sm animate-pulse p-6" />}>
        <AuthForm googleConfigured={isGoogleAuthConfigured} />
      </Suspense>
    </div>
  );
}
