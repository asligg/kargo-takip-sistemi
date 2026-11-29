import { ArrowRight, BarChart3, CalendarCog, Leaf, LogIn, MapPinned, PackagePlus, ScanLine, ShieldCheck, Store, Truck, UserRound } from "lucide-react";
import Link from "next/link";
import { TrackForm } from "@/components/shipment/track-form";
import { LinkButton } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/nav";

const STEPS = [
  { icon: PackagePlus, title: "Gönderini oluştur", text: "Bilgileri çevrim içi gir, ücretini hemen gör, gönderine özel QR kodunu al." },
  { icon: ScanLine, title: "Şubeye teslim et", text: "QR kodunu telefonundan göster; personel etiketini basıp pakete yapıştırır. Her aşamada e-posta alırsın." },
  { icon: ShieldCheck, title: "Kodla teslim al", text: "Kurye kapına geldiğinde sana gönderilen 6 haneli kodu söyle, teslimat tamamlansın." },
];

const FEATURES = [
  { icon: CalendarCog, title: "Teslimatı sen yönet", text: "Evde olmayacak mısın? Kargo dağıtıma çıkmadan başka gün seç, şubeden al ya da komşuna bıraktır." },
  { icon: Leaf, title: "Yeşil teslimat", text: "Kargonun karbon ayak izini gör; şubeden al veya yeşil günü seç, puan kazan, indirim al." },
  { icon: MapPinned, title: "Haritada rota", text: "Gönderinin geçtiği şubeleri harita üzerinde izle." },
];

const DEMO_NUMBERS = ["KT2026110301", "KT2026110310", "KT2026110288", "KT2026110277"];

/** İlk kez gelen kullanıcı ve personel, hangi hesapla nereden gireceğini ana sayfada görsün */
const ROLES = [
  { icon: UserRound, title: "Müşteri", text: "Gönderi oluştur, gönderdiğin ve sana gelen kargoları Kargolarım ekranından izle.", signup: true },
  { icon: Store, title: "Şube Personeli", text: "Gönderi kabulü, QR kod ile durum güncelleme ve kuryeye atama." },
  { icon: Truck, title: "Kurye", text: "Günlük dağıtım rotası, navigasyon ve doğrulama kodlu teslimat." },
  { icon: BarChart3, title: "Yönetici", text: "Şube, personel ve ücret tarifesi yönetimi; raporlar." },
];

export default async function HomePage() {
  const user = await getSessionUser();

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-900 via-brand-800 to-brand-600 text-white">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-accent-500/10 blur-3xl" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <div className="max-w-2xl">
            <p className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-brand-100 ring-1 ring-white/20">Üye olmadan sorgula</p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Kargon nerede? <span className="text-accent-400">Hemen öğren.</span>
            </h1>
            <p className="mt-4 text-lg text-brand-100">Takip numaranı gir; gönderinin durumunu, geçtiği şubeleri ve tahmini teslim tarihini gör.</p>
          </div>
          <div className="mt-8 max-w-2xl">
            <TrackForm />
            <p className="mt-3 text-sm text-brand-200">
              Denemek için:{" "}
              {DEMO_NUMBERS.map((n, i) => (
                <span key={n}>
                  <Link href={`/takip/${n}`} className="font-mono text-white underline decoration-white/40 underline-offset-2 hover:decoration-white">
                    {n}
                  </Link>
                  {i < DEMO_NUMBERS.length - 1 && ", "}
                </span>
              ))}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-white/15 pt-5 text-sm text-brand-100">
              {user ? (
                <>
                  <span>Hoş geldin, {user.name.split(" ")[0]}.</span>
                  <LinkButton href={ROLE_HOME[user.role]} variant="secondary" size="md">
                    Panelime git <ArrowRight size={16} aria-hidden />
                  </LinkButton>
                </>
              ) : (
                <>
                  <span>Hesabın var mı?</span>
                  <LinkButton href="/giris" variant="secondary" size="md">
                    <LogIn size={16} aria-hidden /> Giriş Yap
                  </LinkButton>
                  <span className="ml-1 whitespace-nowrap">
                    Yeni misin?{" "}
                    <Link href="/kayit" className="font-semibold text-white underline decoration-white/50 underline-offset-2 hover:decoration-white">
                      Ücretsiz üye ol
                    </Link>
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {!user && (
        <section className="border-b border-slate-200 bg-white" aria-labelledby="giris-rolleri">
          <div className="mx-auto max-w-6xl px-4 py-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="giris-rolleri" className="text-2xl font-bold text-slate-900">
                  Hesabınla giriş yap
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Müşteriler, şube personeli, kuryeler ve yöneticiler aynı giriş ekranını kullanır; giriş yapınca kendi paneline yönlendirilirsin.
                </p>
              </div>
              <LinkButton href="/giris" variant="primary">
                <LogIn size={16} aria-hidden /> Giriş ekranına git
              </LinkButton>
            </div>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {ROLES.map(({ icon: Icon, title, text, signup }) => (
                <li key={title} className="flex flex-col rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <Icon size={22} aria-hidden />
                  </span>
                  <h3 className="mt-3 font-semibold text-slate-900">{title}</h3>
                  <p className="mt-1 flex-1 text-sm text-slate-600">{text}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <LinkButton href="/giris" variant="outline" size="sm" aria-label={`${title} olarak giriş yap`}>
                      <LogIn size={14} aria-hidden /> Giriş Yap
                    </LinkButton>
                    {signup && (
                      <Link href="/kayit" className="text-sm font-medium text-brand-700 hover:underline">
                        Üye ol
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-slate-500">Şube personeli ve kurye hesapları yönetici tarafından oluşturulur.</p>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 py-16" aria-labelledby="nasil">
        <h2 id="nasil" className="text-center text-2xl font-bold text-slate-900">
          Nasıl çalışır?
        </h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon size={22} aria-hidden />
                </span>
                <span className="text-sm font-semibold text-slate-400">Adım {i + 1}</span>
              </div>
              <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
              <p className="mt-1 text-sm text-slate-600">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex gap-4">
              <Icon className="mt-1 shrink-0 text-accent-600" size={24} aria-hidden />
              <div>
                <h3 className="font-semibold text-slate-900">{title}</h3>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-accent-500 p-8 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Tüm kargoların tek ekranda</h2>
            <p className="mt-1 text-slate-800">Üye ol; gönderdiğin ve sana gelen kargoları &quot;Kargolarım&quot; ekranından takip et.</p>
          </div>
          <div className="flex gap-3">
            <LinkButton href="/kayit" variant="primary" size="lg">
              Ücretsiz Üye Ol
            </LinkButton>
            <LinkButton href="/ucret-hesapla" variant="outline" size="lg">
              Ücret Hesapla
            </LinkButton>
          </div>
        </div>
      </section>
    </>
  );
}
