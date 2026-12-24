/**
 * Veri erişim katmanı (PostgreSQL + Prisma).
 * Sayfalar ve Server Actions veriye yalnızca bu dosyadaki fonksiyonlar üzerinden erişir;
 * veritabanı satırları burada uygulamanın tiplerine (lib/types.ts) dönüştürülür.
 */
import "server-only";
import { randomInt } from "node:crypto";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "./db";
import { type DispatchPlan, loadOf, planDispatch } from "./dispatch";
import { PREF_LABEL } from "./delivery-pref";
import { formatDate } from "./format";
import { estimateCo2, GREEN_POINTS, nextGreenDate } from "./green";
import { appUrl, canMail, isRecordOnly, scheduleOutboxDelivery } from "./mail";
import { STATUS_LABEL } from "./status";
import type { Address, Branch, ContactMessage, DeliveryPref, Rating, Role, Shipment, ShipmentStatus, TariffRow, User } from "./types";

export const MAX_CODE_ATTEMPTS = 3;

/* ---------------- Satır → uygulama tipi dönüşümleri ---------------- */

type UserRow = Prisma.UserGetPayload<object>;
type BranchRow = Prisma.BranchGetPayload<object>;
const SHIPMENT_INCLUDE = {
  history: { orderBy: [{ date: "asc" }, { id: "asc" }] },
  deliveryPref: true,
  rating: true,
} satisfies Prisma.ShipmentInclude;
type ShipmentRow = Prisma.ShipmentGetPayload<{ include: typeof SHIPMENT_INCLUDE }>;

const opt = <T,>(v: T | null): T | undefined => (v === null ? undefined : v);

function toUser(u: UserRow): User {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    branchId: opt(u.branchId),
    active: u.active,
    greenPoints: u.role === "musteri" ? u.greenPoints : undefined,
  };
}

function toBranch(b: BranchRow): Branch {
  return { id: b.id, name: b.name, city: b.city, type: b.type, address: b.address, phone: b.phone, lat: b.lat, lng: b.lng, greenDay: opt(b.greenDay) };
}

function toShipment(s: ShipmentRow): Shipment {
  return {
    trackingNo: s.trackingNo,
    customerId: opt(s.customerId),
    sender: { name: s.senderName, phone: s.senderPhone, email: opt(s.senderEmail), city: s.senderCity, district: s.senderDistrict, address: s.senderAddress },
    receiver: {
      name: s.receiverName,
      phone: s.receiverPhone,
      email: opt(s.receiverEmail),
      city: s.receiverCity,
      district: s.receiverDistrict,
      address: s.receiverAddress,
      lat: opt(s.receiverLat),
      lng: opt(s.receiverLng),
    },
    pkg: { weightKg: s.weightKg, desi: s.desi, type: s.packageType, description: opt(s.description) },
    price: s.price,
    originBranchId: s.originBranchId,
    destBranchId: s.destBranchId,
    status: s.status,
    courierId: opt(s.courierId),
    history: s.history.map((e) => ({ status: e.status, date: e.date.toISOString(), branchId: opt(e.branchId), note: opt(e.note) })),
    createdAt: s.createdAt.toISOString(),
    estimatedDelivery: s.estimatedDelivery,
    rating: s.rating ? { delivery: s.rating.delivery, courier: s.rating.courier, comment: opt(s.rating.comment) } : undefined,
    deliveryPref: s.deliveryPref
      ? { option: s.deliveryPref.option, date: opt(s.deliveryPref.date), neighbor: opt(s.deliveryPref.neighbor), updatedAt: s.deliveryPref.updatedAt.toISOString() }
      : undefined,
    greenDiscount: opt(s.greenDiscount),
    greenAwarded: opt(s.greenAwarded),
  };
}

/* ---------------- Şubeler ---------------- */

/** Şube listesi bir istek boyunca tek kez okunur (React cache) */
export const listBranches = cache(async (): Promise<Branch[]> => {
  const rows = await prisma.branch.findMany({ orderBy: [{ type: "desc" }, { city: "asc" }, { name: "asc" }] });
  return rows.map(toBranch);
});

export async function getBranch(id: string | undefined): Promise<Branch | undefined> {
  if (!id) return undefined;
  return (await listBranches()).find((b) => b.id === id);
}

/** Şube kimliği → şube eşlemesi (listelerde tek tek sorgu yapmamak için) */
export async function branchMap(): Promise<Map<string, Branch>> {
  return new Map((await listBranches()).map((b) => [b.id, b]));
}

export async function addBranch(b: Omit<Branch, "id">): Promise<Branch> {
  return toBranch(await prisma.branch.create({ data: { ...b, greenDay: b.greenDay ?? null } }));
}

