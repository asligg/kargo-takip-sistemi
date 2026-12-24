import type { Metadata } from "next";
import Link from "next/link";
import { BranchEditForm, BranchForm } from "@/components/forms/admin-forms";
import { Alert, PageHeader } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { listBranches, listShipments, listUsers } from "@/lib/data";

export const metadata: Metadata = { title: "Şubeler" };

/** Şube ve transfer merkezi yönetimi (FR-19) */
export default async function AdminBranches({ searchParams }: PageProps<"/yonetici/subeler">) {
  await requireRole("yonetici");
  const { duzenle, guncellendi } = await searchParams;
  const branches = await listBranches();
  const editing = branches.find((b) => b.id === duzenle);
  const staff = (await listUsers()).filter((u) => u.branchId);
  const shipments = await listShipments();

  return (
    <>
      <PageHeader title="Şubeler" description="Şube ve transfer merkezlerini yönetin." />
      {guncellendi && !editing && <div className="mb-4"><Alert tone="success">Şube bilgileri güncellendi.</Alert></div>}
      <div className="mb-6">
        {editing ? <BranchEditForm key={editing.id} branch={editing} /> : <BranchForm />}
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Ad</th>
              <th className="px-4 py-3">Tür</th>
              <th className="px-4 py-3">Şehir</th>
              <th className="px-4 py-3">Telefon</th>
              <th className="px-4 py-3">Personel</th>
              <th className="px-4 py-3">Varış gönderisi</th>
              <th className="px-4 py-3"><span className="sr-only">İşlem</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {branches.map((b) => (
              <tr key={b.id}>
                <td className="px-4 py-3 font-medium text-slate-900">{b.name}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${b.type === "transfer" ? "bg-indigo-50 text-indigo-700" : "bg-brand-50 text-brand-700"}`}>
                    {b.type === "transfer" ? "Transfer merkezi" : "Şube"}
                  </span>
                </td>
                <td className="px-4 py-3">{b.city}</td>
                <td className="px-4 py-3">{b.phone}</td>
                <td className="px-4 py-3">{staff.filter((u) => u.branchId === b.id).length}</td>
                <td className="px-4 py-3">{shipments.filter((s) => s.destBranchId === b.id).length}</td>
                <td className="px-4 py-3 text-right">
                  <Link href={`/yonetici/subeler?duzenle=${b.id}`} aria-label={`${b.name} bilgilerini düzenle`} className="font-medium text-brand-700 hover:underline">
                    Düzenle
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
