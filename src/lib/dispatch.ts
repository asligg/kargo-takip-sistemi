/**
 * Otomatik sevk kararı: aynı varış şubesine gidecek kargolar birlikte değerlendirilir ve toplamda
 * en az CO₂ üreten güzergâh seçilir. Personel güzergâh seçmez.
 *
 * - Transfer: kargo, merkezler arasında zaten çalışan dolu kamyonlara eklenir; salım yüke ve yola göre artar.
 * - Doğrudan: yalnızca bu kargolar için araç kaldırılır; araç boş da olsa yolun tamamının salımı üretilir.
 *
 * Bu yüzden az kargo transferle, yeterince yük birikince doğrudan araçla gider. Katsayılar yaklaşıktır.
 */
import { haversineKm, LINEHAUL_KG_PER_TKM, ROAD_FACTOR } from "./green";
import type { Branch } from "./types";

/** Hafif ticari aracın km başına salımı (kg CO₂) ve taşıma kapasitesi (kg) */
const VAN_KG_PER_KM = 0.25;
const VAN_CAPACITY_KG = 1000;

export interface RouteOption {
  km: number;
  co2: number;
}

export interface DispatchPlan {
  /** ayni-sube: kargo zaten varış şubesinde · dogrudan: araç doğrudan gider · transfer: merkez üzerinden gider */
  mode: "ayni-sube" | "dogrudan" | "transfer";
  hub?: Branch;
  direct: RouteOption;
  transfer?: RouteOption;
  reason: string;
}

/** Taşımada esas alınan ağırlık: kg ve desiden büyük olanı */
export const loadOf = (p: { weightKg: number; desi: number }) => Math.max(p.weightKg, p.desi);

export function planDispatch(origin: Branch, dest: Branch, hubs: Branch[], loadKg: number): DispatchPlan {
  const directKm = haversineKm(origin, dest) * ROAD_FACTOR;
  const direct = { km: directKm, co2: directKm * VAN_KG_PER_KM * Math.max(1, Math.ceil(loadKg / VAN_CAPACITY_KG)) };
  if (origin.id === dest.id) return { mode: "ayni-sube", direct: { km: 0, co2: 0 }, reason: "Kargo zaten varış şubesinde." };

  let hub: Branch | undefined;
  let hubKm = Infinity;
  for (const h of hubs) {
    const km = (haversineKm(origin, h) + haversineKm(h, dest)) * ROAD_FACTOR;
    if (km < hubKm) [hub, hubKm] = [h, km];
  }
  const transfer = hub && { km: hubKm, co2: hubKm * (loadKg / 1000) * LINEHAUL_KG_PER_TKM };

  if (origin.city === dest.city) return { mode: "dogrudan", direct, transfer, reason: "İki şube aynı şehirde." };
  if (!hub || !transfer) return { mode: "dogrudan", direct, reason: "Tanımlı transfer merkezi yok." };
  if (direct.co2 <= transfer.co2) return { mode: "dogrudan", direct, transfer, reason: "Biriken yük doğrudan araç için yeterli; bu yol daha az CO₂ üretiyor." };
  return { mode: "transfer", hub, direct, transfer, reason: "Yük doğrudan araç için az; merkez kamyonlarıyla taşımak daha az CO₂ üretiyor." };
}
