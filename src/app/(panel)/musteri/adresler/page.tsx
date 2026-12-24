import { MapPin, Pencil, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { removeAddressAction } from "@/app/actions/customer";
import { AddressEditForm, AddressForm } from "@/components/forms/customer-forms";
import { Alert, Card, EmptyState, PageHeader } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { listAddresses, listBranches } from "@/lib/data";

export const metadata: Metadata = { title: "Adres Defterim" };

/** Adres defteri yönetimi (FR-04) */
export default async function AddressesPage({ searchParams }: PageProps<"/musteri/adresler">) {
  const user = await requireRole("musteri");
  const { duzenle, guncellendi } = await searchParams;
  const addresses = await listAddresses(user.id);
  const editing = addresses.find((a) => a.id === duzenle);
  const cities = [...new Set((await listBranches()).map((b) => b.city))].sort((a, b) => a.localeCompare(b, "tr"));

  return (
    <>
      <PageHeader title="Adres Defterim" description="Sık kullandığınız adresleri kaydedin; gönderi oluştururken tek tıkla seçin." />
      <div className="space-y-6">
        {guncellendi && !editing && <Alert tone="success">Adres güncellendi.</Alert>}
        {editing ? <AddressEditForm key={editing.id} address={editing} cities={cities} /> : <AddressForm cities={cities} />}
        {addresses.length === 0 ? (
          <EmptyState icon={<MapPin size={36} />} title="Kayıtlı adresiniz yok" description="Yeni adres ekleyerek başlayın." />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {addresses.map((a) => (
              <li key={a.id}>
                <Card className="flex h-full flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">{a.title}</span>
                    <div className="flex gap-1">
                      <Link href={`/musteri/adresler?duzenle=${a.id}`} className="rounded-md p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-700" aria-label={`${a.title} adresini düzenle`}>
                        <Pencil size={16} />
                      </Link>
                      <form action={removeAddressAction}>
                        <input type="hidden" name="id" value={a.id} />
                        <button type="submit" className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={`${a.title} adresini sil`}>
                          <Trash2 size={16} />
                        </button>
                      </form>
                    </div>
                  </div>
                  <p className="mt-3 font-medium text-slate-900">{a.party.name}</p>
                  <p className="text-sm text-slate-600">{a.party.phone}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    {a.party.address}, {a.party.district}/{a.party.city}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
