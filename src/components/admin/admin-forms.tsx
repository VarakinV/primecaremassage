"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Check, Pencil, Trash2, X } from "lucide-react";

import type { ActionResult } from "@/app/(admin)/admin/actions";

import { useToast } from "@/components/ui/toaster";
import { inputClass, labelClass } from "@/components/auth/field";

type ServerAction = (formData: FormData) => Promise<ActionResult>;

export function ActionForm({
  action,
  children,
  submitLabel,
  onSuccess,
  onCancel,
  submitDisabled = false,
  className = "",
}: {
  action: ServerAction;
  children: (fieldErrors: Record<string, string>) => ReactNode;
  submitLabel: string;
  onSuccess?: () => void;
  onCancel?: () => void;
  submitDisabled?: boolean;
  className?: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const toast = useToast();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const result = await action(formData);
      setFieldErrors(result.fieldErrors ?? {});
      if (result.status === "success") {
        setFieldErrors({});
        form.reset();
        toast("success", result.message ?? "Saved.");
        onSuccess?.();
      } else {
        toast("error", result.fieldErrors ? "Check the highlighted fields." : (result.message ?? "Something went wrong."));
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className={`space-y-4 ${className}`} noValidate>
      {children(fieldErrors)}
      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-cream disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
        ) : null}
        <button
          type="submit"
          disabled={isPending || submitDisabled}
          className="rounded-full bg-olive px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-olive-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

export function TextField({
  name,
  label,
  defaultValue,
  error,
  type = "text",
  required,
  hint,
  autoComplete,
  min,
  max,
  step,
}: {
  name: string;
  label: string;
  defaultValue?: string | number | null;
  error?: string;
  type?: string;
  required?: boolean;
  hint?: string;
  autoComplete?: string;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <div>
      <label htmlFor={name} className={labelClass}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        defaultValue={defaultValue ?? ""}
        required={required}
        autoComplete={autoComplete}
        min={min}
        max={max}
        step={step}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? `${name}-error` : hint ? `${name}-hint` : undefined}
        className={inputClass}
      />
      {error ? (
        <p id={`${name}-error`} role="alert" className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      ) : hint ? (
        <p id={`${name}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function SwitchInput({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
      <span
        aria-hidden
        className="relative inline-flex h-6 w-11 items-center rounded-full bg-stone-300 transition-colors after:absolute after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform after:content-[''] peer-checked:bg-green-600 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-olive peer-focus-visible:ring-offset-2"
      />
      <span className="text-sm text-ink">{label}</span>
    </label>
  );
}

export function ToggleAction({
  label,
  checked,
  action,
  hidden,
}: {
  label: string;
  checked: boolean;
  action: ServerAction;
  hidden: Record<string, string>;
}) {
  const [isPending, startTransition] = useTransition();
  const toast = useToast();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      disabled={isPending}
      onClick={() => {
        const formData = new FormData();
        for (const [key, value] of Object.entries(hidden)) formData.set(key, value);
        formData.set("next", String(!checked));
        startTransition(async () => {
          const result = await action(formData);
          if (result.status === "success") {
            toast("success", result.message ?? "Saved.");
          } else {
            toast("error", result.message ?? "Something went wrong.");
          }
        });
      }}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${
        checked ? "bg-green-600" : "bg-stone-300"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-5" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

export function EditButton({ onEdit, label }: { onEdit: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onEdit}
      aria-label={label}
      title="Edit"
      className="rounded-lg p-2 text-muted transition-colors hover:bg-sage hover:text-olive"
    >
      <Pencil className="h-4 w-4" aria-hidden />
    </button>
  );
}

export function DeleteButton({
  label,
  action,
  hidden,
}: {
  label: string;
  action: ServerAction;
  hidden: Record<string, string>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useTransition();
  const toast = useToast();

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={`Delete ${label}`}
        title="Delete"
        className="rounded-lg p-2 text-muted transition-colors hover:bg-red-50 hover:text-red-700"
      >
        <Trash2 className="h-4 w-4" aria-hidden />
      </button>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1">
      <span className="text-xs font-medium text-red-800">Delete?</span>
      <button
        type="button"
        autoFocus
        disabled={isPending}
        aria-label="Confirm delete"
        title="Confirm delete"
        onClick={() => {
          const formData = new FormData();
          for (const [key, value] of Object.entries(hidden)) formData.set(key, value);
          startTransition(async () => {
            const result = await action(formData);
            setConfirming(false);
            toast(result.status === "success" ? "success" : "error", result.message ?? "Something went wrong.");
          });
        }}
        className="rounded-md bg-red-600 p-1.5 text-white transition-colors hover:bg-red-700 disabled:opacity-60"
      >
        <Check className="h-4 w-4" aria-hidden />
      </button>
      <button
        type="button"
        aria-label="Cancel delete"
        title="Cancel"
        onClick={() => setConfirming(false)}
        className="rounded-md border border-line p-1.5 text-muted transition-colors hover:text-ink"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </span>
  );
}
