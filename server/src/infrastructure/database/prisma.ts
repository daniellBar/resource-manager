import { PrismaClient } from "@prisma/client";
import { env, isProduction } from "../../config/env";

const runtimeDatabaseUrl = (databaseUrl: string): string => {
  const url = new URL(databaseUrl);
  if (!url.hostname.includes("-pooler")) {
    return databaseUrl;
  }

  if (!url.searchParams.has("pgbouncer")) {
    url.searchParams.set("pgbouncer", "true");
  }
  if (!url.searchParams.has("connection_limit")) {
    url.searchParams.set("connection_limit", "10");
  }

  return url.toString();
};

const globalForPrisma = globalThis as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: { url: runtimeDatabaseUrl(env.DATABASE_URL) },
    },
  });

if (!isProduction) {
  globalForPrisma.prisma = prisma;
}

export const disconnectDatabase = async (): Promise<void> => {
  await prisma.$disconnect();
};
