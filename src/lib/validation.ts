/**
 * Şube ve adres doğrulama kuralları.
 * Form işlemleri (Server Actions) ve REST API aynı kuralları kullanır.
 */
import type { BranchType } from "./types";

export type FieldErrors = Record<string, string>;
export type Validated<T> = { value: T; errors: FieldErrors | null };

export const EMAIL_RE = /^\S+@\S+\.\S+$/;
export const PHONE_RE = /^0?5\d{2}\s?\d{3}\s?\d{2}\s?\d{2}$/;

/** Metin olmayan değerler (sayı, nesne, boş) geçersiz sayılmak üzere boş metne çevrilir */
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const number = (v: unknown) => (typeof v === "number" || (typeof v === "string" && v.trim() !== "") ? Number(v) : NaN);
const orNull = (e: FieldErrors) => (Object.keys(e).length ? e : null);

export function validateBranch(input: Record<string, unknown>) {
  const value = {
    name: text(input.name),
    city: text(input.city),
    type: (input.type === "transfer" ? "transfer" : "sube") as BranchType,
    address: text(input.address),
    phone: text(input.phone),
    lat: number(input.lat),
    lng: number(input.lng),
  };
  const e: FieldErrors = {};
  if (value.name.length < 3) e.name = "Şube adı zorunludur.";
  if (!value.city) e.city = "Şehir zorunludur.";
  if (value.address.length < 10) e.address = "Adres zorunludur.";
  if (!value.phone) e.phone = "Telefon zorunludur.";
  if (!(value.lat >= 35 && value.lat <= 43)) e.lat = "Enlem 35–43 arasında olmalıdır.";
  if (!(value.lng >= 25 && value.lng <= 45)) e.lng = "Boylam 25–45 arasında olmalıdır.";
  return { value, errors: orNull(e) } satisfies Validated<typeof value>;
}

export function validateAddress(input: Record<string, unknown>) {
  const value = {
    title: text(input.title),
    name: text(input.name),
    phone: text(input.phone),
    email: text(input.email),
    city: text(input.city),
    district: text(input.district),
    address: text(input.address),
  };
  const e: FieldErrors = {};
  if (!value.title) e.title = "Adres başlığı zorunludur (ör. Ev, İş).";
  if (value.name.length < 3) e.name = "Ad soyad zorunludur.";
  if (!PHONE_RE.test(value.phone)) e.phone = "Telefonu 05XX XXX XX XX biçiminde girin.";
  if (value.email && !EMAIL_RE.test(value.email)) e.email = "Geçerli bir e-posta girin.";
  if (!value.city) e.city = "Şehir seçin.";
  if (!value.district) e.district = "İlçe zorunludur.";
  if (value.address.length < 10) e.address = "Açık adresi girin.";
  return { value, errors: orNull(e) } satisfies Validated<typeof value>;
}
