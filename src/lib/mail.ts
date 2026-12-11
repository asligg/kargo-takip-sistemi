/**
 * E-posta gönderimi (Resend) — giden kutusu (outbox) yaklaşımı.
 *
 * - Gönderiye ait e-postalar veri işlemiyle aynı transaction içinde Notification tablosuna yazılır.
 * - İşlem tamamlanıp yanıt kullanıcıya gönderildikten sonra (next/server `after`) sıradaki e-postalar
 *   Resend API'si ile gönderilir. E-posta servisi yavaşlasa ya da hata verse bile kargo işlemi etkilenmez.
 * - RESEND_API_KEY tanımlı değilse e-postalar yalnızca kayıtta kalır (geliştirme ortamı).
 */
import "server-only";
import { after } from "next/server";
import { prisma } from "./db";

// RESEND_API_URL yalnızca testlerde (sahte e-posta sunucusu) değiştirilir
const RESEND_URL = process.env.RESEND_API_URL || "https://api.resend.com/emails";

export const mailEnabled = () => !!process.env.RESEND_API_KEY;
/** E-posta servisi tanımlı değilken kayda yazılan açıklama */
export const NO_MAIL_SERVICE = "E-posta servisi tanımlı değil";

/** E-postalardaki bağlantılar için uygulamanın tam adresi */
export function appUrl(path = ""): string {
  // APP_URL tanımlı değilse Vercel'in otomatik verdiği canlı adres kullanılır
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined;
  const base = (process.env.APP_URL || vercel || "http://localhost:3000").replace(/\/+$/, "");
  return `${base}${path}`;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Düz metni basit, okunur bir HTML e-postasına çevirir (bağlantılar tıklanabilir olur) */
function toHtml(subject: string, text: string): string {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1b7d4e">$1</a>').replace(/\n/g, "<br>")}</p>`)
    .join("");
  return `<!DOCTYPE html><html lang="tr"><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<div style="max-width:560px;margin:24px auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0">
<div style="background:#164f36;color:#fff;padding:16px 24px;font-size:18px;font-weight:bold">Yeşil Kargo</div>
<div style="padding:24px;font-size:15px;line-height:1.55"><h1 style="font-size:17px;margin:0 0 16px">${esc(subject)}</h1>${paragraphs}</div>
<div style="padding:14px 24px;background:#f8fafc;color:#64748b;font-size:12px">Bu e-posta Yeşil Kargo Kargo Takip Sistemi tarafından otomatik gönderilmiştir.</div>
</div></body></html>`;
}

/** Tek bir e-postayı Resend ile gönderir; hata olursa açıklamasını döndürür */
async function sendViaResend(to: string, subject: string, text: string): Promise<string | null> {
  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.MAIL_FROM || "Yeşil Kargo <onboarding@resend.dev>",
        to: [to],
        subject,
        text,
        html: toHtml(subject, text),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return null;
    const detail = await res.text().catch(() => "");
    return `Resend ${res.status}: ${detail.slice(0, 300)}`;
  } catch (e) {
    return `Gönderilemedi: ${(e as Error).message}`.slice(0, 300);
  }
}

/** Sırada bekleyen (son 1 saatte oluşturulmuş, henüz gönderilmemiş) e-postaları gönderir */
export async function deliverOutbox(limit = 25) {
  if (!mailEnabled()) return;
  const pending = await prisma.notification.findMany({
    where: { sentAt: null, body: { not: null }, date: { gte: new Date(Date.now() - 3600_000) } },
    orderBy: { date: "asc" },
    take: limit,
  });
  for (const n of pending) {
    // Aynı e-postanın iki kez gönderilmemesi için önce "sahiplenilir"
    const claimed = await prisma.notification.updateMany({ where: { id: n.id, sentAt: null }, data: { sentAt: new Date() } });
    if (claimed.count === 0) continue;
    const error = await sendViaResend(n.to, n.subject, n.body!);
    if (error) {
      console.error(`[e-posta] ${n.to} · ${n.subject} · ${error}`);
      await prisma.notification.update({ where: { id: n.id }, data: { error } });
    }
  }
}

/** Yanıt kullanıcıya gönderildikten sonra giden kutusunu boşalt */
export function scheduleOutboxDelivery() {
  if (!mailEnabled()) return;
  after(() => deliverOutbox());
}

/**
 * Hassas bağlantı içeren e-postayı (parola sıfırlama) kayda içeriğini yazmadan hemen gönderir.
 * Kayıtta yalnızca alıcı ve konu tutulur.
 */
export async function sendSensitiveMail(to: string, subject: string, text: string): Promise<{ sent: boolean }> {
  const error = mailEnabled() ? await sendViaResend(to, subject, text) : `${NO_MAIL_SERVICE} (RESEND_API_KEY).`;
  await prisma.notification.create({ data: { to, subject, sentAt: new Date(), error } });
  if (error && mailEnabled()) console.error(`[e-posta] ${to} · ${subject} · ${error}`);
  return { sent: !error };
}
