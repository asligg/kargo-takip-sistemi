/**
 * Oturum yönetimi ve kullanıcı giriş doğrulama (FR-01..FR-03, NFR-10).
 *
 * - Parolalar bcrypt ile özetlenerek saklanır; düz metin parola tutulmaz.
 * - Oturum çerezi, kullanıcı kimliği + bitiş zamanı + HMAC-SHA256 imzasından oluşur.
 *   İmza SESSION_SECRET ile atıldığı için çerez istemcide değiştirilirse geçersiz sayılır.
 * - Aynı e-posta için art arda hatalı girişler sınırlandırılır (kaba kuvvet saldırısına karşı).
 */
import bcrypt from "bcryptjs";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getUser } from "./data";
import type { Role, User } from "./types";

export const SESSION_COOKIE = "kt_session";
export const ROLE_COOKIE = "kt_role"; // yalnızca arayüz ipucu (menüde "Panelim" bağlantısı); yetki kontrolünde kullanılmaz

const SESSION_HOURS = 8;
const SECRET = process.env.SESSION_SECRET || "gelistirme-ortami-icin-gizli-anahtar";

/* ---------------- Parola özetleme ---------------- */

/** Demo hesapların ortak parolası (README'de belirtilir) */
export const DEMO_PASSWORD = "demo1234";

const g = globalThis as unknown as { __ktHashes?: Record<string, string>; __ktDemoHash?: string; __ktLoginFails?: Record<string, { count: number; until: number }> };
/** Kullanıcı kimliği → bcrypt özeti (gerçekleştirim aşamasında veritabanındaki passwordHash sütunu) */
const hashes: Record<string, string> = (g.__ktHashes ??= {});
const demoHash = (g.__ktDemoHash ??= bcrypt.hashSync(DEMO_PASSWORD, 10));

export async function setPassword(userId: string, password: string) {
  hashes[userId] = await bcrypt.hash(password, 10);
}

export async function verifyPassword(userId: string, password: string): Promise<boolean> {
  return bcrypt.compare(password, hashes[userId] ?? demoHash);
}

/* ---------------- Hatalı giriş sınırı ---------------- */

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
const fails = (g.__ktLoginFails ??= {});

/** Hesap geçici olarak kilitliyse kalan dakikayı döndürür */
export function lockedMinutes(email: string): number {
  const f = fails[email.toLowerCase()];
  if (!f || f.until <= Date.now()) return 0;
  return Math.ceil((f.until - Date.now()) / 60000);
}

export function recordLoginFail(email: string): number {
  const key = email.toLowerCase();
  let f = fails[key];
  if (!f || (f.until && f.until <= Date.now())) f = fails[key] = { count: 0, until: 0 }; // kilit süresi dolduysa sayaç sıfırlanır
  f.count += 1;
  if (f.count >= MAX_FAILS) f.until = Date.now() + LOCK_MINUTES * 60000;
  return Math.max(0, MAX_FAILS - f.count);
}

export function clearLoginFails(email: string) {
  delete fails[email.toLowerCase()];
}

/* ---------------- İmzalı oturum çerezi ---------------- */

const sign = (data: string) => createHmac("sha256", SECRET).update(data).digest("base64url");

function createToken(userId: string): string {
  const data = `${userId}.${Date.now() + SESSION_HOURS * 3600_000}`;
  return `${data}.${sign(data)}`;
}

/** İmzası geçerli ve süresi dolmamış çerezden kullanıcı kimliğini çıkarır */
function readToken(token: string | undefined): string | null {
  if (!token) return null;
  const i = token.lastIndexOf(".");
  if (i < 0) return null;
  const data = token.slice(0, i);
  const a = Buffer.from(token.slice(i + 1));
  const b = Buffer.from(sign(data));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const [userId, exp] = data.split(".");
  return Number(exp) > Date.now() ? userId : null;
}

export async function getSessionUser(): Promise<User | null> {
  const id = readToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!id) return null;
  const user = getUser(id);
  return user && user.active ? user : null;
}

/** Korumalı sayfalarda rol kontrolü; nihai yetki kontrolü sunucu tarafında yapılır (FR-03). */
export async function requireRole(role: Role): Promise<User> {
  const user = await getSessionUser();
  if (!user) redirect(`/giris?yonlendir=/${role}`);
  if (user.role !== role) redirect("/yetkisiz");
  return user;
}

export async function startSession(user: User) {
  const c = await cookies();
  const opts = { httpOnly: true, sameSite: "lax" as const, path: "/", secure: process.env.NODE_ENV === "production", maxAge: SESSION_HOURS * 3600 };
  c.set(SESSION_COOKIE, createToken(user.id), opts);
  c.set(ROLE_COOKIE, user.role, { ...opts, httpOnly: false });
}

export async function endSession() {
  const c = await cookies();
  c.delete(SESSION_COOKIE);
  c.delete(ROLE_COOKIE);
}
