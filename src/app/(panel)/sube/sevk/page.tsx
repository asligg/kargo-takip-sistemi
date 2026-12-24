import type { Metadata } from "next";
import { DispatchList } from "@/components/forms/dispatch-list";
import { PageHeader } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { getBranch, listDispatchGroups } from "@/lib/data";

export const metadata: Metadata = { title: "Sevk" };

/** Otomatik sevk: güzergâhı sistem belirler, personel yalnızca sevki başlatır */
export default async function DispatchPage() {
  const user = await requireRole("sube");
  const [origin, groups] = await Promise.all([getBranch(user.branchId), listDispatchGroups(user.branchId!)]);

  return (
    <>
      <PageHeader
        title="Sevk"
        description="Aynı şubeye giden kargolar birlikte gönderilir. Güzergâhı sistem, biriken yüke göre en az CO₂ üretecek şekilde seçer (tahmini)."
      />
      <DispatchList
        rows={groups.map(({ dest, items, loadKg, plan }) => ({
          destId: dest.id,
          destName: dest.name,
          loadKg,
          items,
          stops: plan.mode === "ayni-sube" ? [dest.name] : [origin!.name, ...(plan.mode === "transfer" ? [plan.hub!.name] : []), dest.name],
          chosen: plan.mode,
          direct: plan.direct,
          transfer: plan.transfer,
          reason: plan.reason,
        }))}
      />
    </>
  );
}
