/**
 * Oturum yönetimi ve kullanıcı giriş doğrulama (FR-01..FR-03, NFR-10).
 *
 * - Parolalar bcrypt ile özetlenerek veritabanında (User.passwordHash) saklanır; düz metin parola tutulmaz.
 * - Oturum çerezi, kullanıcı kimliği + bitiş zamanı + HMAC-SHA256 imzasından oluşur.
 *   İmza SESSION_SECRET ile atıldığı için çerez istemcide değiştirilirse geçersiz sayılır.
 * - Art arda hatalı girişler sınırlandırılır (kaba kuvvet saldırısına karşı); sayaç User tablosunda tutulur.
 */
import bcrypt from "bcryptjs";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getCredentials, getPasswordChangedAt, getUser, setLoginState } from "./data";
import type { Role, User } from "./types";

export const SESSION_COOKIE = "kt_session";
export const ROLE_COOKIE = "kt_role"; // yalnızca arayüz ipucu (menüde "Panelim" bağlantısı); yetki kontrolünde kullanılmaz

const SESSION_HOURS = 8;
/** Oturum imza anahtarı. Canlı ortamda tanımlı olmak zorundadır; geliştirmede yerel bir anahtar kullanılır. */
function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET ortam değişkeni tanımlı değil.");
  return "gelistirme-ortami-icin-gizli-anahtar";
}

/* ---------------- Parola özetleme ---------------- */

export const hashPassword = (password: string) => bcrypt.hash(password, 10);

/* ---------------- Giriş doğrulama ve hatalı giriş sınırı ---------------- */

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

export type LoginCheck =
  | { ok: true; userId: string }
  | { ok: false; reason: "invalid"; attemptsLeft: number }
  | { ok: false; reason: "locked"; minutes: number };

/**
 * E-posta ve parolayı doğrular (loginUser).
 * Parola, veritabanındaki bcrypt özetiyle karşılaştırılır; art arda 5 hatalı girişte hesap 15 dakika kilitlenir.
 * Kayıtlı olmayan e-postada da aynı hata mesajı verilir (hangi e-postaların kayıtlı olduğu belli olmaz).
 */
export async function checkCredentials(email: string, password: string): Promise<LoginCheck> {
  const c = await getCredentials(email);
  if (!c) return { ok: false, reason: "invalid", attemptsLeft: MAX_FAILS };
  if (c.lockedUntil && c.lockedUntil.getTime() > Date.now()) {
    return { ok: false, reason: "locked", minutes: Math.ceil((c.lockedUntil.getTime() - Date.now()) / 60000) };
  }
  if (await bcrypt.compare(password, c.passwordHash)) {
    if (c.failedLogins || c.lockedUntil) await setLoginState(c.id, 0, null);
    return { ok: true, userId: c.id };
  }
  // Kilit süresi dolmuşsa sayaç baştan başlar
  const fails = (c.lockedUntil ? 0 : c.failedLogins) + 1;
  const lock = fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60000) : null;
  await setLoginState(c.id, lock ? 0 : fails, lock);
  if (lock) return { ok: false, reason: "locked", minutes: LOCK_MINUTES };
  return { ok: false, reason: "invalid", attemptsLeft: MAX_FAILS - fails };
}

/* ---------------- İmzalı oturum çerezi ---------------- */

const sign = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

function createToken(userId: string): string {
  const data = `${userId}.${Date.now() + SESSION_HOURS * 3600_000}`;
  return `${data}.${sign(data)}`;
}

/** İmzası geçerli ve süresi dolmamış çerezden kullanıcı kimliğini çıkarır */
function readToken(token: string | undefined): { userId: string; issuedAt: number } | null {
  if (!token) return null;
  const i = token.lastIndexOf(".");
  if (i < 0) return null;
  const data = token.slice(0, i);
  const a = Buffer.from(token.slice(i + 1));
  const b = Buffer.from(sign(data));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const [userId, exp] = data.split(".");
  if (!(Number(exp) > Date.now())) return null;
  return { userId, issuedAt: Number(exp) - SESSION_HOURS * 3600_000 };
}

export const getSessionUser = cache(async (): Promise<User | null> => {
  const t = readToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!t) return null;
  const [user, changedAt] = await Promise.all([getUser(t.userId), getPasswordChangedAt(t.userId)]);
  if (!user || !user.active) return null;
  // Parola, oturum açıldıktan sonra değiştiyse (ör. sıfırlandıysa) bu oturum artık geçersizdir
  if (changedAt && changedAt.getTime() > t.issuedAt + 1000) return null;
  return user;
});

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
