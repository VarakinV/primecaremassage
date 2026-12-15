"use client";

import { useRef, useState } from "react";

import { inputClass, labelClass } from "@/components/auth/field";
import { slugify } from "@/lib/validation/slug";

export function NameSlugFields({
  idPrefix,
  nameLabel,
  defaultName = "",
  defaultSlug = "",
  nameError,
  slugError,
}: {
  idPrefix: string;
  nameLabel: string;
  defaultName?: string;
  defaultSlug?: string;
  nameError?: string;
  slugError?: string;
}) {
  const [name, setName] = useState(defaultName);
  const [slug, setSlug] = useState(defaultSlug);
  const slugEdited = useRef(defaultSlug !== "");

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor={`${idPrefix}name`} className={labelClass}>
          {nameLabel}
        </label>
        <input
          id={`${idPrefix}name`}
          name="name"
          required
          value={name}
          onChange={(event) => {
            const value = event.target.value;
            setName(value);
            if (!slugEdited.current) setSlug(slugify(value));
          }}
          onBlur={() => {
            if (!slugEdited.current) setSlug((current) => slugify(current || name));
          }}
          aria-invalid={Boolean(nameError) || undefined}
          aria-describedby={nameError ? `${idPrefix}name-error` : undefined}
          className={inputClass}
        />
        {nameError ? (
          <p id={`${idPrefix}name-error`} role="alert" className="mt-1.5 text-sm text-red-700">
            {nameError}
          </p>
        ) : null}
      </div>
      <div>
        <label htmlFor={`${idPrefix}slug`} className={labelClass}>
          Slug <span className="font-normal text-muted">(filled in from the name)</span>
        </label>
        <input
          id={`${idPrefix}slug`}
          name="slug"
          required
          value={slug}
          onChange={(event) => {
            slugEdited.current = true;
            setSlug(event.target.value);
          }}
          aria-invalid={Boolean(slugError) || undefined}
          aria-describedby={slugError ? `${idPrefix}slug-error` : `${idPrefix}slug-hint`}
          className={inputClass}
        />
        {slugError ? (
          <p id={`${idPrefix}slug-error`} role="alert" className="mt-1.5 text-sm text-red-700">
            {slugError}
          </p>
        ) : (
          <p id={`${idPrefix}slug-hint`} className="mt-1.5 text-sm text-muted">
            Lowercase letters, numbers and hyphens.
          </p>
        )}
      </div>
    </div>
  );
}
