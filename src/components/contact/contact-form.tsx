"use client";

import Script from "next/script";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { CheckCircle2, Loader2, Send, TriangleAlert } from "lucide-react";

import { initialContactFormState, type ContactFormState } from "@/lib/contact";
import { submitContactForm } from "@/app/(website)/contact/actions";

declare global {
  interface Window {
    grecaptcha?: {
      ready: (callback: () => void) => void;
      execute: (siteKey: string, options: { action: string }) => Promise<string>;
    };
  }
}

const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
const inputClass =
  "w-full rounded-xl border border-line bg-cream/40 px-4 py-3 text-[15px] text-ink placeholder:text-muted transition outline-none focus:border-olive focus:bg-white focus:ring-2 focus:ring-olive/20 aria-[invalid=true]:border-red-400";

function FieldError({ id, errors }: { id: string; errors?: string[] }) {
  if (!errors?.length) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-sm text-red-700">
      {errors[0]}
    </p>
  );
}

export function ContactForm() {
  const [state, setState] = useState<ContactFormState>(initialContactFormState);
  const [isPending, startTransition] = useTransition();
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const fieldErrors = state.fieldErrors ?? {};

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    setCaptchaError(null);
    const formData = new FormData(form);

    startTransition(async () => {
      let token = "";
      try {
        if (!siteKey || !window.grecaptcha) {
          throw new Error("reCAPTCHA is not loaded");
        }
        token = await new Promise<string>((resolve, reject) => {
          window.grecaptcha!.ready(() => {
            window.grecaptcha!
              .execute(siteKey, { action: "contact" })
              .then(resolve)
              .catch(reject);
          });
        });
      } catch (error) {
        console.error("reCAPTCHA execute failed", error);
        setCaptchaError("Spam check failed to load. Please refresh the page and try again.");
        return;
      }

      formData.set("recaptchaToken", token);
      const result = await submitContactForm(initialContactFormState, formData);
      setState(result);
      if (result.status === "success") {
        formRef.current?.reset();
      }
    });
  }

  if (state.status === "success") {
    return (
      <div
        role="status"
        className="flex h-full flex-col items-center justify-center rounded-3xl border border-line bg-white p-10 text-center"
      >
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sage text-olive">
          <CheckCircle2 className="h-8 w-8" aria-hidden />
        </span>
        <h3 className="mt-6 font-display text-2xl font-semibold text-ink">Message sent</h3>
        <p className="mt-2 max-w-md text-[15px] leading-relaxed text-muted">{state.message}</p>
        <button
          type="button"
          onClick={() => setState(initialContactFormState)}
          className="mt-6 rounded-full border border-ink/15 px-6 py-3 text-sm font-semibold text-ink transition-colors hover:border-olive hover:text-olive"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate={false}
      className="rounded-3xl border border-line bg-white p-6 shadow-sm sm:p-8"
    >
      {siteKey ? (
        <Script
          src={`https://www.google.com/recaptcha/api.js?render=${siteKey}`}
          strategy="afterInteractive"
        />
      ) : null}

      {/* Honeypot: hidden from humans, catched by bots */}
      <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="company">Company</label>
        <input id="company" name="company" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="firstName" className="mb-1.5 block text-sm font-semibold text-ink">
            First name
          </label>
          <input
            id="firstName"
            name="firstName"
            type="text"
            autoComplete="given-name"
            required
            maxLength={60}
            aria-invalid={!!fieldErrors.firstName}
            aria-describedby={fieldErrors.firstName ? "firstName-error" : undefined}
            className={inputClass}
            placeholder="Jane"
          />
          <FieldError id="firstName-error" errors={fieldErrors.firstName} />
        </div>
        <div>
          <label htmlFor="lastName" className="mb-1.5 block text-sm font-semibold text-ink">
            Last name
          </label>
          <input
            id="lastName"
            name="lastName"
            type="text"
            autoComplete="family-name"
            required
            maxLength={60}
            aria-invalid={!!fieldErrors.lastName}
            aria-describedby={fieldErrors.lastName ? "lastName-error" : undefined}
            className={inputClass}
            placeholder="Doe"
          />
          <FieldError id="lastName-error" errors={fieldErrors.lastName} />
        </div>
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-ink">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            aria-invalid={!!fieldErrors.email}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
            className={inputClass}
            placeholder="you@example.com"
          />
          <FieldError id="email-error" errors={fieldErrors.email} />
        </div>
        <div>
          <label htmlFor="phone" className="mb-1.5 block text-sm font-semibold text-ink">
            Phone
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            maxLength={20}
            aria-invalid={!!fieldErrors.phone}
            aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
            className={inputClass}
            placeholder="(825) 555-0123"
          />
          <FieldError id="phone-error" errors={fieldErrors.phone} />
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor="message" className="mb-1.5 block text-sm font-semibold text-ink">
          Message
        </label>
        <textarea
          id="message"
          name="message"
          required
          minLength={10}
          maxLength={2000}
          rows={5}
          aria-invalid={!!fieldErrors.message}
          aria-describedby={fieldErrors.message ? "message-error" : undefined}
          className={`${inputClass} resize-y`}
          placeholder="Tell us what you need — e.g. the service you're interested in or the times that work for you."
        />
        <FieldError id="message-error" errors={fieldErrors.message} />
      </div>

      {state.status === "error" && state.message && !fieldErrors.message && (
        <p
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {state.message}
        </p>
      )}
      {captchaError ? (
        <p
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {captchaError}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="group/btn mt-6 inline-flex w-full items-center justify-center gap-3 rounded-full bg-olive py-3.5 pr-4 pl-7 text-base font-semibold text-white transition-colors hover:bg-olive-dark disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
      >
        {isPending ? (
          <>
            Sending…
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          </>
        ) : (
          <>
            Send message
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-olive transition-transform duration-300 group-hover/btn:rotate-45">
              <Send className="h-4 w-4" aria-hidden />
            </span>
          </>
        )}
      </button>

      <p className="mt-4 text-xs leading-relaxed text-muted">
        This site is protected by reCAPTCHA and the Google{" "}
        <a
          href="https://policies.google.com/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-olive"
        >
          Privacy Policy
        </a>{" "}
        and{" "}
        <a
          href="https://policies.google.com/terms"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-olive"
        >
          Terms of Service
        </a>{" "}
        apply.
      </p>
    </form>
  );
}
