"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Durum değişikliklerini sayfa yenilenmeden yansıtır (FR-10).
 * Birkaç saniyede bir GET /api/takip/:no uç noktasından gönderinin güncel durumu (JSON) istenir;
 * yalnızca durum değiştiğinde sayfa verisi sunucudan yeniden alınır. Sekme arka plandayken sorgu yapılmaz.
 */
export function AutoRefresh({ trackingNo, seconds = 5 }: { trackingNo: string; seconds?: number }) {
  const router = useRouter();
  const [last, setLast] = useState<Date | null>(null);
  const version = useRef<string | null>(null);

  useEffect(() => {
    let stopped = false;
    async function check() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(`/api/takip/${encodeURIComponent(trackingNo)}`, { cache: "no-store" });
        if (!res.ok || stopped) return;
        const data: { status: string; eventCount: number } = await res.json();
        const v = `${data.status}:${data.eventCount}`;
        if (version.current && version.current !== v) router.refresh();
        version.current = v;
        setLast(new Date());
      } catch {
        // Bağlantı geçici olarak koptuysa bir sonraki denemede tekrar sorgulanır
      }
    }
    check();
    const t = setInterval(check, seconds * 1000);
    return () => {
      stopped = true;
      clearInterval(t);
    };
  }, [router, seconds, trackingNo]);

  return (
    <p className="flex items-center gap-1.5 text-xs text-slate-500" aria-live="off">
      <RefreshCw size={12} className="animate-spin [animation-duration:3s]" aria-hidden />
      Canlı takip açık{last && ` · son kontrol ${last.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`}
    </p>
  );
}
