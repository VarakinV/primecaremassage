"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import { resetPassword } from "@/app/(auth)/reset-password/actions";
import { fieldErrors, passwordConfirmationSchema } from "@/lib/validation/credentials";
import { Field, FormError, FormSuccess, inputClass, inputErrorClass } from "./field";
import { useFieldErrors } from "./use-field-errors";

const fields = ["password", "confirm"] as const;

export function ResetPasswordForm({ token }: { token: string }) {
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const { values, errors, handleChange, handleBlur, validateAll, showServerErrors } = useFieldErrors(
    fields,
    (v) => fieldErrors(passwordConfirmationSchema, v),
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
      const result = await resetPassword(formData);
      if (result.status === "success") {
        setDone(true);
        return;
      }
      if (result.fieldErrors) {
        showServerErrors(result.fieldErrors);
      }
      setMessage(result.message ?? null);
    });
  }

  if (done) {
    return (
      <div className="space-y-4">
        <FormSuccess>Your password has been updated.</FormSuccess>
        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center rounded-full bg-olive px-5 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-olive-dark"
        >
          Sign in
        </Link>
      </div>
    );
  }

  const fieldProps = (field: (typeof fields)[number]) => ({
    name: field,
    value: values[field],
    onChange: handleChange,
    onBlur: handleBlur,
    "aria-invalid": Boolean(errors[field]) || undefined,
    "aria-describedby": errors[field] ? `${field}-error` : undefined,
    className: errors[field] ? inputErrorClass : inputClass,
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <FormError message={message} />
      <Field
        id="password"
        label="New password"
        hint="At least 12 characters with a letter and a number."
        error={errors.password}
      >
        <input
          id="password"
          type="password"
          autoComplete="new-password"
          required
          {...fieldProps("password")}
        />
      </Field>
      <Field id="confirm" label="Confirm new password" error={errors.confirm}>
        <input
          id="confirm"
          type="password"
          autoComplete="new-password"
          required
          {...fieldProps("confirm")}
        />
      </Field>
      <button
        type="submit"
        disabled={isPending}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-olive px-5 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-olive-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        {isPending ? "Updating…" : "Set new password"}
      </button>
      <p className="text-center text-sm text-muted">
        <Link href="/forgot-password" className="text-olive underline-offset-4 hover:underline">
          Request a new reset link
        </Link>
      </p>
    </form>
  );
}
