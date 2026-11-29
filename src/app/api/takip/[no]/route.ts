import { getBranch, getShipment } from "@/lib/data";
import { normalizeTrackingNo } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/status";

/**
 * GET /api/takip/:no — gönderinin güncel durumunu JSON olarak döndürür (trackShipment).
 * Takip sayfası bu uç noktayı birkaç saniyede bir sorgular; durum değiştiğinde sayfayı
 * yeniler (FR-10). Üyelik gerektirmez; kişisel bilgi (ad, adres, telefon) döndürülmez (NFR-09).
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/takip/[no]">) {
  const { no } = await ctx.params;
  const s = getShipment(normalizeTrackingNo(decodeURIComponent(no)));
  if (!s) {
    return Response.json({ error: "Gönderi bulunamadı." }, { status: 404 });
  }

  const last = s.history[s.history.length - 1];
  return Response.json(
    {
      trackingNo: s.trackingNo,
      status: s.status,
      statusLabel: STATUS_LABEL[s.status],
      lastUpdate: last?.date ?? s.createdAt,
      location: last?.branchId ? getBranch(last.branchId)?.name : undefined,
      estimatedDelivery: s.estimatedDelivery,
      eventCount: s.history.length,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
