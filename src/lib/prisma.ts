import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { getActiveDbPath } from "@/lib/db-config";

/** Thrown by any query when no inventory database has been set up yet. */
export class NoDatabaseError extends Error {
  constructor() {
    super("No database is configured. Complete setup at /setup.");
    this.name = "NoDatabaseError";
  }
}

const globalForPrisma = globalThis as unknown as {
  prismaClient: PrismaClient | undefined;
  prismaClientPath: string | undefined;
};

function createPrismaClient(dbPath: string): PrismaClient {
  const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` });
  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

function getPrismaClient(): PrismaClient {
  const dbPath = getActiveDbPath();
  if (!dbPath) throw new NoDatabaseError();
  if (!globalForPrisma.prismaClient || globalForPrisma.prismaClientPath !== dbPath) {
    // Active inventory changed (or first use): drop the old client.
    globalForPrisma.prismaClient?.$disconnect().catch(() => {});
    globalForPrisma.prismaClient = createPrismaClient(dbPath);
    globalForPrisma.prismaClientPath = dbPath;
  }
  return globalForPrisma.prismaClient;
}

/** Close the current connection; the next query reopens the active database. */
export async function resetPrismaClient(): Promise<void> {
  const client = globalForPrisma.prismaClient;
  globalForPrisma.prismaClient = undefined;
  globalForPrisma.prismaClientPath = undefined;
  if (client) await client.$disconnect().catch(() => {});
}

// Lazy proxy — resolves the active inventory on use, so module import never
// needs a database (build time, or before first-run setup).
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    return (getPrismaClient() as unknown as Record<string | symbol, unknown>)[prop];
  },
});
