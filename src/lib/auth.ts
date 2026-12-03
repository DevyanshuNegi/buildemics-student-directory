import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { db } from "./db";
import { isAdminEmail } from "./site";
import { makeSlug } from "./slug";

export const isGoogleAuthConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim(),
);

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 14 },
  pages: { signIn: "/login", error: "/login" },
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") return false;
      const email = user.email?.trim().toLowerCase();
      const emailVerified = Boolean(
        (profile as { email_verified?: boolean } | undefined)?.email_verified,
      );
      if (!email || !emailVerified) return false;

      const displayName = user.name?.trim() ?? "";
      const dbUser = await db.user.upsert({
        where: { email },
        update: {},
        create: {
          email,
          profile: {
            create: {
              slug: makeSlug(displayName || email.split("@")[0]),
              name: displayName,
            },
          },
        },
        select: { id: true, profile: { select: { id: true } } },
      });

      if (!dbUser.profile) {
        await db.profile.create({
          data: {
            userId: dbUser.id,
            slug: makeSlug(displayName || email.split("@")[0]),
            name: displayName,
          },
        });
      }

      return true;
    },
    async jwt({ token, user }) {
      if (user?.email) {
        const email = user.email.trim().toLowerCase();
        const dbUser = await db.user.findUnique({ where: { email }, select: { id: true } });
        if (dbUser) {
          token.uid = dbUser.id;
          token.email = email;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as { id?: string }).id = token.uid as string;
        if (typeof token.email === "string") session.user.email = token.email;
      }
      return session;
    },
  },
};

export type SessionUser = { id: string; email: string; isAdmin: boolean };

/** Returns the signed-in user, or null. Verifies the user still exists. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getServerSession(authOptions);
  const id = (session?.user as { id?: string } | undefined)?.id;
  const email = session?.user?.email;
  if (!id || !email) return null;
  const exists = await db.user.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return null;
  return { id, email, isAdmin: isAdminEmail(email) };
}
