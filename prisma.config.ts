import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Bağlantı bilgileri .env.local dosyasından okunur (bkz. .env.example)
config({ path: ".env.local" });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
