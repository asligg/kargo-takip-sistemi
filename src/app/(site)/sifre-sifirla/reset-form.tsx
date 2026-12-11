"use client";

import { KeyRound } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { resetPasswordAction, type FormState } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPasswordAction, {});
  const fe = state.fieldErrors ?? {};

  return (
    <form action={action} noValidate className="space-y-4">
      {state.error && (
        <Alert tone="error">
          {state.error}{" "}
          <Link href="/sifremi-unuttum" className="font-medium underline">
            Yeni bağlantı iste
          </Link>
        </Alert>
      )}
      <input type="hidden" name="anahtar" value={token} />
      <Field label="Yeni parola" htmlFor="password" error={fe.password} hint="En az 8 karakter" required>
        <Input id="password" name="password" type="password" autoComplete="new-password" aria-invalid={!!fe.password} />
      </Field>
      <Field label="Yeni parola (tekrar)" htmlFor="password2" error={fe.password2} required>
        <Input id="password2" name="password2" type="password" autoComplete="new-password" aria-invalid={!!fe.password2} />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        <KeyRound size={18} aria-hidden /> {pending ? "Kaydediliyor…" : "Parolamı kaydet"}
      </Button>
    </form>
  );
}
