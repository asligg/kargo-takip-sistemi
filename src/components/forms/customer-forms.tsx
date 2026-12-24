"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import type { FormState } from "@/app/actions/auth";
import { addAddressAction, updateProfileAction } from "@/app/actions/customer";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import type { Address } from "@/lib/types";
import { validateAddress } from "@/lib/validation";

export function ProfileForm({ name, email, phone }: { name: string; email: string; phone: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateProfileAction, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      {v.ok && <div className="sm:col-span-2"><Alert tone="success">Profil bilgileriniz güncellendi.</Alert></div>}
      <Field label="Ad Soyad" htmlFor="name" error={fe.name} required>
        <Input id="name" name="name" defaultValue={v.name ?? name} aria-invalid={!!fe.name} />
      </Field>
      <Field label="Cep telefonu" htmlFor="phone" error={fe.phone} required>
        <Input id="phone" name="phone" type="tel" defaultValue={v.phone ?? phone} aria-invalid={!!fe.phone} />
      </Field>
      <Field label="E-posta" htmlFor="email" hint="E-posta adresi değiştirilemez." className="sm:col-span-2">
        <Input id="email" value={email} disabled readOnly />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>{pending ? "Kaydediliyor…" : "Kaydet"}</Button>
      </div>
    </form>
  );
}

/** Adres ekleme ve düzenleme formlarının ortak alanları */
function AddressFields({ v, fe, cities }: { v: Record<string, string>; fe: Record<string, string>; cities: string[] }) {
  return (
    <>
        <Field label="Adres başlığı" htmlFor="title" error={fe.title} required>
          <Input id="title" name="title" placeholder="Ev, İş, Annem…" defaultValue={v.title} aria-invalid={!!fe.title} />
        </Field>
        <Field label="Ad Soyad" htmlFor="a-name" error={fe.name} required>
          <Input id="a-name" name="name" defaultValue={v.name} aria-invalid={!!fe.name} />
        </Field>
        <Field label="Telefon" htmlFor="a-phone" error={fe.phone} required>
          <Input id="a-phone" name="phone" type="tel" placeholder="05XX XXX XX XX" defaultValue={v.phone} aria-invalid={!!fe.phone} />
        </Field>
        <Field label="E-posta" htmlFor="a-email" error={fe.email}>
          <Input id="a-email" name="email" type="email" defaultValue={v.email} aria-invalid={!!fe.email} />
        </Field>
        <Field label="Şehir" htmlFor="a-city" error={fe.city} required>
          <Select id="a-city" name="city" defaultValue={v.city ?? ""} aria-invalid={!!fe.city}>
            <option value="">Seçin</option>
            {cities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="İlçe" htmlFor="a-district" error={fe.district} required>
          <Input id="a-district" name="district" defaultValue={v.district} aria-invalid={!!fe.district} />
        </Field>
        <Field label="Açık adres" htmlFor="a-address" error={fe.address} required className="sm:col-span-2">
          <Textarea id="a-address" name="address" rows={2} defaultValue={v.address} aria-invalid={!!fe.address} />
        </Field>
    </>
  );
}

/** Adres düzenleme: REST API'yi kullanır (PUT /api/adresler/:id, JSON) */
export function AddressEditForm({ address, cities }: { address: Address; cities: string[] }) {
  const router = useRouter();
  const { party: p } = address;
  const [v, setV] = useState<Record<string, string>>({
    title: address.title, name: p.name, phone: p.phone, email: p.email ?? "", city: p.city, district: p.district, address: p.address,
  });
  const [fe, setFe] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries([...new FormData(e.currentTarget)].map(([k, x]) => [k, String(x)]));
    setV(values);
    setError("");
    // İlk kontrol tarayıcıda yapılır; sunucu aynı kuralları yeniden uygular
    const { errors } = validateAddress(values);
    setFe(errors ?? {});
    if (errors) return;
    setPending(true);
    try {
      const res = await fetch(`/api/adresler/${encodeURIComponent(address.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (res.ok) {
        router.push("/musteri/adresler?guncellendi=1");
        router.refresh();
        return;
      }
      const body = await res.json();
      setFe(body.fieldErrors ?? {});
      setError(body.error);
    } catch {
      setError("Sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin.");
    }
    setPending(false);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
      <h2 className="font-semibold text-slate-900 sm:col-span-2">{address.title} adresini düzenle</h2>
      {error && <div className="sm:col-span-2"><Alert tone="error">{error}</Alert></div>}
      <AddressFields v={v} fe={fe} cities={cities.includes(p.city) ? cities : [p.city, ...cities]} />
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" disabled={pending}>{pending ? "Kaydediliyor…" : "Değişiklikleri Kaydet"}</Button>
        <Button type="button" variant="ghost" onClick={() => router.push("/musteri/adresler")}>Vazgeç</Button>
      </div>
    </form>
  );
}

export function AddressForm({ cities }: { cities: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addAddressAction, {});
  const [open, setOpen] = useState(false);
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};

  if (!open)
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden /> Yeni Adres Ekle
      </Button>
    );

  return (
    <form action={action} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
      {v.ok && <div className="sm:col-span-2"><Alert tone="success">Adres eklendi. Yeni bir adres daha ekleyebilirsiniz.</Alert></div>}
      <AddressFields v={v} fe={fe} cities={cities} />
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" disabled={pending}>{pending ? "Kaydediliyor…" : "Kaydet"}</Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Vazgeç</Button>
      </div>
    </form>
  );
}
