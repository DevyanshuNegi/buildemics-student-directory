import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { SignOutButton } from "./SignOutButton";

export async function Header() {
  const user = await getSessionUser().catch(() => null);
  return (
    <header className="sticky top-0 z-20 border-b border-ink/10 bg-chalk/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold tracking-tight">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-lilac to-spark text-sm text-white">
            b
          </span>
          <span className="whitespace-nowrap">Buildemics<span className="hidden font-medium text-ink/50 sm:inline"> Students</span></span>
        </Link>
        <nav className="flex items-center gap-1 whitespace-nowrap text-sm font-medium sm:gap-2">
          <Link href="/" className="hidden rounded-full px-3 py-1.5 hover:text-spark sm:block">
            Directory
          </Link>
          {user?.isAdmin && (
            <Link href="/admin" className="rounded-full px-3 py-1.5 hover:text-spark">
              Admin
            </Link>
          )}
          {user ? (
            <>
              <Link href="/profile" className="btn-primary !py-1.5">
                My profile
              </Link>
              <SignOutButton />
            </>
          ) : (
            <Link href="/login" className="btn-primary !py-1.5">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
