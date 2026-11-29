"use client";

import { ArrowLeft, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";

const EMAIL_RE = /^\S+@\S+\.\S+$/;

/**
 * Şifremi unuttum formu (arayüz).
 * E-posta gönderimi henüz olmadığı için talep sunucuya iletilmez; kullanıcı bilgilendirilir.
 * Sonraki aşamada burada sıfırlama bağlantısı üreten Server Action çağrılacaktır.
 */
export function ForgotPasswordForm() {
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!EMAIL_RE.test(email)) {
      setError("Geçerli bir e-posta adresi girin.");
      setSent(false);
      return;
    }
    setError(undefined);
    setSent(true);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {sent && (
        <Alert tone="warning">
          E-posta ile parola sıfırlama bir sonraki sürümde etkinleştirilecektir. Şimdilik parolanızı sıfırlatmak için{" "}
          <Link href="/iletisim" className="font-medium underline">
            müşteri hizmetleriyle
          </Link>{" "}
          iletişime geçebilirsiniz.
        </Alert>
      )}
      <Field label="E-posta" htmlFor="forgot-email" error={error} required>
        <Input id="forgot-email" name="email" type="email" autoComplete="email" aria-invalid={!!error} aria-describedby={error ? "forgot-email-error" : undefined} />
      </Field>
      <Button type="submit" className="w-full">
        <Mail size={18} aria-hidden /> Sıfırlama bağlantısı gönder
      </Button>
      <p className="text-center text-sm">
        <Link href="/giris" className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">
          <ArrowLeft size={14} aria-hidden /> Giriş ekranına dön
        </Link>
      </p>
    </form>
  );
}
