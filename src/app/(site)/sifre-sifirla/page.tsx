import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/button";
import { Card, CardBody, EmptyState } from "@/components/ui/card";
import { checkResetToken } from "@/lib/password-reset";
import { ResetPasswordForm } from "./reset-form";

export const metadata: Metadata = { title: "Yeni Parola Belirle", referrer: "no-referrer" };

/** E-postadaki sıfırlama bağlantısının açtığı sayfa: bağlantı geçerliyse yeni parola belirlenir */
export default async function ResetPasswordPage({ searchParams }: PageProps<"/sifre-sifirla">) {
  const { anahtar } = await searchParams;
  const token = typeof anahtar === "string" ? anahtar : "";
  const valid = await checkResetToken(token);

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-center text-2xl font-bold text-slate-900">Yeni Parola Belirle</h1>
      {valid ? (
        <>
          <p className="mt-1 text-center text-sm text-slate-500">
            <strong>{valid.email}</strong> hesabı için yeni parolanızı belirleyin.
          </p>
          <Card className="mt-6">
            <CardBody className="py-6">
              <ResetPasswordForm token={token} />
            </CardBody>
          </Card>
        </>
      ) : (
        <div className="mt-6">
          <EmptyState
            title="Bağlantı geçersiz"
            description="Parola sıfırlama bağlantısının süresi dolmuş, daha önce kullanılmış ya da hatalı. Yeni bir bağlantı isteyebilirsiniz."
            action={<LinkButton href="/sifremi-unuttum">Yeni bağlantı iste</LinkButton>}
          />
        </div>
      )}
    </div>
  );
}
