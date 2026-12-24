/**
 * E-posta gönderimi (SMTP/Gmail veya Resend) — giden kutusu (outbox) yaklaşımı.
 *
 * - Gönderiye ait e-postalar veri işlemiyle aynı transaction içinde Notification tablosuna yazılır.
 * - İşlem tamamlanıp yanıt kullanıcıya gönderildikten sonra (next/server `after`) sıradaki e-postalar
 *   gönderilir. E-posta servisi yavaşlasa ya da hata verse bile kargo işlemi etkilenmez.
 * - SMTP_USER ve SMTP_PASS tanımlıysa SMTP (varsayılan: Gmail), değilse RESEND_API_KEY ile Resend kullanılır.
 *   İkisi de yoksa e-postalar yalnızca kayıtta kalır (geliştirme ortamı).
 * - Demo hesapların adresleri (@demo.com) gerçek kişilere ait olmadığı için bu adreslere e-posta gönderilmez.
 */
import "server-only";
import { after } from "next/server";
import nodemailer, { type Transporter } from "nodemailer";
import { prisma } from "./db";

// RESEND_API_URL yalnızca testlerde (sahte e-posta sunucusu) değiştirilir
const RESEND_URL = process.env.RESEND_API_URL || "https://api.resend.com/emails";

const smtpEnabled = () => !!(process.env.SMTP_USER && process.env.SMTP_PASS);
export const mailEnabled = () => smtpEnabled() || !!process.env.RESEND_API_KEY;

/** Örnek verilerdeki adresler: gerçek alıcısı yoktur */
const isDemoAddress = (email: string) => /@demo\.com$/i.test(email.trim());
/** Bu adrese gerçekten e-posta gider mi? (Gitmiyorsa kod ekranda "demo" olarak gösterilebilir) */
export const canMail = (email: string | null | undefined) => mailEnabled() && !!email && !isDemoAddress(email);

/** E-posta gönderilmeden yalnızca kayda yazıldığında kullanılan açıklamalar */
export const NO_MAIL_SERVICE = "E-posta servisi tanımlı değil";
export const DEMO_ADDRESS = "Demo adresi, e-posta gönderilmedi";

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
    .map((p) => {
      const html = esc(p)
        .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1b7d4e">$1</a>')
        // 6 haneli teslimat kodu büyük ve kolay okunur gösterilir
        .replace(
          /kodunuz: (\d{6})\n?/g,
          'kodunuz:<span style="display:block;margin:12px 0;padding:14px;background:#ecfdf5;border-radius:8px;text-align:center;font-family:monospace;font-size:30px;font-weight:bold;letter-spacing:8px;color:#164f36">$1</span>',
        )
        .replace(/\n/g, "<br>");
      return `<p style="margin:0 0 14px">${html}</p>`;
    })
    .join("");
  return `<!DOCTYPE html><html lang="tr"><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<div style="max-width:560px;margin:24px auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0">
<div style="background:#164f36;color:#fff;padding:16px 24px;font-size:18px;font-weight:bold">Yeşil Kargo</div>
<div style="padding:24px;font-size:15px;line-height:1.55"><h1 style="font-size:17px;margin:0 0 16px">${esc(subject)}</h1>${paragraphs}</div>
<div style="padding:14px 24px;background:#f8fafc;color:#64748b;font-size:12px">Bu e-posta Yeşil Kargo Kargo Takip Sistemi tarafından otomatik gönderilmiştir.</div>
</div></body></html>`;
}

let transporter: Transporter | undefined;

function smtp(): Transporter {
  if (transporter) return transporter;
  const host = process.env.SMTP_HOST || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT) || 465;
  const local = host === "localhost" || host === "127.0.0.1";
  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465 && !local, // parola şifresiz bağlantıdan gönderilmez
    // Google uygulama parolasını 4'erli gruplar halinde boşluklu gösterir
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS!.replace(/\s+/g, "") },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return transporter;
}

/** Tek bir e-postayı SMTP ile gönderir; hata olursa açıklamasını döndürür */
async function sendViaSmtp(to: string, subject: string, text: string): Promise<string | null> {
  try {
    await smtp().sendMail({
      from: { name: "Yeşil Kargo", address: process.env.SMTP_USER! },
      to: { name: "", address: to },
      subject,
      text,
      html: toHtml(subject, text),
    });
    return null;
  } catch (e) {
    return `SMTP: ${(e as Error).message}`.slice(0, 300);
  }
}

/** E-postayı tanımlı servisle gönderir; gönderilemezse nedenini döndürür */
async function send(to: string, subject: string, text: string): Promise<string | null> {
  if (!mailEnabled()) return `${NO_MAIL_SERVICE}.`;
  if (isDemoAddress(to)) return `${DEMO_ADDRESS}.`;
  return smtpEnabled() ? sendViaSmtp(to, subject, text) : sendViaResend(to, subject, text);
}

/** Hata, gerçek bir gönderim hatası mı yoksa bilerek yalnızca kayda mı yazıldı? */
export const isRecordOnly = (error: string) => error.startsWith(NO_MAIL_SERVICE) || error.startsWith(DEMO_ADDRESS);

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
    const error = await send(n.to, n.subject, n.body!);
    if (error) {
      if (!isRecordOnly(error)) console.error(`[e-posta] ${n.to} · ${n.subject} · ${error}`);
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
  const error = await send(to, subject, text);
  await prisma.notification.create({ data: { to, subject, sentAt: new Date(), error } });
  if (error && !isRecordOnly(error)) console.error(`[e-posta] ${to} · ${subject} · ${error}`);
  return { sent: !error };
}
