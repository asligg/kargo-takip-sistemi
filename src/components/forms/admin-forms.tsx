"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { addBranchAction, addStaffAction, updateBranchAction, updateTariffAction } from "@/app/actions/admin";
import type { FormState } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import type { Branch, TariffRow } from "@/lib/types";

function Toggle({ label, children }: { label: string; children: (close: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden /> {label}
      </Button>
    );
  return <>{children(() => setOpen(false))}</>;
}

/** Şube ekleme ve düzenleme formlarının ortak alanları */
function BranchFields({ v, fe, typeLocked }: { v: Record<string, string>; fe: Record<string, string>; typeLocked?: boolean }) {
  return (
    <>
      <Field label="Şube adı" htmlFor="b-name" error={fe.name} required>
        <Input id="b-name" name="name" defaultValue={v.name} aria-invalid={!!fe.name} />
      </Field>
      <Field label="Tür" htmlFor="b-type" hint={typeLocked ? "Tür sonradan değiştirilemez." : undefined}>
        <Select id="b-type" name="type" defaultValue={v.type ?? "sube"} disabled={typeLocked}>
          <option value="sube">Şube</option>
          <option value="transfer">Transfer merkezi</option>
        </Select>
      </Field>
      <Field label="Şehir" htmlFor="b-city" error={fe.city} required>
        <Input id="b-city" name="city" defaultValue={v.city} aria-invalid={!!fe.city} />
      </Field>
      <Field label="Telefon" htmlFor="b-phone" error={fe.phone} required>
        <Input id="b-phone" name="phone" defaultValue={v.phone} aria-invalid={!!fe.phone} />
      </Field>
      <Field label="Adres" htmlFor="b-address" error={fe.address} required className="sm:col-span-2">
        <Input id="b-address" name="address" defaultValue={v.address} aria-invalid={!!fe.address} />
      </Field>
      <Field label="Enlem" htmlFor="b-lat" error={fe.lat} required hint="Harita konumu (ör. 39.75)">
        <Input id="b-lat" name="lat" type="number" step="0.0001" defaultValue={v.lat} aria-invalid={!!fe.lat} />
      </Field>
      <Field label="Boylam" htmlFor="b-lng" error={fe.lng} required hint="Harita konumu (ör. 37.01)">
        <Input id="b-lng" name="lng" type="number" step="0.0001" defaultValue={v.lng} aria-invalid={!!fe.lng} />
      </Field>
    </>
  );
}

export function BranchForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addBranchAction, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    <Toggle label="Yeni Şube Ekle">
      {(close) => (
        <form action={action} className="grid w-full gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
          {v.ok && <div className="sm:col-span-2"><Alert tone="success">Şube eklendi.</Alert></div>}
          <BranchFields v={v} fe={fe} />
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={pending}>{pending ? "Kaydediliyor…" : "Kaydet"}</Button>
            <Button type="button" variant="ghost" onClick={close}>Kapat</Button>
          </div>
        </form>
      )}
    </Toggle>
  );
}

export function BranchEditForm({ branch }: { branch: Branch }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateBranchAction, {});
  const { id, name, type, city, address, phone, lat, lng } = branch;
  const v = state.values ?? { name, type, city, address, phone, lat: String(lat), lng: String(lng) };
  return (
    <form action={action} className="grid w-full gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
      <h2 className="font-semibold text-slate-900 sm:col-span-2">{name} bilgilerini düzenle</h2>
      {state.error && <div className="sm:col-span-2"><Alert tone="error">{state.error}</Alert></div>}
      <input type="hidden" name="id" value={id} />
      <BranchFields v={{ ...v, type }} fe={state.fieldErrors ?? {}} typeLocked />
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" disabled={pending}>{pending ? "Kaydediliyor…" : "Değişiklikleri Kaydet"}</Button>
        <Link href="/yonetici/subeler" className="inline-flex items-center rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Vazgeç</Link>
      </div>
    </form>
  );
}

export function StaffForm({ branches }: { branches: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addStaffAction, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    <Toggle label="Personel / Kurye Ekle">
      {(close) => (
        <form action={action} className="grid w-full gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
          {v.ok && <div className="sm:col-span-2"><Alert tone="success">Hesap oluşturuldu. Geçici parolayı kullanıcıya iletin.</Alert></div>}
          <Field label="Ad Soyad" htmlFor="s-name" error={fe.name} required>
            <Input id="s-name" name="name" defaultValue={v.name} aria-invalid={!!fe.name} />
          </Field>
          <Field label="Rol" htmlFor="s-role">
            <Select id="s-role" name="role" defaultValue={v.role ?? "sube"}>
              <option value="sube">Şube Personeli</option>
              <option value="kurye">Kurye</option>
            </Select>
          </Field>
          <Field label="E-posta" htmlFor="s-email" error={fe.email} required>
            <Input id="s-email" name="email" type="email" defaultValue={v.email} aria-invalid={!!fe.email} />
          </Field>
          <Field label="Telefon" htmlFor="s-phone" error={fe.phone} required>
            <Input id="s-phone" name="phone" type="tel" defaultValue={v.phone} aria-invalid={!!fe.phone} />
          </Field>
          <Field label="Geçici parola" htmlFor="s-password" error={fe.password} required hint="En az 8 karakter">
            <Input id="s-password" name="password" type="password" autoComplete="new-password" aria-invalid={!!fe.password} />
          </Field>
          <Field label="Şube" htmlFor="s-branch" error={fe.branchId} required>
            <Select id="s-branch" name="branchId" defaultValue={v.branchId ?? ""} aria-invalid={!!fe.branchId}>
              <option value="">Seçin</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </Select>
          </Field>
          <div className="flex gap-2 sm:col-span-2">
            <Button type="submit" disabled={pending}>{pending ? "Kaydediliyor…" : "Hesap Oluştur"}</Button>
            <Button type="button" variant="ghost" onClick={close}>Kapat</Button>
          </div>
        </form>
      )}
    </Toggle>
  );
}

export function TariffForm({ tariff }: { tariff: TariffRow[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateTariffAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4">
      {state.values?.ok && <Alert tone="success">Tarife güncellendi. Yeni fiyatlar oluşturulacak gönderilere uygulanır.</Alert>}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[420px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Desi aralığı</th>
              <th className="px-4 py-3">Ücret (TL)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tariff.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">
                  <label htmlFor={`t-${r.id}`} className="font-medium text-slate-800">{r.label}</label>
                </td>
                <td className="px-4 py-3">
                  <Input id={`t-${r.id}`} name={r.id} type="number" step="0.01" min="0" defaultValue={r.price} className="max-w-36" aria-invalid={!!fe[r.id]} />
                  {fe[r.id] && <p className="mt-1 text-xs text-rose-600">{fe[r.id]}</p>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Kaydediliyor…" : "Tarifeyi Kaydet"}</Button>
    </form>
  );
}
