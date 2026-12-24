import type { ShipmentStatus } from "./types";

export const STATUS_LABEL: Record<ShipmentStatus, string> = {
  OLUSTURULDU: "Gönderi Oluşturuldu",
  SUBEYE_TESLIM: "Şubeye Teslim Edildi",
  TRANSFER_MERKEZINDE: "Transfer Merkezinde",
  DOGRUDAN_YOLDA: "Varış Şubesine Yolda",
  VARIS_SUBESINDE: "Varış Şubesinde",
  DAGITIMDA: "Dağıtımda",
  TESLIM_EDILDI: "Teslim Edildi",
  TESLIM_EDILEMEDI: "Teslim Edilemedi",
  IADE: "İade Sürecinde",
};

/** Rozet renkleri (Tailwind sınıfları) */
export const STATUS_STYLE: Record<ShipmentStatus, string> = {
  OLUSTURULDU: "bg-slate-100 text-slate-700 ring-slate-200",
  SUBEYE_TESLIM: "bg-sky-50 text-sky-700 ring-sky-200",
  TRANSFER_MERKEZINDE: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  DOGRUDAN_YOLDA: "bg-teal-50 text-teal-700 ring-teal-200",
  VARIS_SUBESINDE: "bg-violet-50 text-violet-700 ring-violet-200",
  DAGITIMDA: "bg-amber-50 text-amber-800 ring-amber-200",
  TESLIM_EDILDI: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  TESLIM_EDILEMEDI: "bg-rose-50 text-rose-700 ring-rose-200",
  IADE: "bg-orange-50 text-orange-700 ring-orange-200",
};

/** Grafik renkleri: her durumun rengi sabittir ve birbirinden ayırt edilir */
export const STATUS_COLOR: Record<ShipmentStatus, string> = {
  OLUSTURULDU: "#64748b",
  SUBEYE_TESLIM: "#0ea5e9",
  TRANSFER_MERKEZINDE: "#4338ca",
  DOGRUDAN_YOLDA: "#5eead4",
  VARIS_SUBESINDE: "#c026d3",
  DAGITIMDA: "#f59e0b",
  TESLIM_EDILDI: "#1b7d4e",
  TESLIM_EDILEMEDI: "#e11d48",
  IADE: "#92400e",
};

/** Ana akış sırası (ilerleme çubuğu için) */
export const MAIN_FLOW: ShipmentStatus[] = [
  "OLUSTURULDU",
  "SUBEYE_TESLIM",
  "TRANSFER_MERKEZINDE",
  "VARIS_SUBESINDE",
  "DAGITIMDA",
  "TESLIM_EDILDI",
];

/** Şube personelinin QR okuttuktan sonra seçebileceği sonraki durumlar */
export const BRANCH_NEXT: Partial<Record<ShipmentStatus, ShipmentStatus[]>> = {
  OLUSTURULDU: ["SUBEYE_TESLIM"],
  // SUBEYE_TESLIM sonrası güzergâhı sistem belirler (bkz. lib/dispatch.ts ve "Sevk" sayfası)
  TRANSFER_MERKEZINDE: ["VARIS_SUBESINDE"],
  DOGRUDAN_YOLDA: ["VARIS_SUBESINDE"],
  TESLIM_EDILEMEDI: ["VARIS_SUBESINDE", "IADE"],
};

/** Durumu hangi şube güncelleyebilir: transfere kadar çıkış şubesi, sonrasında varış şubesi */
export function canBranchUpdate(s: { status: ShipmentStatus; originBranchId: string; destBranchId: string }, branchId: string | undefined): boolean {
  if (!branchId) return false;
  const atOrigin = s.status === "OLUSTURULDU" || s.status === "SUBEYE_TESLIM";
  return branchId === (atOrigin ? s.originBranchId : s.destBranchId);
}

export function flowIndex(s: ShipmentStatus): number {
  if (s === "TESLIM_EDILEMEDI") return MAIN_FLOW.indexOf("DAGITIMDA");
  if (s === "DOGRUDAN_YOLDA") return MAIN_FLOW.indexOf("TRANSFER_MERKEZINDE");
  if (s === "IADE") return MAIN_FLOW.indexOf("VARIS_SUBESINDE");
  return MAIN_FLOW.indexOf(s);
}

export const FAIL_REASONS = [
  "Alıcı adreste bulunamadı",
  "Adres hatalı veya eksik",
  "Alıcı teslimatı reddetti",
  "Doğrulama kodu alınamadı",
  "Diğer",
];
