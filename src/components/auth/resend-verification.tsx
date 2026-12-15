"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Loader2 } from "lucide-react";

import { resendVerificationEmail } from "@/app/(auth)/verify-email/actions";
import { fieldErrors, forgotPasswordSchema } from "@/lib/validation/credentials";
import { Field, FormError, FormSuccess, inputClass, inputErrorClass } from "./field";
import { useFieldErrors } from "./use-field-errors";

const fields = ["email"] as const;

export function ResendVerificationForm() {
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { values, errors, handleChange, handleBlur, validateAll, showServerErrors } = useFieldErrors(
    fields,
    (v) => fieldErrors(forgotPasswordSchema, v),
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    if (!validateAll()) return;

    const formData = new FormData();
    formData.set("email", values.email);

    startTransition(async () => {
      const result = await resendVerificationEmail(formData);
      if (result.status === "success") {
        setSentTo(result.email ?? values.email);
        return;
      }
      if (result.fieldErrors) {
        showServerErrors(result.fieldErrors);
      }
      setMessage(result.message ?? null);
    });
  }

  if (sentTo) {
    return <FormSuccess>If an account exists for {sentTo}, we sent a new verification link.</FormSuccess>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <FormError message={message} />
      <Field id="resend-email" label="Email" error={errors.email}>
        <input
          id="resend-email"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          required
          value={values.email}
          onChange={handleChange}
          onBlur={handleBlur}
          aria-invalid={Boolean(errors.email) || undefined}
          aria-describedby={errors.email ? "resend-email-error" : undefined}
          className={errors.email ? inputErrorClass : inputClass}
        />
      </Field>
      <button
        type="submit"
        disabled={isPending}
        className="inline-flex items-center justify-center gap-2 rounded-full border border-olive px-5 py-2.5 text-sm font-semibold text-olive transition-colors hover:bg-sage disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        {isPending ? "Sending…" : "Resend verification email"}
      </button>
    </form>
  );
}
