/**
 * Ek örnek veriler: sistemi daha büyük veriyle denemek için şube, kullanıcı ve gönderi üretir.
 * Sabit tohumlu rastgele sayı üreteci kullanıldığından her çalıştırmada aynı veriler oluşur.
 * Üretilen her gönderinin durum geçmişi gerçek akışa uyar:
 * çıkış şubesi → (transfer merkezleri) → varış şubesi → dağıtım → teslim.
 */
import { haversineKm, isoDay, nextGreenDate } from "../src/lib/green";
import { calcPrice, DEFAULT_TARIFF } from "../src/lib/price";
import type { Address, Branch, DeliveryOption, Party, Shipment, ShipmentStatus, StatusEvent, User } from "../src/lib/types";

/* ---------------- Tekrarlanabilir rastgelelik ---------------- */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261129);
const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];
const between = (min: number, max: number) => min + rnd() * (max - min);
const int = (min: number, max: number) => Math.floor(between(min, max + 1));
const phone = () => `05${int(30, 59)} ${int(100, 999)} ${int(10, 99)} ${int(10, 99)}`;

/* ---------------- Yeni şubeler ve transfer merkezleri ---------------- */
type NewBranch = [id: string, name: string, city: string, district: string, lat: number, lng: number, areaCode: string];
const NEW_SUBE: NewBranch[] = [
  ["b-uskudar", "İstanbul Üsküdar Şube", "İstanbul", "Üsküdar", 41.0260, 29.0150, "0216"],
  ["b-bakirkoy", "İstanbul Bakırköy Şube", "İstanbul", "Bakırköy", 40.9800, 28.8700, "0212"],
  ["b-kecioren", "Ankara Keçiören Şube", "Ankara", "Keçiören", 39.9800, 32.8600, "0312"],
  ["b-bornova", "İzmir Bornova Şube", "İzmir", "Bornova", 38.4697, 27.2211, "0232"],
  ["b-osmangazi", "Bursa Osmangazi Şube", "Bursa", "Osmangazi", 40.1950, 29.0600, "0224"],
  ["b-seyhan", "Adana Seyhan Şube", "Adana", "Seyhan", 37.0000, 35.3213, "0322"],
  ["b-sahinbey", "Gaziantep Şahinbey Şube", "Gaziantep", "Şahinbey", 37.0662, 37.3833, "0342"],
  ["b-yenisehir", "Mersin Yenişehir Şube", "Mersin", "Yenişehir", 36.8121, 34.6415, "0324"],
  ["b-tepebasi", "Eskişehir Tepebaşı Şube", "Eskişehir", "Tepebaşı", 39.7767, 30.5206, "0222"],
  ["b-baglar", "Diyarbakır Bağlar Şube", "Diyarbakır", "Bağlar", 37.9144, 40.2306, "0412"],
  ["b-yakutiye", "Erzurum Yakutiye Şube", "Erzurum", "Yakutiye", 39.9043, 41.2679, "0442"],
  ["b-battalgazi", "Malatya Battalgazi Şube", "Malatya", "Battalgazi", 38.3552, 38.3095, "0422"],
  ["b-pamukkale", "Denizli Pamukkale Şube", "Denizli", "Pamukkale", 37.7765, 29.0864, "0258"],
  ["b-izmit", "Kocaeli İzmit Şube", "Kocaeli", "İzmit", 40.7654, 29.9408, "0262"],
  ["b-adapazari", "Sakarya Adapazarı Şube", "Sakarya", "Adapazarı", 40.7569, 30.4033, "0264"],
  ["b-suleymanpasa", "Tekirdağ Süleymanpaşa Şube", "Tekirdağ", "Süleymanpaşa", 40.9781, 27.5115, "0282"],
  ["b-yunusemre", "Manisa Yunusemre Şube", "Manisa", "Yunusemre", 38.6191, 27.4289, "0236"],
  ["b-efeler", "Aydın Efeler Şube", "Aydın", "Efeler", 37.8444, 27.8458, "0256"],
  ["b-mentese", "Muğla Menteşe Şube", "Muğla", "Menteşe", 37.2153, 28.3636, "0252"],
  ["b-antakya", "Hatay Antakya Şube", "Hatay", "Antakya", 36.2021, 36.1600, "0326"],
  ["b-onikisubat", "Kahramanmaraş Onikişubat Şube", "Kahramanmaraş", "Onikişubat", 37.5858, 36.9371, "0344"],
  ["b-ipekyolu", "Van İpekyolu Şube", "Van", "İpekyolu", 38.4891, 43.4089, "0432"],
  ["b-elazig", "Elazığ Merkez Şube", "Elazığ", "Merkez", 38.6810, 39.2264, "0424"],
];
const NEW_TRANSFER: NewBranch[] = [
  ["t-adana", "Adana Transfer Merkezi", "Adana", "Sarıçam", 37.0500, 35.4300, "0322"],
  ["t-erzurum", "Erzurum Transfer Merkezi", "Erzurum", "Palandöken", 39.8700, 41.2400, "0442"],
];

