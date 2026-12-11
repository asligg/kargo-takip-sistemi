/**
 * Yayın (deploy) sırasında çalışır: veritabanı BOŞSA demo verilerini yükler, doluysa hiçbir şeye dokunmaz.
 * Böylece canlı ortamda bağlantı adresini elle kullanmadan ilk kurulum yapılır ve sonraki yayınlarda
 * kullanıcıların oluşturduğu veriler silinmez.
 */
import { config } from "dotenv";
import { execSync } from "node:child_process";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

config({ path: ".env.local" });

async function main() {
  if (!process.env.DATABASE_URL) {
    console.log("[seed-if-empty] DATABASE_URL tanımlı değil, atlandı.");
    return;
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const [users, branches] = await Promise.all([prisma.user.count(), prisma.branch.count()]);
  await prisma.$disconnect();
  if (users > 0 || branches > 0) {
    console.log(`[seed-if-empty] Veritabanında veri var (${users} kullanıcı, ${branches} şube), örnek veri yüklenmedi.`);
    return;
  }
  console.log("[seed-if-empty] Veritabanı boş, demo verileri yükleniyor…");
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
