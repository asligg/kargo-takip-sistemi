"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { addAddress, removeAddress, updateUser } from "@/lib/data";
import { PHONE_RE, validateAddress } from "@/lib/validation";
import type { FormState } from "./auth";

/** Profil güncelleme (FR-04) */
export async function updateProfileAction(_prev: FormState, f: FormData): Promise<FormState> {
  const user = await requireRole("musteri");
  const name = String(f.get("name") ?? "").trim();
  const phone = String(f.get("phone") ?? "").trim();
  const e: Record<string, string> = {};
  if (name.length < 3) e.name = "Ad soyad en az 3 karakter olmalıdır.";
  if (!PHONE_RE.test(phone)) e.phone = "Telefonu 05XX XXX XX XX biçiminde girin.";
  if (Object.keys(e).length) return { fieldErrors: e, values: { name, phone } };
  await updateUser(user.id, { name, phone });
  revalidatePath("/", "layout");
  return { values: { ok: "1", name, phone } };
}

/** Adres defterine adres ekleme (FR-04) */
export async function addAddressAction(_prev: FormState, f: FormData): Promise<FormState> {
  const user = await requireRole("musteri");
  const { value, errors } = validateAddress(Object.fromEntries(f));
  if (errors) return { fieldErrors: errors, values: value };
  await addAddress(user.id, value);
  revalidatePath("/", "layout");
  return { values: { ok: "1" } };
}

export async function removeAddressAction(f: FormData) {
  const user = await requireRole("musteri");
  await removeAddress(user.id, String(f.get("id")));
  revalidatePath("/", "layout");
}
