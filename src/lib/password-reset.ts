/**
 * Parola sıfırlama ve parola değiştirme.
 *
 * - Sıfırlama bağlantısındaki anahtar 32 baytlık rastgele bir değerdir; veritabanında yalnızca SHA-256 özeti tutulur.
 * - Bağlantı 30 dakika geçerlidir ve tek kullanımlıktır; yeni bağlantı istenince eskileri geçersiz olur.
 * - Aynı hesap için 15 dakikada en fazla 3 bağlantı üretilir.
 * - Kayıtlı olmayan e-posta için de aynı yanıt verilir (hangi e-postaların kayıtlı olduğu dışarıdan öğrenilemez).
 * - Parola değişince önceki oturumlar geçersiz olur (User.passwordChangedAt) ve hatalı giriş kilidi kalkar.
 */
import "server-only";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./db";
import { appUrl, canMail, sendSensitiveMail } from "./mail";

const TOKEN_MINUTES = 30;
const MAX_REQUESTS = 3;
const WINDOW_MINUTES = 15;

const hashToken = (raw: string) => createHash("sha256").update(raw).digest("hex");

export async function requestPasswordReset(email: string): Promise<{ devLink?: string }> {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !user.active) return {};

  const recent = await prisma.passwordResetToken.count({
    where: { userId: user.id, createdAt: { gte: new Date(Date.now() - WINDOW_MINUTES * 60_000) } },
  });
  if (recent >= MAX_REQUESTS) return {};

  const raw = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    // Kullanılmamış eski bağlantılar geçersiz olur
    prisma.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
    prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + TOKEN_MINUTES * 60_000) },
    }),
  ]);

  const link = appUrl(`/sifre-sifirla?anahtar=${raw}`);
  const text = [
    `Merhaba ${user.name},`,
    `Yeşil Kargo hesabınız için parola sıfırlama isteği aldık. Yeni parola belirlemek için aşağıdaki bağlantıyı açın:\n${link}`,
    `Bağlantı ${TOKEN_MINUTES} dakika geçerlidir ve yalnızca bir kez kullanılabilir.`,
    "Bu isteği siz yapmadıysanız bu e-postayı dikkate almayın; parolanız değişmez.",
  ].join("\n\n");
  await sendSensitiveMail(user.email, "Parola sıfırlama bağlantınız", text);

  // E-posta gönderilemeyen adreslerde (servis tanımlı değil ya da demo hesabı) yalnızca geliştirme ortamında bağlantı ekranda gösterilir (demo kodu gibi)
  if (!canMail(user.email) && process.env.NODE_ENV !== "production") return { devLink: link };
  return {};
}

async function findValidToken(raw: string) {
  if (!raw || raw.length > 100) return null;
  const t = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(raw) },
    include: { user: { select: { id: true, email: true, active: true } } },
  });
  if (!t || t.usedAt || t.expiresAt.getTime() < Date.now() || !t.user.active) return null;
  return t;
}

/** Sıfırlama sayfası açılırken bağlantının geçerli olup olmadığını kontrol eder */
export async function checkResetToken(raw: string): Promise<{ email: string } | null> {
  const t = await findValidToken(raw);
  return t ? { email: t.user.email } : null;
}

export async function resetPassword(raw: string, newPassword: string): Promise<boolean> {
  const t = await findValidToken(raw);
  if (!t) return false;
  const passwordHash = await bcrypt.hash(newPassword, 10);
  // Aynı bağlantının iki kez kullanılmasını önlemek için "kullanıldı" işareti koşullu konur
  const used = await prisma.passwordResetToken.updateMany({ where: { id: t.id, usedAt: null }, data: { usedAt: new Date() } });
  if (used.count === 0) return false;
  await prisma.$transaction([
    prisma.user.update({
      where: { id: t.userId },
      data: { passwordHash, passwordChangedAt: new Date(), failedLogins: 0, lockedUntil: null },
    }),
    prisma.passwordResetToken.deleteMany({ where: { userId: t.userId, id: { not: t.id } } }),
  ]);
  return true;
}

/** Giriş yapmış kullanıcının parolasını değiştirmesi (mevcut parola doğrulanır) */
export async function changePassword(userId: string, current: string, next: string): Promise<boolean> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!u || !(await bcrypt.compare(current, u.passwordHash))) return false;
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(next, 10), passwordChangedAt: new Date() },
  });
  return true;
}
