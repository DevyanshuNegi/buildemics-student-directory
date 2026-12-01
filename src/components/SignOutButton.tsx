"use client";

import { signOut } from "next-auth/react";

export function SignOutButton() {
  return (
    <button onClick={() => signOut({ callbackUrl: "/" })} className="whitespace-nowrap rounded-full px-2 py-1.5 text-ink/70 hover:text-spark sm:px-3">
      Sign out
    </button>
  );
}
