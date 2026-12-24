"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { CONTACT_TOPICS, MAX_CONTACT_MESSAGE } from "@/lib/contact";
import { addContactMessage, setContactHandled } from "@/lib/data";
import { normalizeTrackingNo, TRACKING_RE } from "@/lib/format";
import type { FormState } from "./auth";

/** İletişim formu: mesaj kaydedilir ve yönetici panelindeki "Mesajlar" sayfasında listelenir */
export async function sendContactAction(_prev: FormState, f: FormData): Promise<FormState> {
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const v = { name: g("name"), email: g("email").toLowerCase(), topic: g("topic"), trackingNo: normalizeTrackingNo(g("trackingNo")), message: g("message") };
  const e: Record<string, string> = {};
  if (!v.name) e.name = "Ad soyad zorunludur.";
  else if (v.name.length > 100) e.name = "Ad soyad en fazla 100 karakter olabilir.";
  if (!/^\S+@\S+\.\S+$/.test(v.email) || v.email.length > 200) e.email = "Geçerli bir e-posta adresi girin.";
  if (!CONTACT_TOPICS.includes(v.topic)) e.topic = "Listeden bir konu seçin.";
  if (v.trackingNo && !TRACKING_RE.test(v.trackingNo)) e.trackingNo = "Geçerli bir takip numarası girin (ör. KT2026110301) veya boş bırakın.";
  if (v.message.length < 10) e.message = "Mesajınız en az 10 karakter olmalıdır.";
  else if (v.message.length > MAX_CONTACT_MESSAGE) e.message = `Mesajınız en fazla ${MAX_CONTACT_MESSAGE} karakter olabilir.`;
  if (Object.keys(e).length) return { fieldErrors: e, values: v };

  if (!(await addContactMessage({ ...v, trackingNo: v.trackingNo || undefined }))) {
    return { error: "Kısa sürede çok fazla mesaj gönderdiniz. Lütfen daha sonra tekrar deneyin.", values: v };
  }
  revalidatePath("/yonetici/mesajlar");
  return { values: { ok: "1" } };
}

/** Yönetici, mesajı yanıtlandı / yanıtlanmadı olarak işaretler */
export async function setContactHandledAction(f: FormData) {
  await requireRole("yonetici");
  await setContactHandled(String(f.get("id") ?? ""), f.get("handled") === "1");
  revalidatePath("/yonetici/mesajlar");
}