const STREETS = ["Atatürk Cad.", "Cumhuriyet Cad.", "İstiklal Cad.", "Gazi Bulvarı", "İnönü Cad.", "Fevzi Çakmak Sok.", "Lale Sok.", "Menekşe Sok.", "Çınar Sok.", "Papatya Sok."];
const HOODS = ["Yenimahalle", "Cumhuriyet Mah.", "Fatih Mah.", "Bahçelievler Mah.", "Yıldız Mah.", "Kültür Mah.", "Hürriyet Mah.", "Esentepe Mah.", "Gülbahar Mah.", "Barış Mah."];
const address = () => `${pick(HOODS)} ${pick(STREETS)} No:${int(1, 120)}${rnd() < 0.6 ? ` D:${int(1, 18)}` : ""}`;

const FIRST = ["Ahmet", "Ayşe", "Mehmet", "Fatma", "Mustafa", "Zeynep", "Emre", "Elif", "Burak", "Merve", "Cem", "Ebru", "Kaan", "Derya", "Onur", "Gül", "Serkan", "İrem", "Hakan", "Büşra", "Tuncay", "Pınar", "Arda", "Sibel", "Yiğit", "Nazlı", "Eren", "Ceren", "Barış", "Aslıhan"];
const FEMALE = ["Ayşe", "Fatma", "Zeynep", "Elif", "Merve", "Ebru", "Derya", "Gül", "İrem", "Büşra", "Pınar", "Sibel", "Nazlı", "Ceren", "Aslıhan"];
const MALE = ["Ahmet", "Mehmet", "Mustafa", "Emre", "Burak", "Cem", "Kaan", "Onur", "Serkan", "Hakan", "Tuncay", "Arda", "Yiğit", "Eren", "Barış"];
const LAST = ["Yılmaz", "Kaya", "Demir", "Şahin", "Çelik", "Yıldız", "Yıldırım", "Öztürk", "Aydın", "Özdemir", "Arslan", "Doğan", "Kılıç", "Aslan", "Çetin", "Kara", "Koç", "Kurt", "Özkan", "Şimşek", "Polat", "Erdoğan", "Güler", "Tekin", "Ünal"];
const TR_ASCII: Record<string, string> = { ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u", Ç: "c", Ğ: "g", Ö: "o", Ş: "s", Ü: "u" };
const ascii = (s: string) => s.replace(/[çğıİöşüÇĞÖŞÜ]/g, (c) => TR_ASCII[c]).toLowerCase();

const DESCRIPTIONS = ["Kitap", "Giyim", "Ayakkabı", "Telefon aksesuarı", "Evrak", "Oyuncak", "Kozmetik", "Mutfak eşyası", "Bilgisayar parçası", "Hediye paketi", "Spor malzemesi", "Kırtasiye"];
const FAIL_REASONS = ["Alıcı adreste bulunamadı", "Adres hatalı veya eksik", "Alıcı teslim almayı reddetti", "İş yeri kapalı"];

export interface ExtraData {
  branches: Branch[];
  users: User[];
  shipments: Shipment[];
  codes: Record<string, string>;
  /** Müşteri kimliği → adres defteri kayıtları */
  addresses: Record<string, Address[]>;
}

export function buildExtraData(base: { branches: Branch[]; users: User[]; shipments: Shipment[] }, now = new Date()): ExtraData {
  const toBranch = ([id, name, city, district, lat, lng, area]: NewBranch, type: "sube" | "transfer"): Branch => ({
    id,
    name,
    city,
    type,
    address: `${pick(STREETS)} No:${int(1, 90)}, ${district}/${city}`,
    phone: `${area} ${int(200, 999)} ${int(10, 99)} ${int(10, 99)}`,
    lat,
    lng,
    greenDay: type === "sube" && rnd() < 0.5 ? int(1, 5) : undefined,
  });
  const newBranches = [...NEW_SUBE.map((b) => toBranch(b, "sube")), ...NEW_TRANSFER.map((b) => toBranch(b, "transfer"))];
  const allBranches = [...base.branches, ...newBranches];
  const subeler = allBranches.filter((b) => b.type === "sube");
  const transfers = allBranches.filter((b) => b.type === "transfer");

  /* ---------------- Kullanıcılar ---------------- */
  const users: User[] = [];
  const usedEmails = new Set(base.users.map((u) => u.email));
  const person = () => `${pick(FIRST)} ${pick(LAST)}`;

  // Her yeni şubeye bir personel
  for (const b of newBranches.filter((x) => x.type === "sube")) {
    const email = `${b.id.slice(2)}@demo.com`;
    usedEmails.add(email);
    users.push({ id: `u-${b.id}`, name: person(), email, phone: phone(), role: "sube", branchId: b.id, active: true });
  }
  // Kuryeler: yeni şubelere 1–2 kurye
  let kuryeNo = base.users.filter((u) => u.role === "kurye").length;
  const addCourier = (branchId: string) => {
    kuryeNo += 1;
    const email = `kurye${kuryeNo}@demo.com`;
    usedEmails.add(email);
    users.push({ id: `u-kurye${kuryeNo}`, name: person(), email, phone: phone(), role: "kurye", branchId, active: true });
  };
  for (const b of newBranches.filter((x) => x.type === "sube")) {
    addCourier(b.id);
    if (rnd() < 0.4) addCourier(b.id);
  }

  // Yeni müşteriler
  const customerNames = ["Deniz Akın", "Can Yurt", "Berk Tan", "Ece Soylu", "Okan Işık", "Sena Uslu", "Mert Bilgin", "İlayda Ceylan"];
  for (const [i, name] of customerNames.entries()) {
    const email = `${ascii(name.split(" ")[0])}@demo.com`;
    usedEmails.add(email);
    users.push({ id: `u-musteri${5 + i}`, name, email, phone: phone(), role: "musteri", active: true, greenPoints: int(0, 6) * 10 });
  }
  const allUsers = [...base.users, ...users];
  const customers = allUsers.filter((u) => u.role === "musteri");
  const couriersOf = (branchId: string) => allUsers.filter((u) => u.role === "kurye" && u.branchId === branchId);

  /* ---------------- Gönderiler ---------------- */
  const nearestTransfer = (b: Branch) => transfers.reduce((best, t) => (haversineKm(b, t) < haversineKm(b, best) ? t : best));
  const partyAt = (b: Branch, name = person(), email?: string, withPos = false): Party => ({
    name,
    phone: phone(),
    email: email ?? `${ascii(name.replace(" ", "."))}${int(1, 99)}@demo.com`,
    city: b.city,
    district: b.name.replace(`${b.city} `, "").replace(" Şube", ""),
    address: address(),
    ...(withPos ? { lat: +(b.lat + between(-0.025, 0.025)).toFixed(5), lng: +(b.lng + between(-0.035, 0.035)).toFixed(5) } : {}),
  });

  const shipments: Shipment[] = [];
  const codes: Record<string, string> = {};
  const seqByDay: Record<string, number> = {};
  const H = 3600_000;
  const ELIGIBLE_PREF: ShipmentStatus[] = ["SUBEYE_TESLIM", "TRANSFER_MERKEZINDE", "VARIS_SUBESINDE"];

  interface MakeOptions {
    target: ShipmentStatus;
    origin?: Branch;
    dest?: Branch;
    courier?: User;
    /** undefined: rastgele, null: yok */
    customer?: User | null;
    receiverCustomer?: User | null;
    pref?: DeliveryOption | null;
    rated?: boolean;
  }

  /** Verilen hedef duruma kadar gerçek akışa uygun durum geçmişiyle bir gönderi üretir */
  function make(o: MakeOptions): Shipment {
    const target = o.target;
    let dest = o.dest ?? pick(subeler);
    if (!couriersOf(dest.id).length) dest = subeler.find((b) => couriersOf(b.id).length)!;
    let origin = o.origin ?? pick(subeler);
    while (origin.id === dest.id) origin = pick(subeler);

    // Rota: aynı şehirse doğrudan, değilse en yakın transfer merkezleri üzerinden
    const hubs: Branch[] = [];
    if (origin.city !== dest.city) {
      const t1 = nearestTransfer(origin);
      const t2 = nearestTransfer(dest);
      hubs.push(t1);
      if (t2.id !== t1.id) hubs.push(t2);
    }

    // Durum adımları ve aralarındaki süreler (saat)
    const courier = o.courier ?? pick(couriersOf(dest.id));
    const steps: { status: ShipmentStatus; branchId?: string; gap: number; note?: string }[] = [{ status: "OLUSTURULDU", gap: 0, note: "Gönderi oluşturuldu." }];
    steps.push({ status: "SUBEYE_TESLIM", branchId: origin.id, gap: between(1, 3) });
    hubs.forEach((h, i) => steps.push({ status: "TRANSFER_MERKEZINDE", branchId: h.id, gap: i === 0 ? between(6, 10) : between(5, 8) }));
    steps.push({ status: "VARIS_SUBESINDE", branchId: dest.id, gap: between(5, 9) });
    steps.push({ status: "DAGITIMDA", branchId: dest.id, gap: between(12, 16), note: `Kurye: ${courier.name}` });
    if (target === "TESLIM_EDILDI") steps.push({ status: "TESLIM_EDILDI", branchId: dest.id, gap: between(2, 6), note: "Doğrulama kodu ile teslim edildi." });
    if (target === "TESLIM_EDILEMEDI") steps.push({ status: "TESLIM_EDILEMEDI", branchId: dest.id, gap: between(2, 6), note: pick(FAIL_REASONS) });

    // Hedef duruma kadar olan adımlar alınır
    let lastIdx = steps.findIndex((st) => st.status === target);
    if (target === "TRANSFER_MERKEZINDE" && lastIdx === -1) lastIdx = 1; // aynı şehir: şubede bekliyor
    const used = steps.slice(0, lastIdx + 1);
    const span = used.reduce((t, st) => t + st.gap, 0);
    const delivered = target === "TESLIM_EDILDI" || target === "TESLIM_EDILEMEDI";
    const extra = delivered ? between(4, 200) : target === "DAGITIMDA" ? between(0.5, 3) : between(0.2, 30);
    // Takip numarası günde en fazla 99 sıra alır (KT + YYYYMMDD + 2 hane). O gün doluysa gönderi bir gün
    // önce oluşturulmuş sayılır; aradaki fark son adımdan önceki bekleme süresine eklenir, son hareketin saati değişmez.
    let shiftH = 0;
    let created = new Date(now.getTime() - (span + extra) * H);
    while ((seqByDay[isoDay(created).replaceAll("-", "")] ?? 0) >= 99) {
      shiftH += 24;
      created = new Date(now.getTime() - (span + extra + shiftH) * H);
    }

    let t = created.getTime();
    const history: StatusEvent[] = used.map((st, i) => {
      t += (st.gap + (i === used.length - 1 && used.length > 1 ? shiftH : 0)) * H;
      return { status: st.status, date: new Date(t).toISOString(), branchId: st.branchId, note: st.note };
    });
    const status = used.at(-1)!.status;

    const day = isoDay(created).replaceAll("-", "");
    seqByDay[day] = (seqByDay[day] ?? 0) + 1;
    const trackingNo = `KT${day}${String(seqByDay[day]).padStart(2, "0")}`;

    const customer = o.customer === undefined ? (rnd() < 0.45 ? pick(customers) : undefined) : (o.customer ?? undefined);
    const receiverCustomer =
      o.receiverCustomer === undefined ? (!customer && rnd() < 0.2 ? pick(customers) : undefined) : (o.receiverCustomer ?? undefined);
    const sender = customer ? partyAt(origin, customer.name, customer.email) : partyAt(origin);
    const receiver = partyAt(dest, receiverCustomer?.name, receiverCustomer?.email, true);

    const type = rnd() < 0.2 ? "dosya" : "koli";
    const weightKg = type === "dosya" ? +between(0.1, 0.5).toFixed(1) : +between(0.5, 18).toFixed(1);
    const desi = type === "dosya" ? 0.5 : +between(1, 24).toFixed(1);
    const price = calcPrice(weightKg, desi, origin.city === dest.city, DEFAULT_TARIFF).total;

    // Teslimat tercihi: yalnızca dağıtıma çıkmamış gönderilerde
    let deliveryPref: Shipment["deliveryPref"];
    const option: DeliveryOption | null =
      o.pref !== undefined ? o.pref : ELIGIBLE_PREF.includes(status) && rnd() < 0.35 ? pick(["BASKA_GUN", "SUBEDEN", "KOMSU", "YESIL_GUN"] as const) : null;
    if (option && ELIGIBLE_PREF.includes(status)) {
      const upd = new Date(t + 0.5 * H).toISOString();
      if (option === "BASKA_GUN") deliveryPref = { option, date: isoDay(new Date(now.getTime() + int(2, 5) * 24 * H)), updatedAt: upd };
      else if (option === "KOMSU") deliveryPref = { option, neighbor: `${person()}, kapı no ${int(1, 30)}`, updatedAt: upd };
      else if (option === "YESIL_GUN") deliveryPref = { option, date: nextGreenDate(dest, now), updatedAt: upd };
      else deliveryPref = { option, updatedAt: upd };
    }

    const sh: Shipment = {
      trackingNo,
      customerId: customer?.id,
      sender,
      receiver,
      pkg: { weightKg, desi, type, description: pick(DESCRIPTIONS) },
      price,
      originBranchId: origin.id,
      destBranchId: dest.id,
      status,
      courierId: ["DAGITIMDA", "TESLIM_EDILDI", "TESLIM_EDILEMEDI"].includes(status) ? courier.id : undefined,
      createdAt: created.toISOString(),
      estimatedDelivery: deliveryPref?.date ?? isoDay(new Date(created.getTime() + (origin.city === dest.city ? 1 : int(2, 3)) * 24 * H)),
      history,
      deliveryPref,
    };
    const rate = o.rated ?? (!!sh.customerId && rnd() < 0.6);
    if (status === "TESLIM_EDILDI" && sh.customerId && rate) {
      sh.rating = { delivery: int(3, 5), courier: int(3, 5), comment: rnd() < 0.5 ? pick(["Hızlı teslimat, teşekkürler.", "Kurye çok ilgiliydi.", "Paket sağlam geldi.", "Biraz gecikti ama sorun yok."]) : undefined };
    }
    // Doğrulama kodu: dağıtımdaki gönderiler ve "şubeden alacağım" tercihi için (uygulamadaki kuralla aynı)
    if (status === "DAGITIMDA" || deliveryPref?.option === "SUBEDEN") codes[trackingNo] = String(int(100000, 999999));
    shipments.push(sh);
    return sh;
  }

  /* ---- 1. Genel dağılım (yeni şubeler ağırlıklı, ~51 gönderi) ---- */
  const plan: [ShipmentStatus, number][] = [
    ["OLUSTURULDU", 5],
    ["SUBEYE_TESLIM", 5],
    ["TRANSFER_MERKEZINDE", 7],
    ["VARIS_SUBESINDE", 8],
    ["DAGITIMDA", 12],
    ["TESLIM_EDILDI", 11],
    ["TESLIM_EDILEMEDI", 3],
  ];
  // Kurye rota optimizasyonunu denemek için dağıtımdakilerin bir kısmı aynı şubelerde toplanır
  const busyDest = ["b-uskudar", "b-kecioren", "b-bornova", "b-seyhan"];
  for (const [target, count] of plan) {
    for (let n = 0; n < count; n++) {
      make({ target, dest: target === "DAGITIMDA" && n < 8 ? subeler.find((b) => b.id === busyDest[n % busyDest.length]) : undefined });
    }
  }

  /* ---- 2. Demo hesaplar için işlem senaryoları ----
   * Giriş sayfasındaki her demo hesap, panelinde deneyebileceği işler bulsun diye:
   * şube: kabul, transfere gönderme, varış kaydı, kuryeye atama, şubeden teslim
   * kurye: rota ve kodla teslim · müşteri: takip, tercih değiştirme, puanlama */
  const demoCustomers = base.users.filter((u) => u.role === "musteri");
  let rr = 0;
  const nextCustomer = () => demoCustomers[rr++ % demoCustomers.length];
  const byId = (id: string) => allBranches.find((b) => b.id === id)!;
  const otherCity = (b: Branch) => {
    let x = pick(subeler);
    while (x.city === b.city) x = pick(subeler);
    return x;
  };

  for (const staff of base.users.filter((u) => u.role === "sube")) {
    const b = byId(staff.branchId!);
    // Şubeye getirilecek, QR ile kabul edilecek gönderiler (biri demo müşteriden)
    make({ target: "OLUSTURULDU", origin: b, customer: nextCustomer(), pref: null });
    make({ target: "OLUSTURULDU", origin: b, customer: null, pref: null });
    // Şubede bekleyen, transfer merkezine gönderilecek
    make({ target: "SUBEYE_TESLIM", origin: b, dest: otherCity(b), pref: null });
    // Transfer merkezinden bu şubeye gelen (varış kaydı yapılacak); alıcı demo müşteri, tercih değiştirebilir
    make({ target: "TRANSFER_MERKEZINDE", origin: otherCity(b), dest: b, customer: null, receiverCustomer: nextCustomer(), pref: null });
    // Varış şubesinde, kuryeye atanacak
    make({ target: "VARIS_SUBESINDE", dest: b, pref: null });
    make({ target: "VARIS_SUBESINDE", dest: b, customer: nextCustomer(), pref: "KOMSU" });
    // Alıcı "şubeden alacağım" dedi: şubede doğrulama koduyla teslim edilecek
    make({ target: "VARIS_SUBESINDE", dest: b, pref: "SUBEDEN" });
  }

  // Her demo kuryenin en az 3 dağıtım durağı olsun (rota optimizasyonu ve kodla teslim)
  for (const k of base.users.filter((u) => u.role === "kurye")) {
    const have = base.shipments.filter((sh) => sh.courierId === k.id && sh.status === "DAGITIMDA").length;
    for (let i = have; i < 3; i++) make({ target: "DAGITIMDA", dest: byId(k.branchId!), courier: k, receiverCustomer: i === have ? nextCustomer() : undefined });
  }

  // Her demo müşterinin puanlayabileceği teslim edilmiş kargoları olsun
  for (const c of demoCustomers) {
    make({ target: "TESLIM_EDILDI", customer: c, rated: false });
    make({ target: "TESLIM_EDILDI", customer: null, receiverCustomer: c, rated: false });
  }

  /* ---- 3. Müşteri adres defterleri ----
   * Bazı müşterilere 1–3 kayıtlı adres: ilki kendi ev adresi, diğerleri yakınlarının veya iş yerinin adresi.
   * (Gönderi oluştururken "adres defterinden seç" ile form doldurulur.) */
  const addresses: Record<string, Address[]> = {};
  const ADDRESS_PLAN: [userId: string, count: number][] = [
    ["u-musteri2", 2], // Mehmet Kaya
    ["u-musteri3", 2], // Ayşe Yılmaz
    ["u-musteri4", 3], // Kerem Aksoy
    ["u-musteri5", 2], // Deniz Akın
    ["u-musteri6", 1], // Can Yurt
    ["u-musteri8", 2], // Ece Soylu
    ["u-musteri11", 1], // Mert Bilgin
  ];
  const OTHER_TITLES = ["İş", "Annem", "Babam", "Kardeşim", "Yazlık", "Ofis", "Arkadaşım"];
  for (const [userId, count] of ADDRESS_PLAN) {
    const u = allUsers.find((x) => x.id === userId);
    if (!u) continue;
    const titles = [...OTHER_TITLES];
    addresses[userId] = Array.from({ length: count }, (_, i) => {
      const b = pick(subeler);
      if (i === 0) {
        // Kendi ev adresi: müşterinin adı, telefonu ve e-postası
        return { id: `a-${userId}-1`, title: "Ev", party: { ...partyAt(b, u.name, u.email, true), phone: u.phone } };
      }
      const title = titles.splice(int(0, titles.length - 1), 1)[0];
      const surname = u.name.split(" ").at(-1)!;
      const own = title === "Ofis" || title === "İş" || title === "Yazlık";
      // Aile adreslerinde soyadı müşteriyle aynı, ad başlığa uygun (Annem → kadın, Babam → erkek adı)
      const name = own ? u.name
        : title === "Annem" ? `${pick(FEMALE)} ${surname}`
        : title === "Babam" ? `${pick(MALE)} ${surname}`
        : title === "Kardeşim" ? `${pick(FIRST)} ${surname}`
        : person();
      const party = partyAt(b, name, own ? u.email : undefined, true);
      return { id: `a-${userId}-${i + 1}`, title, party: own ? { ...party, phone: u.phone } : party };
    });
  }

  return { branches: newBranches, users, shipments, codes, addresses };
}
