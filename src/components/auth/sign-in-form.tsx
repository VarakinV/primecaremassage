"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { signInWithPassword } from "@/app/(auth)/login/actions";
import { fieldErrors, loginSchema } from "@/lib/validation/credentials";
import { Field, FormError, inputClass, inputErrorClass } from "./field";
import { useFieldErrors } from "./use-field-errors";

const fields = ["email", "password"] as const;

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const { values, errors, handleChange, handleBlur, validateAll, showServerErrors } =
    useFieldErrors(fields, (v) => fieldErrors(loginSchema, v));

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    if (!validateAll()) return;

    const formData = new FormData();
    formData.set("email", values.email);
    formData.set("password", values.password);
    formData.set("next", next);

    startTransition(async () => {
      const result = await signInWithPassword(formData);
      if (result.status === "success") {
        router.push(result.next ?? "/portal");
        router.refresh();
        return;
      }
      if (result.fieldErrors) {
        showServerErrors(result.fieldErrors);
      }
      setMessage(result.message ?? null);
    });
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
      <Field id="password" label="Password" error={errors.password}>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={values.password}
          onChange={handleChange}
          onBlur={handleBlur}
          aria-invalid={Boolean(errors.password) || undefined}
          aria-describedby={errors.password ? "password-error" : undefined}
          className={errors.password ? inputErrorClass : inputClass}
        />
      </Field>
      <button
        type="submit"
        disabled={isPending}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-olive px-5 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-olive-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        {isPending ? "Signing in…" : "Sign in"}
      </button>
      <div className="flex items-center justify-between text-sm">
        <Link href="/forgot-password" className="text-olive underline-offset-4 hover:underline">
          Forgot your password?
        </Link>
        <Link href="/register" className="text-olive underline-offset-4 hover:underline">
          Create an account
        </Link>
      </div>
    </form>
  );
}
