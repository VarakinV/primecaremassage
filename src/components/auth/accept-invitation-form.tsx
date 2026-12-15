"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import { acceptInvitationAction } from "@/app/(auth)/accept-invitation/actions";
import { Field, FormError, FormSuccess, inputClass, inputErrorClass } from "@/components/auth/field";
import { useFieldErrors } from "@/components/auth/use-field-errors";
import { fieldErrors, passwordConfirmationSchema } from "@/lib/validation/credentials";

const fields = ["password", "confirm"] as const;

export function AcceptInvitationForm({ token, email }: { token: string; email: string }) {
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const { values, errors, handleChange, handleBlur, validateAll, showServerErrors } = useFieldErrors(
    fields,
    (formValues) => fieldErrors(passwordConfirmationSchema, formValues),
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    if (!validateAll()) return;

    const formData = new FormData();
    formData.set("token", token);
    formData.set("password", values.password);
    formData.set("confirm", values.confirm);

    startTransition(async () => {
      const result = await acceptInvitationAction(formData);
      if (result.status === "success") {
        setAccepted(true);
        return;
      }
      if (result.fieldErrors) showServerErrors(result.fieldErrors);
      setMessage(result.message ?? null);
    });
  }

  if (accepted) {
    return (
      <div className="space-y-4">
        <FormSuccess>Your account is set up for {email}. You can now sign in.</FormSuccess>
        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center rounded-full bg-olive px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-olive-dark"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <FormError message={message} />
      <div>
        <p className="text-sm font-medium text-ink">Email</p>
        <p className="mt-1 rounded-xl border border-line bg-cream/40 px-4 py-3 text-sm text-ink">{email}</p>
      </div>
      <Field
        id="password"
        label="Create a password"
        hint="At least 12 characters with a letter and a number."
        error={errors.password}
      >
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={values.password}
          onChange={handleChange}
          onBlur={handleBlur}
          aria-invalid={Boolean(errors.password) || undefined}
          aria-describedby={errors.password ? "password-error" : undefined}
          className={errors.password ? inputErrorClass : inputClass}
        />
      </Field>
      <Field id="confirm" label="Confirm password" error={errors.confirm}>
        <input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          value={values.confirm}
          onChange={handleChange}
          onBlur={handleBlur}
          aria-invalid={Boolean(errors.confirm) || undefined}
          aria-describedby={errors.confirm ? "confirm-error" : undefined}
          className={errors.confirm ? inputErrorClass : inputClass}
        />
      </Field>
      <button
        type="submit"
        disabled={isPending}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-olive px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-olive-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        {isPending ? "Setting up account…" : "Set up account"}
      </button>
    </form>
  );
}
