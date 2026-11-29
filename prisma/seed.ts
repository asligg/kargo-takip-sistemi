/**
 * Örnek verileri veritabanına yükler: npm run db:seed
 * Var olan kayıtlar silinip baştan oluşturulur (yalnızca geliştirme ortamı için).
 *
 * 1. Temel demo verileri (src/lib/mock-data.ts) — README'deki hesaplar ve takip numaraları
 * 2. Ek veriler (prisma/seed-extra.ts) — sistemi daha büyük veriyle denemek için
 */
import { config } from "dotenv";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { ADDRESSES, BRANCHES, DELIVERY_CODES, SHIPMENTS, USERS } from "../src/lib/mock-data";
import { DEFAULT_TARIFF } from "../src/lib/price";
import type { Branch, Shipment, User } from "../src/lib/types";
import { buildExtraData } from "./seed-extra";

config({ path: ".env.local" });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

/** Demo hesapların ortak parolası (README'de belirtilir) */
const DEMO_PASSWORD = "demo1234";

async function insertBranches(list: Branch[]) {
  await prisma.branch.createMany({ data: list.map((b) => ({ ...b, greenDay: b.greenDay ?? null })) });
}

async function insertUsers(list: User[], passwordHash: string) {
  await prisma.user.createMany({
    data: list.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email.toLowerCase(),
      phone: u.phone,
      role: u.role,
      branchId: u.branchId ?? null,
      active: u.active,
      greenPoints: u.greenPoints ?? 0,
      passwordHash,
    })),
  });
}

async function insertShipment(s: Shipment, code?: string) {
  await prisma.shipment.create({
    data: {
      trackingNo: s.trackingNo,
      status: s.status,
      createdAt: new Date(s.createdAt),
      estimatedDelivery: s.estimatedDelivery,
      senderName: s.sender.name,
      senderPhone: s.sender.phone,
      senderEmail: s.sender.email ?? null,
      senderCity: s.sender.city,
      senderDistrict: s.sender.district,
      senderAddress: s.sender.address,
      receiverName: s.receiver.name,
      receiverPhone: s.receiver.phone,
      receiverEmail: s.receiver.email?.toLowerCase() ?? null,
      receiverCity: s.receiver.city,
      receiverDistrict: s.receiver.district,
      receiverAddress: s.receiver.address,
      receiverLat: s.receiver.lat ?? null,
      receiverLng: s.receiver.lng ?? null,
      packageType: s.pkg.type,
      weightKg: s.pkg.weightKg,
      desi: s.pkg.desi,
      description: s.pkg.description ?? null,
      price: s.price,
      greenDiscount: s.greenDiscount ?? null,
      greenAwarded: s.greenAwarded ?? null,
      customerId: s.customerId ?? null,
      courierId: s.courierId ?? null,
      originBranchId: s.originBranchId,
      destBranchId: s.destBranchId,
      history: { create: s.history.map((e) => ({ status: e.status, date: new Date(e.date), branchId: e.branchId ?? null, note: e.note ?? null })) },
      deliveryPref: s.deliveryPref
        ? { create: { option: s.deliveryPref.option, date: s.deliveryPref.date ?? null, neighbor: s.deliveryPref.neighbor ?? null, updatedAt: new Date(s.deliveryPref.updatedAt) } }
        : undefined,
      rating: s.rating ? { create: { delivery: s.rating.delivery, courier: s.rating.courier, comment: s.rating.comment ?? null } } : undefined,
      deliveryCode: code ? { create: { code } } : undefined,
    },
  });
}

async function main() {
  // Bağımlı tablolardan başlayarak temizle
  await prisma.notification.deleteMany();
  await prisma.rating.deleteMany();
  await prisma.deliveryPreference.deleteMany();
  await prisma.deliveryCode.deleteMany();
  await prisma.statusEvent.deleteMany();
  await prisma.shipment.deleteMany();
  await prisma.address.deleteMany();
  await prisma.user.deleteMany();
  await prisma.branch.deleteMany();
  await prisma.tariffRow.deleteMany();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const extra = buildExtraData({ branches: BRANCHES, users: USERS, shipments: SHIPMENTS });

  await prisma.tariffRow.createMany({ data: DEFAULT_TARIFF });
  await insertBranches([...BRANCHES, ...extra.branches]);
  await insertUsers([...USERS, ...extra.users], passwordHash);

  for (const [userId, list] of Object.entries({ ...ADDRESSES, ...extra.addresses })) {
    await prisma.address.createMany({
      data: list.map((a) => ({
        id: a.id,
        userId,
        title: a.title,
        name: a.party.name,
        phone: a.party.phone,
        email: a.party.email ?? null,
        city: a.party.city,
        district: a.party.district,
        address: a.party.address,
        lat: a.party.lat ?? null,
        lng: a.party.lng ?? null,
      })),
    });
  }

  for (const s of SHIPMENTS) await insertShipment(s, DELIVERY_CODES[s.trackingNo]);
  for (const s of extra.shipments) await insertShipment(s, extra.codes[s.trackingNo]);

  const [branches, transfers, couriers, staff, customers, shipments, events, codes, addressCount] = await Promise.all([
    prisma.branch.count({ where: { type: "sube" } }),
    prisma.branch.count({ where: { type: "transfer" } }),
    prisma.user.count({ where: { role: "kurye" } }),
    prisma.user.count({ where: { role: "sube" } }),
    prisma.user.count({ where: { role: "musteri" } }),
    prisma.shipment.count(),
    prisma.statusEvent.count(),
    prisma.deliveryCode.count(),
    prisma.address.count(),
  ]);
  console.log("Örnek veriler yüklendi:", {
    "şube": branches,
    "transfer merkezi": transfers,
    kurye: couriers,
    "şube personeli": staff,
    "müşteri": customers,
    "gönderi": shipments,
    "durum kaydı": events,
    "doğrulama kodu": codes,
    "kayıtlı adres": addressCount,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
