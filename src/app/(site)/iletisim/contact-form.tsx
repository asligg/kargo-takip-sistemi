"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/actions/auth";
import { sendContactAction } from "@/app/actions/contact";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { CONTACT_TOPICS, MAX_CONTACT_MESSAGE } from "@/lib/contact";

export function ContactForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(sendContactAction, {});
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};

  return (
    <form action={action} noValidate className="grid gap-4 sm:grid-cols-2">
      {v.ok && (
        <div className="sm:col-span-2">
          <Alert tone="success">Mesajınız alındı. En kısa sürede size dönüş yapacağız.</Alert>
        </div>
      )}
      {state.error && (
        <div className="sm:col-span-2">
          <Alert tone="error">{state.error}</Alert>
        </div>
      )}
      <Field label="Ad Soyad" htmlFor="name" error={fe.name} required>
        <Input id="name" name="name" autoComplete="name" maxLength={100} defaultValue={v.name} aria-invalid={!!fe.name} />
      </Field>
      <Field label="E-posta" htmlFor="email" error={fe.email} required>
        <Input id="email" name="email" type="email" autoComplete="email" defaultValue={v.email} aria-invalid={!!fe.email} />
      </Field>
      <Field label="Konu" htmlFor="topic" error={fe.topic} className="sm:col-span-2">
        <Select key={v.topic} id="topic" name="topic" defaultValue={v.topic ?? CONTACT_TOPICS[0]}>
          {CONTACT_TOPICS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
      </Field>
      <Field label="Takip numarası (varsa)" htmlFor="trackingNo" error={fe.trackingNo} className="sm:col-span-2">
        <Input id="trackingNo" name="trackingNo" placeholder="KT2026110301" defaultValue={v.trackingNo} aria-invalid={!!fe.trackingNo} />
      </Field>
      <Field label="Mesajınız" htmlFor="message" error={fe.message} required className="sm:col-span-2">
        <Textarea id="message" name="message" rows={5} maxLength={MAX_CONTACT_MESSAGE} defaultValue={v.message} aria-invalid={!!fe.message} />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>{pending ? "Gönderiliyor…" : "Gönder"}</Button>
      </div>
    </form>
  );
}
