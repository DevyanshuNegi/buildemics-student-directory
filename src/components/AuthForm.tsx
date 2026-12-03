"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";

const ERROR_MESSAGES: Record<string, string> = {
  AccessDenied: "Google sign-in was cancelled or your Google email is not verified.",
  OAuthSignin: "Could not start Google sign-in. Check your OAuth configuration.",
  OAuthCallback: "Could not complete Google sign-in. Please try again.",
  OAuthAccountNotLinked: "This email is already linked to another sign-in method.",
  Configuration: "Google sign-in is not configured on the server yet.",
};

function safeCallbackUrl(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/profile";
  return raw;
}

export function AuthForm({ googleConfigured }: { googleConfigured: boolean }) {
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [busy, setBusy] = useState(false);

  const errorCode = searchParams.get("error");
  const errorMessage = errorCode
    ? (ERROR_MESSAGES[errorCode] ?? "Sign-in failed. Please try again.")
    : "";
  const callbackUrl = safeCallbackUrl(searchParams.get("callbackUrl"));

  async function continueWithGoogle() {
    if (!googleConfigured || busy) return;
    setBusy(true);
    try {
      await signIn(
        "google",
        { callbackUrl },
        { prompt: "select_account" },
      );
    } catch {
      setBusy(false);
    }
  }

  return (
    <div className="card mx-auto w-full max-w-sm space-y-5 p-6">
      <div className="grid grid-cols-2 gap-1 rounded-full bg-lavender p-1 text-sm font-semibold">
        {(["signin", "register"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-full py-2 transition ${mode === m ? "bg-white text-spark shadow-sm" : "text-ink/60 hover:text-ink"}`}
          >
            {m === "signin" ? "Sign in" : "Register"}
          </button>
        ))}
      </div>

      <p className="text-center text-sm text-ink/70">
        {mode === "signin"
          ? "Welcome back. Sign in with the Google account linked to your student profile."
          : "New to Buildemics? Register with Google — we’ll set up your student profile automatically."}
      </p>

      {errorMessage && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorMessage}
        </p>
      )}

      {!googleConfigured && (
        <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Google OAuth is not configured yet (<code className="font-mono">GOOGLE_CLIENT_ID</code> /{" "}
          <code className="font-mono">GOOGLE_CLIENT_SECRET</code> missing).
        </p>
      )}

      <button
        type="button"
        onClick={continueWithGoogle}
        disabled={!googleConfigured || busy}
        className="btn-ghost w-full justify-center py-3 text-ink shadow-xs hover:bg-lavender/50"
      >
        <GoogleIcon />
        <span>
          {busy
            ? "Redirecting to Google…"
            : mode === "signin"
              ? "Sign in with Google"
              : "Register with Google"}
        </span>
      </button>

      <p className="text-center text-xs text-ink/50">
        We only use your Google name and verified email. Nothing on your profile is public until you give consent and publish.
      </p>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className="h-4.5 w-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}
