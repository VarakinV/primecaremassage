"use client";

import { useState, type ChangeEvent, type FocusEvent } from "react";

export type FieldErrors<Field extends string> = Partial<Record<Field, string>>;

type Validate<Field extends string> = (values: Record<Field, string>) => FieldErrors<Field>;

export function useFieldErrors<Field extends string>(
  fields: readonly Field[],
  validate: Validate<Field>,
) {
  const [values, setValues] = useState<Record<Field, string>>(
    () =>
      Object.fromEntries(fields.map((field) => [field, ""])) as Record<Field, string>,
  );
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [errors, setErrors] = useState<FieldErrors<Field>>({});

  function apply(nextValues: Record<Field, string>, nextTouched: Partial<Record<Field, boolean>>) {
    const all = validate(nextValues);
    const visible: FieldErrors<Field> = {};
    for (const field of fields) {
      if (nextTouched[field] && all[field]) {
        visible[field] = all[field];
      }
    }
    setValues(nextValues);
    setTouched(nextTouched);
    setErrors(visible);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const name = event.target.name as Field;
    const nextValues = { ...values, [name]: event.target.value };
    const nextTouched = Object.values(touched).some(Boolean) ? touched : {};
    apply(nextValues, nextTouched);
  }

  function handleBlur(event: FocusEvent<HTMLInputElement>) {
    const name = event.target.name as Field;
    apply(values, { ...touched, [name]: true });
  }

  function validateAll(): boolean {
    const allTouched = Object.fromEntries(fields.map((field) => [field, true])) as Record<Field, boolean>;
    const all = validate(values);
    setTouched(allTouched);
    setErrors(all);
    if (Object.keys(all).length === 0) {
      return true;
    }
    const firstInvalid = fields.find((field) => all[field]);
    if (firstInvalid) {
      document.getElementById(firstInvalid)?.focus();
    }
    return false;
  }

  function showServerErrors(fieldErrors: FieldErrors<Field> | undefined) {
    setTouched(Object.fromEntries(fields.map((field) => [field, true])) as Record<Field, boolean>);
    setErrors(fieldErrors ?? {});
  }

  function reset() {
    setValues(Object.fromEntries(fields.map((field) => [field, ""])) as Record<Field, string>);
    setTouched({});
    setErrors({});
  }

  return { values, errors, handleChange, handleBlur, validateAll, showServerErrors, reset };
}