/** Şube bilgilerini günceller. Tür değişmez: personeli ve gönderileri olan bir şube transfer merkezine çevrilemez. */
export async function updateBranch(id: string, b: Pick<Branch, "name" | "city" | "address" | "phone" | "lat" | "lng">): Promise<boolean> {
  const { name, city, address, phone, lat, lng } = b;
  const r = await prisma.branch.updateMany({ where: { id }, data: { name, city, address, phone, lat, lng } });
  return r.count > 0;
}

/** Şubeyi siler; personeli, gönderisi veya durum kaydı olan şube silinmez (tek sorguda kontrol edilir) */
export async function removeBranch(id: string): Promise<boolean> {
  const none = { none: {} };
  const r = await prisma.branch.deleteMany({ where: { id, staff: none, outgoing: none, incoming: none, statusEvents: none } });
  return r.count > 0;
}

/* ---------------- Kullanıcılar ---------------- */

export async function listUsers(role?: Role): Promise<User[]> {
  const rows = await prisma.user.findMany({ where: role ? { role } : undefined, orderBy: { name: "asc" } });
  return rows.map(toUser);
}

export const getUser = cache(async (id: string): Promise<User | undefined> => {
  const u = await prisma.user.findUnique({ where: { id } });
  return u ? toUser(u) : undefined;
});

export async function findUserByEmail(email: string): Promise<User | undefined> {
  const u = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  return u ? toUser(u) : undefined;
}

export async function addUser(u: Omit<User, "id" | "active" | "greenPoints">, passwordHash: string): Promise<User> {
  const row = await prisma.user.create({
    data: { name: u.name, email: u.email.trim().toLowerCase(), phone: u.phone, role: u.role, branchId: u.branchId || null, passwordHash },
  });
  return toUser(row);
}

export async function toggleUser(id: string) {
  const u = await prisma.user.findUnique({ where: { id } });
  if (u) await prisma.user.update({ where: { id }, data: { active: !u.active } });
}

export async function updateUser(id: string, patch: Partial<Pick<User, "name" | "phone">>) {
  await prisma.user.update({ where: { id }, data: patch });
}

/* ---------------- Giriş doğrulama için kimlik bilgileri ---------------- */

export async function getPasswordChangedAt(userId: string): Promise<Date | null> {
  return (await prisma.user.findUnique({ where: { id: userId }, select: { passwordChangedAt: true } }))?.passwordChangedAt ?? null;
}

export async function getCredentials(email: string) {
  return prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, passwordHash: true, failedLogins: true, lockedUntil: true },
  });
}

export async function setLoginState(userId: string, failedLogins: number, lockedUntil: Date | null) {
  await prisma.user.update({ where: { id: userId }, data: { failedLogins, lockedUntil } });
}

/* ---------------- Adres defteri ---------------- */

type AddressFields = { title: string; name: string; phone: string; email: string; city: string; district: string; address: string };

function toAddress(a: Prisma.AddressGetPayload<object>): Address {
  return {
    id: a.id,
    title: a.title,
    party: { name: a.name, phone: a.phone, email: opt(a.email), city: a.city, district: a.district, address: a.address, lat: opt(a.lat), lng: opt(a.lng) },
  };
}

export async function listAddresses(userId: string): Promise<Address[]> {
  return (await prisma.address.findMany({ where: { userId }, orderBy: { title: "asc" } })).map(toAddress);
}

// Aşağıdaki işlemlerde userId koşulu, kullanıcının yalnızca kendi adresine erişmesini sağlar

export async function getAddress(userId: string, id: string): Promise<Address | undefined> {
  const a = await prisma.address.findFirst({ where: { id, userId } });
  return a ? toAddress(a) : undefined;
}

export async function addAddress(userId: string, a: AddressFields): Promise<Address> {
  return toAddress(await prisma.address.create({ data: { ...a, email: a.email || null, userId } }));
}

export async function updateAddress(userId: string, id: string, a: AddressFields): Promise<Address | undefined> {
  const old = await prisma.address.findFirst({ where: { id, userId } });
  if (!old) return undefined;
  // Adres değiştiyse eski harita konumu artık geçerli değildir
  const moved = old.address !== a.address || old.district !== a.district || old.city !== a.city;
  await prisma.address.updateMany({ where: { id, userId }, data: { ...a, email: a.email || null, ...(moved ? { lat: null, lng: null } : {}) } });
  return getAddress(userId, id);
}

export async function removeAddress(userId: string, id: string): Promise<boolean> {
  return (await prisma.address.deleteMany({ where: { id, userId } })).count > 0;
}

/* ---------------- Tarife ---------------- */

export async function getTariff(): Promise<TariffRow[]> {
  const rows = await prisma.tariffRow.findMany({ orderBy: { minDesi: "asc" } });
  return rows.map((r) => ({ id: r.id, label: r.label, minDesi: r.minDesi, maxDesi: r.maxDesi, price: r.price }));
}

export async function updateTariff(prices: Record<string, number>) {
  await prisma.$transaction(Object.entries(prices).map(([id, price]) => prisma.tariffRow.update({ where: { id }, data: { price } })));
}

