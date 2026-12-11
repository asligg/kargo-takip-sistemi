"use client";

import { ArrowLeft, Mail } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { requestResetAction, type FormState } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";

/** Şifremi unuttum formu: kayıtlıysa e-postaya tek kullanımlık sıfırlama bağlantısı gönderilir */
export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(requestResetAction, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};

  return (
    <form action={action} noValidate className="space-y-4">
      {v.ok && (
        <Alert tone="success">
          <strong>{v.email}</strong> adresi kayıtlıysa parola sıfırlama bağlantısı gönderildi. Bağlantı 30 dakika geçerlidir; gelen kutunuzu ve
          istenmeyen klasörünü kontrol edin.
        </Alert>
      )}
      {v.devLink && (
        <Alert tone="warning">
          <strong>Geliştirme modu:</strong> E-posta servisi tanımlı olmadığı için bağlantı burada gösteriliyor (gerçek sistemde yalnızca e-postaya
          gider):{" "}
          <Link href={v.devLink.replace(/^https?:\/\/[^/]+/, "")} className="break-all font-medium underline">
            Parolamı sıfırla
          </Link>
        </Alert>
      )}
      <Field label="E-posta" htmlFor="forgot-email" error={fe.email} required>
        <Input
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={v.email}
          aria-invalid={!!fe.email}
          aria-describedby={fe.email ? "forgot-email-error" : undefined}
        />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        <Mail size={18} aria-hidden /> {pending ? "Gönderiliyor…" : "Sıfırlama bağlantısı gönder"}
      </Button>
      <p className="text-center text-sm">
        <Link href="/giris" className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">
          <ArrowLeft size={14} aria-hidden /> Giriş ekranına dön
        </Link>
      </p>
    </form>
  );
}
