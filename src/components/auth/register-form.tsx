"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import { registerAccount } from "@/app/(auth)/register/actions";
import { fieldErrors, registrationSchema } from "@/lib/validation/credentials";
import { Field, FormError, FormSuccess, inputClass, inputErrorClass } from "./field";
import { useFieldErrors } from "./use-field-errors";

const fields = ["firstName", "lastName", "email", "phone", "password", "confirm"] as const;

export function RegisterForm() {
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [createdEmail, setCreatedEmail] = useState<string | null>(null);
  const { values, errors, handleChange, handleBlur, validateAll, showServerErrors } =
    useFieldErrors(fields, (values) => fieldErrors(registrationSchema, values));

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    if (!validateAll()) return;

    const formData = new FormData();
    for (const field of fields) {
      formData.set(field, values[field]);
    }

    startTransition(async () => {
      const result = await registerAccount(formData);
      if (result.status === "success") {
        setCreatedEmail(result.email ?? values.email);
        return;
      }
      if (result.fieldErrors) {
        showServerErrors(result.fieldErrors);
      }
      setMessage(result.message ?? null);
    });
  }

  if (createdEmail) {
    return (
      <div className="space-y-4">
        <FormSuccess>
          Your account is ready. We sent a verification link to <strong>{createdEmail}</strong>.
          Verify it before your first sign in.
        </FormSuccess>
        <p className="text-sm text-muted">Didn&apos;t receive the email? Check your spam folder.</p>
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
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="firstName" label="First name" error={errors.firstName}>
          <input id="firstName" autoComplete="given-name" required {...fieldProps("firstName")} />
        </Field>
        <Field id="lastName" label="Last name" error={errors.lastName}>
          <input id="lastName" autoComplete="family-name" required {...fieldProps("lastName")} />
        </Field>
      </div>
      <Field id="email" label="Email" error={errors.email}>
        <input
          id="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          required
          {...fieldProps("email")}
        />
      </Field>
      <Field id="phone" label="Phone (optional)" error={errors.phone}>
        <input id="phone" type="tel" autoComplete="tel" {...fieldProps("phone")} />
      </Field>
      <Field
        id="password"
        label="Password"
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
      <Field id="confirm" label="Confirm password" error={errors.confirm}>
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
        {isPending ? "Creating your account…" : "Create account"}
      </button>
      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="text-olive underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
