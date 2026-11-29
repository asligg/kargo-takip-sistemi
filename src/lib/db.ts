import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * PostgreSQL bağlantısı (Prisma ORM).
 * Geliştirme sırasında dosyalar her değiştiğinde yeni bağlantı havuzu açılmaması için
 * istemci globalThis üzerinde tek örnek olarak tutulur.
 */
const g = globalThis as unknown as { __prisma?: PrismaClient };

export const prisma =
  g.__prisma ??
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });

if (process.env.NODE_ENV !== "production") g.__prisma = prisma;
