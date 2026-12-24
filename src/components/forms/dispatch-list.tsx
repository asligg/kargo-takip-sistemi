"use client";

import { ArrowRight, Leaf } from "lucide-react";
import { useActionState } from "react";
import type { FormState } from "@/app/actions/auth";
import { dispatchAction } from "@/app/actions/shipments";
import { Button } from "@/components/ui/button";
import { Alert, Card, CardBody, EmptyState } from "@/components/ui/card";
import type { RouteOption } from "@/lib/dispatch";
import { formatKg } from "@/lib/green";

export interface DispatchRow {
  destId: string;
  destName: string;
  loadKg: number;
  items: { trackingNo: string; receiver: string }[];
  /** Kargonun izleyeceği duraklar (çıkış ve varış dahil) */
  stops: string[];
  chosen: "dogrudan" | "transfer" | "ayni-sube";
  direct: RouteOption;
  transfer?: RouteOption;
  reason: string;
}

function Option({ label, option, active }: { label: string; option: RouteOption; active: boolean }) {
  return (
    <div className={`rounded-lg p-3 ${active ? "bg-emerald-50 text-emerald-900" : "bg-slate-50 text-slate-500"}`}>
      <p className="flex items-center gap-1 text-xs font-medium">
        {active && <Leaf size={14} aria-hidden />}
        {label}
        {active && " · seçilen"}
      </p>
      <p className="mt-1 font-semibold">{formatKg(option.co2)} CO₂</p>
      <p className="text-xs">~{Math.round(option.km)} km</p>
    </div>
  );
}

/** Varış şubesine göre gruplanmış sevk listesi; güzergâh bilgi amaçlıdır, değiştirilemez */
export function DispatchList({ rows }: { rows: DispatchRow[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(dispatchAction, {});
  return (
    <div className="space-y-4">
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {state.values?.ok && <Alert tone="success">{state.values.ok}</Alert>}
      {rows.length === 0 && <EmptyState title="Sevk bekleyen gönderi yok" description="Şubeye teslim alınan gönderiler burada varış şubesine göre gruplanır." />}
      {rows.map((r) => (
        <Card key={r.destId}>
          <CardBody className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-900">{r.destName}</h2>
                <p className="text-sm text-slate-500">
                  {r.items.length} gönderi · {formatKg(r.loadKg)}
                </p>
              </div>
              <form action={action}>
                <input type="hidden" name="destBranchId" value={r.destId} />
                <Button type="submit" disabled={pending} aria-label={`${r.destName} gönderilerini sevk et`}>
                  {pending ? "İşleniyor…" : r.chosen === "ayni-sube" ? "Varış kaydı yap" : "Sevk et"}
                </Button>
              </form>
            </div>
            <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-800">
              {r.stops.map((s, i) => (
                <span key={s} className="flex items-center gap-2">
                  {i > 0 && <ArrowRight size={14} className="text-slate-400" aria-hidden />}
                  {s}
                </span>
              ))}
            </p>
            {r.chosen !== "ayni-sube" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Option label="Doğrudan araç" option={r.direct} active={r.chosen === "dogrudan"} />
                {r.transfer && <Option label="Transfer merkezi" option={r.transfer} active={r.chosen === "transfer"} />}
              </div>
            )}
            <p className="text-sm text-slate-600">{r.reason}</p>
            <details className="text-sm">
              <summary className="cursor-pointer font-medium text-brand-700">Gönderileri göster</summary>
              <ul className="mt-2 space-y-1 text-slate-600">
                {r.items.map((i) => (
                  <li key={i.trackingNo}>
                    <span className="font-mono">{i.trackingNo}</span> · {i.receiver}
                  </li>
                ))}
              </ul>
            </details>
          </CardBody>
        </Card>
      ))}
    </div>
  );
}
