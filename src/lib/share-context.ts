import { auth } from "@/lib/auth";

export interface ResolvedSession {
  callerId: string;
  userId: string;
}

export async function resolveSession(): Promise<ResolvedSession | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  // tokenVersion is already validated by the JWT callback in auth.ts on every auth() call.
  // If tokenVersion mismatches (e.g. after a password reset), auth() returns null above.
  return { callerId: session.user.id, userId: session.user.id };
}
