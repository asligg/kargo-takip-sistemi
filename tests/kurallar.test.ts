/** Birim testleri: veritabanı ve sunucu gerektirmez (npm test) */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planDispatch } from "../src/lib/dispatch";
import { maskName, normalizeTrackingNo, TRACKING_RE } from "../src/lib/format";
import { calcDesi, calcPrice } from "../src/lib/price";
import type { Branch } from "../src/lib/types";
import { validateAddress, validateBranch } from "../src/lib/validation";

const branch = (id: string, city: string, lat: number, lng: number, type: Branch["type"] = "sube"): Branch => ({ id, name: `${city} ${id}`, city, type, address: "Deneme Cad. No:1", phone: "0346 000 00 00", lat, lng });
const malatya = branch("m", "Malatya", 38.3552, 38.3095);
const sivas = branch("s", "Sivas", 39.7477, 37.0179);
const adana = branch("ta", "Adana", 37.0, 35.3213, "transfer");
const izmir = branch("ti", "İzmir", 38.4237, 27.1428, "transfer");

describe("Ücret hesaplama", () => {
  it("desi = en × boy × yükseklik / 3000", () => assert.equal(calcDesi(30, 20, 10), 2));
  it("ağırlık ve desiden büyük olanı esas alır", () => assert.equal(calcPrice(8, 2, true).billable, 8));
  it("şehir dışı gönderiye %25 ekler", () => assert.equal(calcPrice(3, 3, false).total, 150));
  it("30 desi üzerinde desi başına ek ücret alır", () => assert.equal(calcPrice(32, 0, true).total, 320 + 2 * 11));
});

describe("Otomatik sevk", () => {
  it("az yükte yolu en az uzatan transfer merkezini seçer", () => {
    const p = planDispatch(malatya, sivas, [izmir, adana], 25);
    assert.equal(p.mode, "transfer");
    assert.equal(p.hub?.city, "Adana");
  });
  it("yeterli yük birikince doğrudan gönderir", () => assert.equal(planDispatch(malatya, sivas, [adana], 760).mode, "dogrudan"));
  it("aynı şehirde doğrudan gönderir", () => assert.equal(planDispatch(sivas, branch("s2", "Sivas", 39.76, 37.03), [adana], 1).mode, "dogrudan"));
  it("çıkış ve varış aynı şubeyse taşımaz", () => assert.equal(planDispatch(sivas, sivas, [adana], 1).mode, "ayni-sube"));
});

describe("Takip numarası ve gizlilik", () => {
  it("boşlukları siler, büyük harfe çevirir", () => assert.equal(normalizeTrackingNo(" kt 2026110301 "), "KT2026110301"));
  it("günün 100. ve sonraki gönderilerini kabul eder", () => assert.match("KT20261224101", TRACKING_RE));
  it("hatalı numarayı reddeder", () => assert.doesNotMatch("KT12", TRACKING_RE));
  it("kişi adını maskeler", () => assert.equal(maskName("Ayşe Yılmaz"), "Ay*** Yı***"));
});

describe("Girdi doğrulama", () => {
  const ok = { name: "Test Şube", city: "Sivas", address: "Deneme Cad. No:1", phone: "0346 111 22 33", lat: 39.7, lng: 37 };
  it("geçerli şubeyi kabul eder", () => assert.equal(validateBranch(ok).errors, null));
  it("Türkiye dışındaki konumu reddeder", () => assert.deepEqual(Object.keys(validateBranch({ ...ok, lat: 99 }).errors!), ["lat"]));
  it("metin yerine başka tür gönderilirse reddeder", () => assert.ok(validateBranch({ ...ok, name: { a: 1 } }).errors?.name));
  it("boş adresin tüm zorunlu alanlarını bildirir", () => assert.deepEqual(Object.keys(validateAddress({}).errors!).sort(), ["address", "city", "district", "name", "phone", "title"]));
  it("hatalı telefon ve e-postayı reddeder", () => {
    const e = validateAddress({ title: "Ev", name: "Ali Kaya", phone: "123", email: "x", city: "Sivas", district: "Merkez", address: "Deneme Cad. No:1" }).errors!;
    assert.deepEqual(Object.keys(e).sort(), ["email", "phone"]);
  });
});
