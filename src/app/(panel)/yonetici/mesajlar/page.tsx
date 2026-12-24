import type { Metadata } from "next";
import Link from "next/link";
import { setContactHandledAction } from "@/app/actions/contact";
import { Card, CardBody, EmptyState, PageHeader } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { listContactMessages } from "@/lib/data";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Mesajlar" };

/** İletişim formundan gelen mesajlar */
export default async function AdminMessages() {
  await requireRole("yonetici");
  const messages = await listContactMessages();
  const waiting = messages.filter((m) => !m.handled).length;

  return (
    <>
      <PageHeader title="Mesajlar" description={`İletişim formundan gelen mesajlar · ${waiting} yanıt bekliyor`} />
      {messages.length === 0 ? (
        <EmptyState title="Henüz mesaj yok" description="İletişim sayfasındaki formdan gönderilen mesajlar burada listelenir." />
      ) : (
        <ul className="space-y-4">
          {messages.map((m) => (
            <li key={m.id}>
              <Card className={m.handled ? "opacity-70" : ""}>
                <CardBody className="space-y-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-900">{m.name}</p>
                      <p className="break-all text-slate-600">{m.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-700">{m.topic}</span>
                      <span className={`rounded-full px-2 py-0.5 font-medium ${m.handled ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                        {m.handled ? "Yanıtlandı" : "Yanıt bekliyor"}
                      </span>
                      <span className="text-slate-500">{formatDateTime(m.createdAt)}</span>
                    </div>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-slate-800">{m.message}</p>
                  <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 font-medium">
                    <a href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(`Yeşil Kargo: ${m.topic}`)}`} className="text-brand-700 hover:underline">
                      E-postayla yanıtla
                    </a>
                    {m.trackingNo && (
                      <Link href={`/takip/${m.trackingNo}`} className="text-brand-700 hover:underline">
                        {m.trackingNo}
                      </Link>
                    )}
                    <form action={setContactHandledAction}>
                      <input type="hidden" name="id" value={m.id} />
                      <input type="hidden" name="handled" value={m.handled ? "0" : "1"} />
                      <button type="submit" className="text-slate-600 hover:underline">
                        {m.handled ? "Yanıt bekliyor olarak işaretle" : "Yanıtlandı olarak işaretle"}
                      </button>
                    </form>
                  </div>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
