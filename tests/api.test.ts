/**
 * REST API testleri (npm run test:api). Çalışan uygulama ve örnek veriler gerekir.
 * Oluşturdukları kayıtları kendileri siler. Adres: API_URL (varsayılan http://localhost:3000)
 */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";

const BASE = process.env.API_URL ?? "http://localhost:3000";
if (!["localhost", "127.0.0.1"].includes(new URL(BASE).hostname)) throw new Error("API testleri yalnızca yerel sunucuda çalıştırılır.");

type Session = { cookie: string };
async function call(method: string, path: string, opts: { body?: unknown; raw?: string; type?: string; as?: Session } = {}) {
  const hasBody = opts.body !== undefined || opts.raw !== undefined;
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(hasBody ? { "Content-Type": opts.type ?? "application/json" } : {}), ...(opts.as ? { Cookie: opts.as.cookie } : {}) },
    body: hasBody ? (opts.raw ?? JSON.stringify(opts.body)) : undefined,
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, json: text && res.headers.get("content-type")?.includes("json") ? JSON.parse(text) : undefined };
}
async function login(email: string): Promise<Session> {
  const r = await call("POST", "/api/oturum", { body: { email, password: "demo1234" } });
  assert.equal(r.status, 200, `${email} giriş yapamadı`);
  return { cookie: r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") };
}

let admin: Session, customer: Session, other: Session;
before(async () => {
  [admin, customer, other] = await Promise.all(["yonetici@demo.com", "musteri@demo.com", "mehmet@demo.com"].map(login));
});

describe("/api/oturum", () => {
  it("GET: oturum yoksa 401, varsa 200 ve parola bilgisi içermez", async () => {
    assert.equal((await call("GET", "/api/oturum")).status, 401);
    const r = await call("GET", "/api/oturum", { as: admin });
    assert.equal(r.status, 200);
    assert.deepEqual(Object.keys(r.json).sort(), ["email", "id", "name", "role"]);
  });
  it("POST: eksik alan 400, yanlış parola 401", async () => {
    assert.equal((await call("POST", "/api/oturum", { body: { email: "ayse@demo.com" } })).status, 400);
    assert.equal((await call("POST", "/api/oturum", { body: { email: "kayitli-degil@demo.com", password: "yanlis-parola" } })).status, 401);
  });
  it("DELETE: 204 döner ve çerezi siler", async () => {
    const r = await call("DELETE", "/api/oturum", { as: await login("kerem@demo.com") });
    assert.equal(r.status, 204);
    assert.ok(r.headers.getSetCookie().some((c) => c.startsWith("kt_session=;")));
  });
  it("değiştirilmiş oturum çerezi 401", async () => {
    assert.equal((await call("GET", "/api/adresler", { as: { cookie: customer.cookie.replace(/kt_session=./, "kt_session=X") } })).status, 401);
  });
});

describe("/api/takip", () => {
  it("GET: 200 ve kişisel bilgi içermez", async () => {
    const r = await call("GET", "/api/takip/KT2026110301");
    assert.equal(r.status, 200);
    assert.equal(r.json.trackingNo, "KT2026110301");
    assert.ok(!("receiver" in r.json) && !("sender" in r.json));
  });
  it("GET: olmayan numara 404, desteklenmeyen metot 405", async () => {
    assert.equal((await call("GET", "/api/takip/YOK")).status, 404);
    assert.equal((await call("DELETE", "/api/takip/KT2026110301")).status, 405);
  });
});

const newBranch = { name: "API Test Şubesi", city: "Sivas", type: "sube", address: "Deneme Cad. No:1 Merkez", phone: "0346 111 22 33", lat: 39.75, lng: 37.01 };

describe("/api/subeler", () => {
  it("GET: herkese açık, şehir ve türe göre süzer", async () => {
    const r = await call("GET", "/api/subeler?sehir=ankara&tur=transfer");
    assert.equal(r.status, 200);
    assert.ok(r.json.length > 0 && r.json.every((b: { city: string; type: string }) => b.city === "Ankara" && b.type === "transfer"));
  });
  it("ekle → oku → güncelle → sil", async () => {
    const created = await call("POST", "/api/subeler", { body: newBranch, as: admin });
    assert.equal(created.status, 201);
    const url = created.headers.get("location")!;
    assert.equal(url, `/api/subeler/${created.json.id}`);
    assert.equal((await call("GET", url)).json.name, newBranch.name);
    const updated = await call("PUT", url, { body: { ...newBranch, phone: "0346 999 88 77" }, as: admin });
    assert.equal(updated.status, 200);
    assert.equal((await call("GET", url)).json.phone, "0346 999 88 77");
    assert.equal((await call("PUT", url, { body: { ...newBranch, type: "transfer" }, as: admin })).status, 400);
    assert.equal((await call("DELETE", url, { as: admin })).status, 204);
    assert.equal((await call("GET", url)).status, 404);
    assert.equal((await call("DELETE", url, { as: admin })).status, 404);
  });
  it("yetki: oturumsuz 401, müşteri 403", async () => {
    for (const [m, p] of [["POST", "/api/subeler"], ["PUT", "/api/subeler/b-cankaya"], ["DELETE", "/api/subeler/b-cankaya"]]) {
      const body = m === "DELETE" ? undefined : newBranch;
      assert.equal((await call(m, p, { body })).status, 401, `${m} oturumsuz`);
      assert.equal((await call(m, p, { body, as: customer })).status, 403, `${m} müşteri`);
    }
  });
  it("geçersiz alan 400 ve alan adı, bozuk JSON 400, JSON olmayan gövde 415", async () => {
    const r = await call("POST", "/api/subeler", { body: { ...newBranch, lat: 99 }, as: admin });
    assert.equal(r.status, 400);
    assert.deepEqual(Object.keys(r.json.fieldErrors), ["lat"]);
    assert.equal((await call("POST", "/api/subeler", { raw: "{bozuk", as: admin })).status, 400);
    assert.equal((await call("POST", "/api/subeler", { raw: "a=1", type: "text/plain", as: admin })).status, 415);
  });
  it("kullanımda olan şube silinemez: 409", async () => {
    assert.equal((await call("DELETE", "/api/subeler/b-cankaya", { as: admin })).status, 409);
    assert.equal((await call("GET", "/api/subeler/b-cankaya")).status, 200);
  });
});

const newAddress = { title: "API Test", name: "Elif Yılmaz", phone: "0532 111 22 33", city: "Sivas", district: "Merkez", address: "Deneme Cad. No:1 Daire:2" };

describe("/api/adresler", () => {
  it("ekle → oku → güncelle → sil; başka müşteri erişemez", async () => {
    const created = await call("POST", "/api/adresler", { body: newAddress, as: customer });
    assert.equal(created.status, 201);
    const url = created.headers.get("location")!;
    try {
      assert.ok((await call("GET", "/api/adresler", { as: customer })).json.some((a: { id: string }) => a.id === created.json.id));
      for (const m of ["GET", "PUT", "DELETE"]) {
        assert.equal((await call(m, url, { body: m === "PUT" ? newAddress : undefined, as: other })).status, 404, `${m} başka müşteri`);
      }
      const updated = await call("PUT", url, { body: { ...newAddress, title: "Yeni Başlık" }, as: customer });
      assert.equal(updated.status, 200);
      assert.equal((await call("GET", url, { as: customer })).json.title, "Yeni Başlık");
      assert.equal((await call("PUT", url, { body: { ...newAddress, phone: "123" }, as: customer })).status, 400);
    } finally {
      assert.equal((await call("DELETE", url, { as: customer })).status, 204);
    }
    assert.equal((await call("GET", url, { as: customer })).status, 404);
  });
  it("yetki: oturumsuz 401, yönetici 403", async () => {
    assert.equal((await call("GET", "/api/adresler")).status, 401);
    assert.equal((await call("GET", "/api/adresler", { as: admin })).status, 403);
  });
  it("SQL benzeri kimlik zararsızdır: 404", async () => {
    assert.equal((await call("GET", `/api/adresler/${encodeURIComponent("' OR '1'='1")}`, { as: customer })).status, 404);
  });
});