/* ---------------- Gönderiler ---------------- */

async function findShipments(where?: Prisma.ShipmentWhereInput): Promise<Shipment[]> {
  const rows = await prisma.shipment.findMany({ where, include: SHIPMENT_INCLUDE, orderBy: { createdAt: "desc" } });
  return rows.map(toShipment);
}

export async function listShipments(): Promise<Shipment[]> {
  return findShipments();
}

export const getShipment = cache(async (trackingNo: string): Promise<Shipment | undefined> => {
  const s = await prisma.shipment.findUnique({ where: { trackingNo }, include: SHIPMENT_INCLUDE });
  return s ? toShipment(s) : undefined;
});

/** Gönderinin en son bulunduğu şube */
export function currentBranchId(s: Shipment): string {
  return [...s.history].reverse().find((e) => e.branchId)?.branchId ?? s.originBranchId;
}

/** "Kargolarım": müşterinin gönderdiği ve kendisine gelen gönderiler (FR-11) */
export async function listCustomerShipments(user: User) {
  const email = user.email.toLowerCase();
  const all = await findShipments({ OR: [{ customerId: user.id }, { receiverEmail: { equals: email, mode: "insensitive" } }] });
  return {
    sent: all.filter((s) => s.customerId === user.id),
    incoming: all.filter((s) => s.receiver.email?.toLowerCase() === email),
  };
}

/** Şubede bulunan veya şubeye gelecek gönderiler */
export async function listBranchShipments(branchId: string) {
  const all = await findShipments({ OR: [{ originBranchId: branchId }, { destBranchId: branchId }, { history: { some: { branchId } } }] });
  const arrived = (s: Shipment) => s.destBranchId === branchId && (s.status === "VARIS_SUBESINDE" || s.status === "TESLIM_EDILEMEDI");
  const pickup = (s: Shipment) => arrived(s) && s.deliveryPref?.option === "SUBEDEN";
  return {
    here: all.filter((s) => currentBranchId(s) === branchId && !arrived(s) && !["TESLIM_EDILDI", "DAGITIMDA", "DOGRUDAN_YOLDA", "IADE"].includes(s.status)),
    /** Bu şubeye doğru yolda olanlar (ulaşınca varış kaydı yapılır) */
    incoming: all.filter((s) => s.destBranchId === branchId && (s.status === "TRANSFER_MERKEZINDE" || s.status === "DOGRUDAN_YOLDA")),
    awaitingAssign: all.filter((s) => arrived(s) && !pickup(s)),
    /** Alıcının şubeden teslim almayı seçtiği gönderiler (kuryeye atanmaz) */
    awaitingPickup: all.filter(pickup),
    outForDelivery: all.filter((s) => s.destBranchId === branchId && s.status === "DAGITIMDA"),
  };
}

export async function listCourierShipments(courierId: string): Promise<Shipment[]> {
  return findShipments({ courierId, status: { in: ["DAGITIMDA", "TESLIM_EDILEMEDI", "TESLIM_EDILDI"] } });
}

