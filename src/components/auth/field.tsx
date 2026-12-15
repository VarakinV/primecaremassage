import type { ReactNode } from "react";

const inputBase =
  "w-full rounded-xl border px-4 py-3 text-[15px] text-ink placeholder:text-muted transition outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60";

export const inputClass = `${inputBase} border-line bg-cream/40 focus:border-olive focus:bg-white focus:ring-olive/20`;
export const inputErrorClass = `${inputBase} border-red-400 bg-red-50/50 focus:border-red-400 focus:bg-white focus:ring-red-200`;

export const labelClass = "mb-1.5 block text-sm font-medium text-ink";

export function Field({
  id,
  label,
  htmlFor,
  children,
  hint,
  error,
}: {
  id: string;
  label: string;
  htmlFor?: string;
  children: ReactNode;
  hint?: string;
  error?: string;
}) {
  return (
    <div>
      <label htmlFor={htmlFor ?? id} className={labelClass}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-700">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
      {message}
    </p>
  );
}

export function FormSuccess({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="rounded-xl border border-olive/20 bg-sage px-4 py-3 text-sm text-olive-dark"
    >
      {children}
    </div>
  );
}
