import "@/lib/env";
import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma, NoDatabaseError } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";

// bcrypt hash (cost 13) of a random string nobody knows; see authorize().
const DUMMY_HASH = "$2b$13$Wn2M52/keRfJ4bYgcaxO8OW0MNBPDg85h21F9MBkUwPXWs.MLC2qK";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  // Self-hosted: derive the public URL from the request (Host / X-Forwarded-*)
  // instead of requiring NEXTAUTH_URL. Auth.js then also picks secure (__Secure-)
  // cookies automatically when the request is HTTPS (directly or via proxy), with
  // its defaults of httpOnly + sameSite=lax. CSRF for app routes is enforced
  // separately by validateCsrfOrigin() in middleware.
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,  // 30 days
    updateAge: 24 * 60 * 60,     // Refresh token if active within 24 hours
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
        sessionOnly: { label: "Session only", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) return null;

        const username = (credentials.username as string).toLowerCase().trim();

        // Rate limit: 20 login attempts per username per 15 minutes
        if (!await rateLimit(`login:${username}`, 20, 15 * 60 * 1000)) {
          return null;
        }

        let user;
        try {
          user = await prisma.user.findUnique({ where: { username } });
        } catch (err) {
          if (err instanceof NoDatabaseError) return null; // not set up yet → /setup
          throw err;
        }

        // Compare against a dummy hash for unknown usernames so the response
        // time doesn't reveal which usernames exist.
        const passwordMatch = await bcrypt.compare(
          credentials.password as string,
          user?.password ?? DUMMY_HASH
        );
        if (!user || !user.password) {
          return null;
        }

        if (!passwordMatch) {
          return null;
        }

        return {
          id: user.id,
          name: user.name,
          username: user.username,
          sessionOnly: credentials.sessionOnly === "true",
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // user.id is the Prisma CUID here (set by the adapter after signIn returns true)
        token.id = user.id;

        // Public/shared computer — expire the JWT after 2 hours regardless of cookie persistence
        if ((user as { sessionOnly?: boolean }).sessionOnly) {
          token.sessionOnly = true;
          token.exp = Math.floor(Date.now() / 1000) + 2 * 60 * 60;
        }

        // Seed default property for first-time users (works for both OAuth and credentials)
        if (user.id) {
          try {
            const propertyCount = await prisma.property.count({ where: { userId: user.id } });
            if (propertyCount === 0) {
              await prisma.property.create({
                data: { userId: user.id, name: "Home", isDefault: true },
              });
            }
          } catch { /* non-fatal */ }
        }

        const username = (user as { username?: string }).username ?? "";
        token.username = username;

        // Store tokenVersion at login time — used to detect session invalidation after password reset
        const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { tokenVersion: true } });
        token.tv = dbUser?.tokenVersion ?? 0;
      } else if (token.id) {
        // Existing session — validate tokenVersion on every auth() call so ALL routes
        // (not just those using resolveSession()) reject sessions after a password reset.
        // Also fetch isAdmin here to avoid a separate DB query at the call site.
        let dbUser;
        try {
          dbUser = await prisma.user.findUnique({
            where: { id: token.id as string },
            select: { tokenVersion: true, isAdmin: true, username: true },
          });
        } catch (err) {
          // No inventory configured: treat the session as signed out.
          if (err instanceof NoDatabaseError) return null;
          throw err;
        }
        // Account missing (e.g. after switching inventory) or password reset → sign out.
        if (!dbUser || dbUser.tokenVersion !== (token.tv as number ?? 0)) {
          return null; // Force re-authentication
        }
        token.isAdmin = dbUser.isAdmin;
        token.username = dbUser.username; // reflect username changes
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.isAdmin = (token.isAdmin as boolean) ?? false;
        session.user.username = (token.username as string) ?? "";
        (session as unknown as Record<string, unknown>).tv = token.tv ?? 0;
      }
      return session;
    },
  },
});