/** Takip numarası: KT + YYYYMMDD + en az 2 haneli sıra (ör. KT2026112903) */
async function nextTrackingNo(): Promise<string> {
  const d = new Date();
  const prefix = `KT${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  // Sıra sayı olarak karşılaştırılır: metin sıralamasında "99", "100"den büyük sayılır ve aynı numara tekrar üretilirdi
  const [{ max }] = await prisma.$queryRaw<{ max: number | null }[]>`
    SELECT MAX(CAST(SUBSTRING("trackingNo" FROM 11) AS INTEGER)) AS max FROM "Shipment" WHERE "trackingNo" LIKE ${`${prefix}%`}`;
  const seq = (max ?? 0) + 1;
  return `${prefix}${String(seq).padStart(2, "0")}`;
}

/** Kullanılmak istenen yeşil puan artık hesapta yok (ör. aynı anda başka bir gönderide kullanıldı) */
export class GreenPointsError extends Error {}

/**
 * Gönderiyi oluşturur. Yeşil puan kullanılıyorsa puan düşme ve kayıt aynı transaction içinde yapılır:
 * gönderi oluşturulamazsa puan da düşmez.
 */
export async function createShipment(
  input: Omit<Shipment, "trackingNo" | "status" | "history" | "createdAt" | "estimatedDelivery">,
  spend?: { userId: string; points: number },
): Promise<Shipment> {
  const eta = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const { sender: snd, receiver: rcv, pkg } = input;
  // Aynı anda iki gönderi aynı numarayı alırsa (benzersizlik ihlali) yeni numarayla tekrar denenir
  for (let attempt = 0; ; attempt++) {
    const trackingNo = await nextTrackingNo();
    try {
      const row = await prisma.$transaction(async (tx) => {
        if (spend) {
          const spent = await tx.user.updateMany({
            where: { id: spend.userId, greenPoints: { gte: spend.points } },
            data: { greenPoints: { decrement: spend.points } },
          });
          if (spent.count === 0) throw new GreenPointsError();
        }
        return tx.shipment.create({
          data: {
            trackingNo,
            estimatedDelivery: eta,
            senderName: snd.name, senderPhone: snd.phone, senderEmail: snd.email ?? null, senderCity: snd.city, senderDistrict: snd.district, senderAddress: snd.address,
            receiverName: rcv.name, receiverPhone: rcv.phone, receiverEmail: rcv.email?.toLowerCase() ?? null, receiverCity: rcv.city, receiverDistrict: rcv.district,
            receiverAddress: rcv.address, receiverLat: rcv.lat ?? null, receiverLng: rcv.lng ?? null,
            packageType: pkg.type, weightKg: pkg.weightKg, desi: pkg.desi, description: pkg.description ?? null,
            price: input.price,
            greenDiscount: input.greenDiscount ?? null,
            customerId: input.customerId ?? null,
            originBranchId: input.originBranchId,
            destBranchId: input.destBranchId,
            history: { create: { status: "OLUSTURULDU", note: "Gönderi oluşturuldu." } },
          },
          include: SHIPMENT_INCLUDE,
        });
      });
      return toShipment(row);
    } catch (e) {
      if (attempt < 3 && (e as { code?: string }).code === "P2002") continue;
      throw e;
    }
  }
}

/** Durum güncelleme (FR-12): durum geçmişine kayıt eklenir, alıcıya bildirim gönderilir (FR-17). */
export async function updateStatus(trackingNo: string, status: ShipmentStatus, branchId?: string, note?: string, tx: Prisma.TransactionClient = prisma) {
  const s = await tx.shipment.update({
    where: { trackingNo },
    data: { status, history: { create: { status, branchId: branchId ?? null, note: note ?? null } } },
    select: { receiverEmail: true, receiverName: true, estimatedDelivery: true, deliveryCode: { select: { code: true } } },
  });
  if (s.receiverEmail) {
    const branch = branchId ? (await tx.branch.findUnique({ where: { id: branchId }, select: { name: true } }))?.name : undefined;
    await tx.notification.create({
      data: {
        to: s.receiverEmail,
        subject: status === "DAGITIMDA" ? `${trackingNo}: kargonuz dağıtımda, teslimat kodunuz` : `${trackingNo} numaralı gönderinizin durumu güncellendi`,
        body: statusMailText(trackingNo, status, s.receiverName, { branch, note, code: s.deliveryCode?.code, eta: s.estimatedDelivery }),
        trackingNo,
      },
    });
    scheduleOutboxDelivery();
  }
}

/** Durum değişikliği e-postasının metni (FR-14, FR-17; teslimden sonra puanlama bağlantısı) */
function statusMailText(no: string, status: ShipmentStatus, name: string, o: { branch?: string; note?: string; code?: string; eta: string }): string {
  const lines = [`Merhaba ${name},`, `${no} numaralı gönderinizin yeni durumu: ${STATUS_LABEL[status]}${o.branch ? ` (${o.branch})` : ""}.`];
  if (status === "DAGITIMDA" && o.code) {
    lines.push(`Kargonuz bugün kurye ile adresinize getirilecek. Teslimat doğrulama kodunuz: ${o.code}\nBu kodu yalnızca kargonuzu teslim alırken kuryeye söyleyin.`);
  } else if (status === "TESLIM_EDILDI") {
    lines.push(`Kargonuz teslim edildi. Teslimatı ve kuryeyi değerlendirmek için (Yeşil Kargo hesabınızla giriş yaparak):\n${appUrl(`/musteri/gonderi/${no}`)}`);
  } else if (status === "TESLIM_EDILEMEDI") {
    lines.push(`Kargonuz teslim edilemedi${o.note ? `: ${o.note}` : ""}. Teslimatı yeniden planlamak için:\n${appUrl(`/teslimat-yonet/${no}`)}`);
  } else if (status !== "IADE") {
    lines.push(`Tahmini teslim tarihi: ${formatDate(o.eta)}. Evde olmayacaksanız teslimatı yönetebilirsiniz:\n${appUrl(`/teslimat-yonet/${no}`)}`);
  }
  lines.push(`Gönderinizi takip etmek için:\n${appUrl(`/takip/${no}`)}`);
  return lines.join("\n\n");
}

/* ---------------- Otomatik sevk ---------------- */

export interface DispatchGroup {
  dest: Branch;
  items: { trackingNo: string; receiver: string }[];
  loadKg: number;
  plan: DispatchPlan;
}

/** Şubede sevk bekleyen gönderiler, varış şubesine göre gruplanmış ve güzergâhı hesaplanmış olarak */
export async function listDispatchGroups(originId: string, destId?: string, tx: Prisma.TransactionClient = prisma): Promise<DispatchGroup[]> {
  const branches = await branchMap();
  const origin = branches.get(originId);
  if (!origin) return [];
  const hubs = [...branches.values()].filter((b) => b.type === "transfer");
  const rows = await tx.shipment.findMany({
    where: { originBranchId: originId, destBranchId: destId, status: "SUBEYE_TESLIM" },
    select: { trackingNo: true, receiverName: true, weightKg: true, desi: true, destBranchId: true },
    orderBy: { trackingNo: "asc" },
  });
  const byDest = Map.groupBy(rows, (r) => r.destBranchId);
  return [...byDest]
    .map(([id, list]) => {
      const dest = branches.get(id)!;
      const loadKg = list.reduce((t, r) => t + loadOf(r), 0);
      return { dest, loadKg, items: list.map((r) => ({ trackingNo: r.trackingNo, receiver: r.receiverName })), plan: planDispatch(origin, dest, hubs, loadKg) };
    })
    .sort((a, b) => b.loadKg - a.loadKg);
}

/** Varış şubesine bekleyen tüm gönderileri sevk eder; güzergâh sevk anındaki yüke göre yeniden hesaplanır */
export async function dispatchTo(originId: string, destId: string): Promise<{ count: number; plan: DispatchPlan; dest: Branch } | null> {
  return prisma.$transaction(
    async (tx) => {
      const [g] = await listDispatchGroups(originId, destId, tx);
      if (!g) return null;
      const { plan, dest } = g;
      const [status, branchId, note] = (
        {
          "ayni-sube": ["VARIS_SUBESINDE", dest.id, "Gönderi zaten varış şubesinde."],
          dogrudan: ["DOGRUDAN_YOLDA", originId, `Doğrudan araçla ${dest.name} yönüne sevk edildi.`],
          transfer: ["TRANSFER_MERKEZINDE", plan.hub?.id, `${dest.name} yönüne transfer merkezi üzerinden sevk edildi.`],
        } as const
      )[plan.mode];
      let count = 0;
      for (const { trackingNo } of g.items) {
        // Aynı anda iki kez "Sevk et" denirse gönderi yalnızca bir kez işlenir
        const claimed = await tx.shipment.updateMany({ where: { trackingNo, status: "SUBEYE_TESLIM" }, data: { status } });
        if (claimed.count === 0) continue;
        await updateStatus(trackingNo, status, branchId, note, tx);
        count++;
      }
      return count ? { count, plan, dest } : null;
    },
    { timeout: 30_000 },
  );
}

const newCode = () => String(randomInt(100000, 1000000));

/**
 * Kuryeye atama (FR-13): durum Dağıtımda olur, alıcıya 6 haneli doğrulama kodu gönderilir (FR-14).
 * Yalnızca bu şubeye ulaşmış ve şubeden teslim alınmayacak gönderiler atanır; atanan gönderi sayısını döndürür.
 */
export async function assignCourier(trackingNos: string[], courierId: string, branchId: string): Promise<number> {
  const courier = await getUser(courierId);
  return prisma.$transaction(async (tx) => {
    let assigned = 0;
    for (const no of new Set(trackingNos)) {
      const ok = await tx.shipment.updateMany({
        where: {
          trackingNo: no,
          destBranchId: branchId,
          status: { in: ["VARIS_SUBESINDE", "TESLIM_EDILEMEDI"] },
          OR: [{ deliveryPref: null }, { deliveryPref: { option: { not: "SUBEDEN" } } }],
        },
        data: { courierId },
      });
      if (ok.count === 0) continue;
      assigned++;
      await tx.deliveryCode.upsert({ where: { trackingNo: no }, create: { trackingNo: no, code: newCode() }, update: { code: newCode(), attempts: 0 } });
      await updateStatus(no, "DAGITIMDA", branchId, courier ? `Kurye: ${courier.name}` : undefined, tx);
    }
    return assigned;
  });
}

export type DeliveryResult = { ok: true } | { ok: false; error: string; attemptsLeft: number };

/** Şubeden teslim alınabilir mi? (alıcı "şubeden alacağım" dedi ve kargo varış şubesinde) */
export const isPickupReady = (s: Shipment) => s.deliveryPref?.option === "SUBEDEN" && (s.status === "VARIS_SUBESINDE" || s.status === "TESLIM_EDILEMEDI");

/**
 * Doğrulama kodlu teslimat (FR-15).
 * Kurye adreste ("Dağıtımda" gönderi) veya şube personeli şubede ("şubeden alacağım" tercihi) teslim eder.
 */
export async function completeDelivery(trackingNo: string, code: string, at: "adres" | "sube" = "adres"): Promise<DeliveryResult> {
  const s = await getShipment(trackingNo);
  if (!s) return { ok: false, error: "Gönderi bulunamadı.", attemptsLeft: 0 };
  if (at === "adres" && s.status !== "DAGITIMDA") return { ok: false, error: "Gönderi dağıtımda değil.", attemptsLeft: 0 };
  if (at === "sube" && !isPickupReady(s)) return { ok: false, error: "Bu gönderi şubeden teslim için hazır değil.", attemptsLeft: 0 };
  const dc = await prisma.deliveryCode.findUnique({ where: { trackingNo } });
  if (!dc) return { ok: false, error: "Bu gönderi için doğrulama kodu üretilmemiş.", attemptsLeft: 0 };
  if (dc.attempts >= MAX_CODE_ATTEMPTS) {
    return { ok: false, error: "Deneme hakkı doldu. Gönderiyi 'Teslim Edilemedi' olarak işaretleyin.", attemptsLeft: 0 };
  }
  if (dc.code !== code) {
    await prisma.deliveryCode.update({ where: { trackingNo }, data: { attempts: { increment: 1 } } });
    const left = MAX_CODE_ATTEMPTS - dc.attempts - 1;
    return { ok: false, error: `Doğrulama kodu hatalı. Kalan deneme: ${left}`, attemptsLeft: left };
  }
  const note =
    at === "sube" ? "Alıcı şubeden doğrulama kodu ile teslim aldı."
    : s.deliveryPref?.option === "KOMSU" ? `Doğrulama kodu ile komşuya teslim edildi (${s.deliveryPref.neighbor}).`
    : "Doğrulama kodu ile teslim edildi.";
  await prisma.$transaction(async (tx) => {
    await awardGreenPoints(s, tx);
    await updateStatus(trackingNo, "TESLIM_EDILDI", s.destBranchId, note, tx);
    await tx.deliveryCode.delete({ where: { trackingNo } });
  });
  return { ok: true };
}

/* ---------------- Alıcı kontrolü ve Yeşil Kargo ---------------- */

/**
 * Alıcının teslimat tercihini kaydeder ("Kargom yolda, planım değişti").
 * Yeşil gün seçilirse tarih varış şubesinin toplu dağıtım gününe göre belirlenir;
 * "şubeden alacağım" seçilirse doğrulama kodu hemen üretilip alıcıya gönderilir.
 */
export async function setDeliveryPref(trackingNo: string, pref: Omit<DeliveryPref, "updatedAt">) {
  const s = await getShipment(trackingNo);
  if (!s) return;
  const p = { ...pref };
  if (p.option === "YESIL_GUN") p.date = nextGreenDate((await getBranch(s.destBranchId))!);

  await prisma.$transaction(async (tx) => {
    if (p.date) await tx.shipment.update({ where: { trackingNo }, data: { estimatedDelivery: p.date } });
    if (p.option === "SUBEDEN") {
      await tx.deliveryCode.upsert({ where: { trackingNo }, create: { trackingNo, code: newCode() }, update: { attempts: 0 } });
    } else if (s.deliveryPref?.option === "SUBEDEN") {
      await tx.deliveryCode.deleteMany({ where: { trackingNo } }); // kod kurye atamasında yeniden üretilir
    }
    if (p.option === "ADRES") {
      await tx.deliveryPreference.deleteMany({ where: { trackingNo } });
    } else {
      const data = { option: p.option, date: p.date ?? null, neighbor: p.neighbor ?? null, updatedAt: new Date() };
      await tx.deliveryPreference.upsert({ where: { trackingNo }, create: { trackingNo, ...data }, update: data });
    }
    if (s.receiver.email) {
      const code = p.option === "SUBEDEN" ? (await tx.deliveryCode.findUnique({ where: { trackingNo } }))?.code : undefined;
      const lines = [
        `Merhaba ${s.receiver.name},`,
        `${trackingNo} numaralı gönderiniz için teslimat tercihiniz kaydedildi: ${PREF_LABEL[p.option]}${p.date ? ` (${formatDate(p.date)})` : ""}${p.neighbor ? ` – ${p.neighbor}` : ""}.`,
      ];
      if (code) lines.push(`Kargonuz varış şubesine ulaştığında şubeden teslim alabilirsiniz. Teslim için doğrulama kodunuz: ${code}`);
      lines.push(`Gönderinizi takip etmek için:\n${appUrl(`/takip/${trackingNo}`)}`);
      await tx.notification.create({ data: { to: s.receiver.email, subject: `${trackingNo} için teslimat tercihiniz kaydedildi`, body: lines.join("\n\n"), trackingNo } });
    }
  });
  scheduleOutboxDelivery();
}

function co2(s: Shipment, branches: Map<string, Branch>) {
  return estimateCo2(branches.get(s.originBranchId)!, branches.get(s.destBranchId)!, s.pkg.weightKg, s.pkg.desi, s.deliveryPref?.option);
}

/** Gönderinin tahmini karbon ayak izi (alıcının tercihine göre) */
export async function shipmentCo2(s: Shipment) {
  return co2(s, await branchMap());
}

/** Teslimatta yeşil tercih yapan üye alıcıya puan verir */
async function awardGreenPoints(s: Shipment, tx: Prisma.TransactionClient) {
  const pts = GREEN_POINTS[s.deliveryPref?.option ?? "ADRES"];
  if (!pts || !s.receiver.email) return;
  const user = await tx.user.findUnique({ where: { email: s.receiver.email.toLowerCase() } });
  if (!user || user.role !== "musteri") return;
  await tx.user.update({ where: { id: user.id }, data: { greenPoints: { increment: pts } } });
  await tx.shipment.update({ where: { trackingNo: s.trackingNo }, data: { greenAwarded: pts } });
}

/** Son 6 ayın (bu ay dahil) CO₂ tasarrufu, gönderinin oluşturulduğu aya göre */
function monthlySavings(items: { date: Date; saved: number }[], months = 6): { ay: string; tasarruf: number }[] {
  const [y, m] = trDay(new Date()).split("-").map(Number);
  return Array.from({ length: months }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (months - 1 - i), 1));
    const key = d.toISOString().slice(0, 7);
    const total = items.filter((x) => trDay(x.date).startsWith(key)).reduce((t, x) => t + x.saved, 0);
    return { ay: TR_MONTHS[d.getUTCMonth()], tasarruf: Math.round(total * 10) / 10 };
  });
}

/** Yönetici paneli için Yeşil Kargo özeti (sistemdeki gerçek gönderilerden) */
export async function greenStats() {
  const [all, branches] = await Promise.all([listShipments(), branchMap()]);
  const green = all.filter((s) => s.deliveryPref && (s.deliveryPref.option === "SUBEDEN" || s.deliveryPref.option === "YESIL_GUN"));
  return {
    total: all.reduce((t, s) => t + co2(s, branches).total, 0),
    saved: green.reduce((t, s) => t + co2(s, branches).saved, 0),
    greenCount: green.length,
    prefCount: all.filter((s) => s.deliveryPref).length,
    ratio: all.length ? green.length / all.length : 0,
    pointsAwarded: all.reduce((t, s) => t + (s.greenAwarded ?? 0), 0),
    monthly: monthlySavings(green.map((s) => ({ date: new Date(s.createdAt), saved: co2(s, branches).saved }))),
  };
}

/** Teslim edilemedi kaydı (FR-16) */
export async function failDelivery(trackingNo: string, reason: string) {
  const s = await getShipment(trackingNo);
  if (s) await updateStatus(trackingNo, "TESLIM_EDILEMEDI", s.destBranchId, reason);
}

/** Teslimat ve kurye puanlama (FR-18) — yalnızca teslim edilen gönderiye, bir kez */
export async function rateShipment(trackingNo: string, rating: Rating) {
  const s = await getShipment(trackingNo);
  if (!s || s.status !== "TESLIM_EDILDI" || s.rating) return;
  await prisma.rating.create({ data: { trackingNo, delivery: rating.delivery, courier: rating.courier, comment: rating.comment ?? null } });
}

export interface RatingRow {
  trackingNo: string;
  date: string;
  delivery: number;
  courier: number;
  comment?: string;
  courierName?: string;
  branchName: string;
  customerName: string;
}

/** Yönetici raporları: en son yapılan değerlendirmeler (puan ve yorumlar) */
export async function listRecentRatings(limit = 30): Promise<RatingRow[]> {
  const rows = await prisma.rating.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      shipment: {
        select: { senderName: true, receiverName: true, customerId: true, courier: { select: { name: true } }, destBranch: { select: { name: true } } },
      },
    },
  });
  return rows.map((r) => ({
    trackingNo: r.trackingNo,
    date: r.createdAt.toISOString(),
    delivery: r.delivery,
    courier: r.courier,
    comment: opt(r.comment),
    courierName: r.shipment.courier?.name,
    branchName: r.shipment.destBranch.name,
    // Değerlendirmeyi gönderiyi oluşturan müşteri ya da üye alıcı yapar
    customerName: r.shipment.customerId ? r.shipment.senderName : r.shipment.receiverName,
  }));
}

/**
 * Demo amaçlı: kodu arayüzde göstermek için. Alıcıya gerçekten e-posta gidiyorsa kod personele/kuryeye gösterilmez;
 * yalnızca demo adreslerinde ya da e-posta servisi tanımlı değilken döner.
 */
export async function demoDeliveryCode(trackingNo: string): Promise<string | undefined> {
  const dc = await prisma.deliveryCode.findUnique({ where: { trackingNo }, include: { shipment: { select: { receiverEmail: true } } } });
  return dc && !canMail(dc.shipment.receiverEmail) ? dc.code : undefined;
}

/* ---------------- İletişim mesajları ---------------- */

const CONTACT_HOURLY_LIMIT = 5;

/** İletişim formundaki mesajı kaydeder; aynı e-postadan saatte en fazla 5 mesaj kabul edilir */
export async function addContactMessage(m: Omit<ContactMessage, "id" | "createdAt" | "handled">): Promise<boolean> {
  const recent = await prisma.contactMessage.count({ where: { email: m.email, createdAt: { gte: new Date(Date.now() - 3600_000) } } });
  if (recent >= CONTACT_HOURLY_LIMIT) return false;
  await prisma.contactMessage.create({ data: { ...m, trackingNo: m.trackingNo ?? null } });
  return true;
}

/** Yönetici paneli: önce yanıtlanmamış, sonra en yeni mesajlar */
export async function listContactMessages(limit = 100): Promise<ContactMessage[]> {
  const rows = await prisma.contactMessage.findMany({ orderBy: [{ handled: "asc" }, { createdAt: "desc" }], take: limit });
  return rows.map((r) => ({ ...r, trackingNo: opt(r.trackingNo), createdAt: r.createdAt.toISOString() }));
}

export async function setContactHandled(id: string, handled: boolean) {
  await prisma.contactMessage.updateMany({ where: { id }, data: { handled } });
}

/* ---------------- Bildirim (FR-17) ---------------- */

export interface SentMail {
  id: number;
  to: string;
  subject: string;
  date: string;
  /** gonderildi: e-posta gitti · sirada: gönderilecek · hata: gönderilemedi · kayit: servis kapalı ya da demo adresi, yalnızca kayıt */
  state: "gonderildi" | "sirada" | "hata" | "kayit";
}

/** Son bildirimler ve e-posta gönderim durumları */
export async function listOutbox(branchId: string): Promise<SentMail[]> {
  // Şube personeli yalnızca kendi şubesinden çıkan ya da şubesine gelen gönderilerin bildirimlerini görür
  // (parola sıfırlama gibi gönderiye bağlı olmayan e-postalar listelenmez)
  const rows = await prisma.notification.findMany({
    where: { shipment: { OR: [{ originBranchId: branchId }, { destBranchId: branchId }] } },
    orderBy: { date: "desc" },
    take: 20,
  });
  return rows.map((n) => ({
    id: n.id,
    to: n.to,
    subject: n.subject,
    date: n.date.toISOString(),
    state: n.error
      ? isRecordOnly(n.error) ? "kayit" : "hata"
      : n.sentAt ? "gonderildi" : canMail(n.to) ? "sirada" : "kayit",
  }));
}

/* ---------------- İstatistik ---------------- */

export async function statusCounts(): Promise<Record<ShipmentStatus, number>> {
  const groups = await prisma.shipment.groupBy({ by: ["status"], _count: { _all: true } });
  const c = {} as Record<ShipmentStatus, number>;
  for (const g of groups) c[g.status] = g._count._all;
  return c;
}

const TR_MONTHS = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
/** Tarihin Türkiye saatine göre gün anahtarı (YYYY-MM-DD) */
const trDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });

/** Yönetici paneli: son 7 günde oluşturulan ve teslim edilen gönderi sayıları */
export async function weeklyStats(days = 7): Promise<{ day: string; olusturulan: number; teslim: number }[]> {
  const keys = Array.from({ length: days }, (_, i) => trDay(new Date(Date.now() - (days - 1 - i) * 86400000)));
  const since = new Date(`${keys[0]}T00:00:00+03:00`);
  const [created, delivered] = await Promise.all([
    prisma.shipment.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.statusEvent.findMany({ where: { status: "TESLIM_EDILDI", date: { gte: since } }, select: { date: true } }),
  ]);
  const count = (dates: Date[]) => {
    const m = new Map<string, number>();
    for (const d of dates) m.set(trDay(d), (m.get(trDay(d)) ?? 0) + 1);
    return m;
  };
  const c = count(created.map((x) => x.createdAt));
  const t = count(delivered.map((x) => x.date));
  return keys.map((k) => {
    const [, mm, dd] = k.split("-").map(Number);
    return { day: `${dd} ${TR_MONTHS[mm - 1]}`, olusturulan: c.get(k) ?? 0, teslim: t.get(k) ?? 0 };
  });
}

export async function courierPerformance() {
  const [couriers, shipments] = await Promise.all([
    listUsers("kurye"),
    prisma.shipment.findMany({ where: { courierId: { not: null } }, select: { courierId: true, status: true, rating: { select: { courier: true } } } }),
  ]);
  return couriers.map((k) => {
    const mine = shipments.filter((s) => s.courierId === k.id);
    const rated = mine.filter((s) => s.rating);
    const avg = rated.length ? rated.reduce((t, s) => t + s.rating!.courier, 0) / rated.length : null;
    return {
      courier: k,
      delivered: mine.filter((s) => s.status === "TESLIM_EDILDI").length,
      failed: mine.filter((s) => s.status === "TESLIM_EDILEMEDI").length,
      active: mine.filter((s) => s.status === "DAGITIMDA").length,
      avgRating: avg,
    };
  });
}
