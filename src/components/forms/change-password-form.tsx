"use client";

import { useActionState, useEffect, useRef } from "react";
import { changePasswordAction, type FormState } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";

/** Profilde parola değiştirme: mevcut parola doğrulanır, diğer cihazlardaki oturumlar kapanır */
export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changePasswordAction, {});
  const fe = state.fieldErrors ?? {};
  const formRef = useRef<HTMLFormElement>(null);

  // Başarılı değişiklikten sonra parola alanları temizlenir
  useEffect(() => {
    if (state.values?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      {state.values?.ok && (
        <div className="sm:col-span-2">
          <Alert tone="success">Parolanız değiştirildi. Diğer cihazlardaki oturumlarınız kapatıldı.</Alert>
        </div>
      )}
      <Field label="Mevcut parola" htmlFor="current" error={fe.current} required className="sm:col-span-2">
        <Input id="current" name="current" type="password" autoComplete="current-password" aria-invalid={!!fe.current} />
      </Field>
      <Field label="Yeni parola" htmlFor="new-password" error={fe.password} hint="En az 8 karakter" required>
        <Input id="new-password" name="password" type="password" autoComplete="new-password" aria-invalid={!!fe.password} />
      </Field>
      <Field label="Yeni parola (tekrar)" htmlFor="new-password2" error={fe.password2} required>
        <Input id="new-password2" name="password2" type="password" autoComplete="new-password" aria-invalid={!!fe.password2} />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Kaydediliyor…" : "Parolamı değiştir"}
        </Button>
      </div>
    </form>
  );
}
