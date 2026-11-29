import type { Metadata } from "next";
import { Card, CardBody } from "@/components/ui/card";
import { ForgotPasswordForm } from "./forgot-form";

export const metadata: Metadata = { title: "Şifremi Unuttum" };

/**
 * Parola sıfırlama talebi.
 * Arayüz hazırdır; sıfırlama bağlantısının e-postayla gönderilmesi (tek kullanımlık, süreli bağlantı)
 * e-posta altyapısı (Resend) ile birlikte sonraki aşamada eklenecektir.
 */
export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-center text-2xl font-bold text-slate-900">Şifremi Unuttum</h1>
      <p className="mt-1 text-center text-sm text-slate-500">Hesabınıza kayıtlı e-posta adresini yazın; parola sıfırlama bağlantısı gönderelim.</p>
      <Card className="mt-6">
        <CardBody className="py-6">
          <ForgotPasswordForm />
        </CardBody>
      </Card>
    </div>
  );
}
