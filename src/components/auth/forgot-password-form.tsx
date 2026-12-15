"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import { requestPasswordReset } from "@/app/(auth)/forgot-password/actions";
import { fieldErrors, forgotPasswordSchema } from "@/lib/validation/credentials";
import { Field, FormError, FormSuccess, inputClass, inputErrorClass } from "./field";
import { useFieldErrors } from "./use-field-errors";

const fields = ["email"] as const;

export function ForgotPasswordForm() {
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
      const result = await requestPasswordReset(formData);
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
    return (
      <div className="space-y-4">
        <FormSuccess>
          If an account exists for <strong>{sentTo}</strong>, we sent a password reset link. It expires
          shortly.
        </FormSuccess>
        <p className="text-sm text-muted">
          Didn&apos;t get it? Check your spam folder, or{" "}
          <button
            type="button"
            onClick={() => setSentTo(null)}
            className="text-olive underline-offset-4 hover:underline"
          >
            try again
          </button>
          .
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <FormError message={message} />
      <Field id="email" label="Email" error={errors.email}>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          required
          value={values.email}
          onChange={handleChange}
          onBlur={handleBlur}
          aria-invalid={Boolean(errors.email) || undefined}
          aria-describedby={errors.email ? "email-error" : undefined}
          className={errors.email ? inputErrorClass : inputClass}
        />
      </Field>
      <button
        type="submit"
        disabled={isPending}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-olive px-5 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-olive-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        {isPending ? "Sending…" : "Send reset link"}
      </button>
      <p className="text-center text-sm text-muted">
        <Link href="/login" className="text-olive underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
