"use server";

import { redirect } from "next/navigation";
import { checkCredentials, endSession, getSessionUser, hashPassword, startSession } from "@/lib/auth";
import { changePassword, requestPasswordReset, resetPassword } from "@/lib/password-reset";
import { addUser, findUserByEmail, getUser } from "@/lib/data";
import { ROLE_HOME } from "@/lib/nav";

export interface FormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
}

const EMAIL_RE = /^\S+@\S+\.\S+$/;

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("yonlendir") ?? "");

  const fieldErrors: Record<string, string> = {};
  if (!EMAIL_RE.test(email)) fieldErrors.email = "Geçerli bir e-posta adresi girin.";
  if (!password) fieldErrors.password = "Parola zorunludur.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values: { email } };

  const check = await checkCredentials(email, password);
  if (!check.ok && check.reason === "locked") {
    return { error: `Çok sayıda hatalı giriş yapıldı. ${check.minutes} dakika sonra tekrar deneyin.`, values: { email } };
  }
  if (!check.ok) {
    const hint = check.attemptsLeft <= 2 ? ` Kalan deneme hakkı: ${check.attemptsLeft}.` : "";
    return { error: `E-posta veya parola hatalı.${hint}`, values: { email } };
  }
  const user = (await getUser(check.userId))!;
  if (!user.active) return { error: "Hesabınız pasif durumdadır. Lütfen yöneticiyle iletişime geçin.", values: { email } };

  await startSession(user);
  const home = ROLE_HOME[user.role];
  redirect(next.startsWith(home) ? next : home);
}

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    name: String(formData.get("name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
  };
  const password = String(formData.get("password") ?? "");
  const password2 = String(formData.get("password2") ?? "");

  const fieldErrors: Record<string, string> = {};
  if (values.name.length < 3) fieldErrors.name = "Ad soyad en az 3 karakter olmalıdır.";
  if (!EMAIL_RE.test(values.email)) fieldErrors.email = "Geçerli bir e-posta adresi girin.";
  else if (await findUserByEmail(values.email)) fieldErrors.email = "Bu e-posta adresiyle kayıtlı bir hesap var.";
  if (!/^0?5\d{2}\s?\d{3}\s?\d{2}\s?\d{2}$/.test(values.phone)) fieldErrors.phone = "Telefonu 05XX XXX XX XX biçiminde girin.";
  if (password.length < 8) fieldErrors.password = "Parola en az 8 karakter olmalıdır.";
  else if (password !== password2) fieldErrors.password2 = "Parolalar eşleşmiyor.";
  if (formData.get("kvkk") !== "on") fieldErrors.kvkk = "Devam etmek için aydınlatma metnini onaylamalısınız.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const user = await addUser({ ...values, role: "musteri" }, await hashPassword(password));
  await startSession(user);
  redirect(ROLE_HOME.musteri);
}

export async function logoutAction() {
  await endSession();
  redirect("/giris");
}

/* ---------------- Parola sıfırlama ve değiştirme ---------------- */

const MIN_PASSWORD = 8;

function checkNewPassword(password: string, password2: string): Record<string, string> {
  const e: Record<string, string> = {};
  if (password.length < MIN_PASSWORD) e.password = `Parola en az ${MIN_PASSWORD} karakter olmalıdır.`;
  else if (password.length > 128) e.password = "Parola en fazla 128 karakter olabilir.";
  else if (password !== password2) e.password2 = "Parolalar eşleşmiyor.";
  return e;
}

/** "Şifremi unuttum": kayıtlıysa e-postaya sıfırlama bağlantısı gönderir; her durumda aynı yanıt verilir */
export async function requestResetAction(_prev: FormState, f: FormData): Promise<FormState> {
  const email = String(f.get("email") ?? "").trim();
  if (!EMAIL_RE.test(email)) return { fieldErrors: { email: "Geçerli bir e-posta adresi girin." }, values: { email } };
  const { devLink } = await requestPasswordReset(email);
  return { values: { ok: "1", email, ...(devLink ? { devLink } : {}) } };
}

/** Sıfırlama bağlantısıyla yeni parola belirleme */
export async function resetPasswordAction(_prev: FormState, f: FormData): Promise<FormState> {
  const token = String(f.get("anahtar") ?? "");
  const password = String(f.get("password") ?? "");
  const fieldErrors = checkNewPassword(password, String(f.get("password2") ?? ""));
  if (Object.keys(fieldErrors).length) return { fieldErrors };
  if (!(await resetPassword(token, password))) {
    return { error: "Bağlantının süresi dolmuş ya da daha önce kullanılmış. Lütfen yeni bir sıfırlama bağlantısı isteyin." };
  }
  await endSession();
  redirect("/giris?sifre=yenilendi");
}

/** Profilde parola değiştirme (mevcut parola doğrulanır; diğer cihazlardaki oturumlar kapanır) */
export async function changePasswordAction(_prev: FormState, f: FormData): Promise<FormState> {
  const user = await getSessionUser();
  if (!user) redirect("/giris");
  const current = String(f.get("current") ?? "");
  const password = String(f.get("password") ?? "");
  const fieldErrors = checkNewPassword(password, String(f.get("password2") ?? ""));
  if (!current) fieldErrors.current = "Mevcut parolanızı girin.";
  else if (current === password && !fieldErrors.password) fieldErrors.password = "Yeni parola eskisinden farklı olmalıdır.";
  if (Object.keys(fieldErrors).length) return { fieldErrors };
  if (!(await changePassword(user.id, current, password))) return { fieldErrors: { current: "Mevcut parola hatalı." } };
  // Bu cihazdaki oturum yenilenir; parola değişmeden önce açılmış diğer oturumlar geçersiz olur
  await startSession(user);
  return { values: { ok: "1" } };
}
