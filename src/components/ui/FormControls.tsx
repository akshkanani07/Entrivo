"use client";

import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  id?: string;
}

function FieldLabel({
  htmlFor,
  label,
  required,
}: {
  htmlFor: string;
  label: string;
  required?: boolean;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-sm font-medium leading-6 text-text"
    >
      {label}
      {required && (
        <span aria-hidden="true" className="ml-1 text-danger-fg">
          *
        </span>
      )}
    </label>
  );
}

function fieldDescriptionIds(
  id: string,
  hint?: string,
  error?: string,
  describedBy?: string
) {
  return [
    describedBy,
    hint ? `${id}-hint` : undefined,
    error ? `${id}-error` : undefined,
  ]
    .filter(Boolean)
    .join(" ") || undefined;
}

function FieldMessages({
  id,
  hint,
  error,
}: {
  id: string;
  hint?: string;
  error?: string;
}) {
  return (
    <>
      {hint && (
        <p id={`${id}-hint`} className="text-sm leading-6 text-text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          className="text-sm leading-6 text-danger-fg"
          role="alert"
        >
          {error}
        </p>
      )}
    </>
  );
}

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "id">,
    FieldProps {}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    id,
    label,
    hint,
    error,
    required,
    className,
    "aria-describedby": describedBy,
    "aria-invalid": ariaInvalid,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <div className="grid gap-1.5">
      <FieldLabel htmlFor={inputId} label={label} required={required} />
      <input
        {...props}
        ref={ref}
        id={inputId}
        required={required}
        aria-invalid={error ? true : ariaInvalid}
        aria-describedby={fieldDescriptionIds(inputId, hint, error, describedBy)}
        className={cn(
          "min-h-11 w-full rounded-control border border-strong bg-surface px-3 py-2",
          "text-base text-text placeholder:text-text-muted",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
          "disabled:cursor-not-allowed disabled:opacity-60",
          className
        )}
      />
      <FieldMessages id={inputId} hint={hint} error={error} />
    </div>
  );
});

export interface SelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "id">,
    FieldProps {
  children: ReactNode;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    {
      id,
      label,
      hint,
      error,
      required,
      className,
      children,
      "aria-describedby": describedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref
  ) {
    const generatedId = useId();
    const selectId = id ?? generatedId;
    return (
      <div className="grid gap-1.5">
        <FieldLabel htmlFor={selectId} label={label} required={required} />
        <select
          {...props}
          ref={ref}
          id={selectId}
          required={required}
          aria-invalid={error ? true : ariaInvalid}
          aria-describedby={fieldDescriptionIds(selectId, hint, error, describedBy)}
          className={cn(
            "min-h-11 w-full rounded-control border border-strong bg-surface px-3 py-2",
            "text-base text-text focus-visible:outline-none focus-visible:ring-2",
            "focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60",
            className
          )}
        >
          {children}
        </select>
        <FieldMessages id={selectId} hint={hint} error={error} />
      </div>
    );
  }
);

export interface TextareaProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id">,
    FieldProps {}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea(
    {
      id,
      label,
      hint,
      error,
      required,
      className,
      "aria-describedby": describedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref
  ) {
    const generatedId = useId();
    const textareaId = id ?? generatedId;
    return (
      <div className="grid gap-1.5">
        <FieldLabel htmlFor={textareaId} label={label} required={required} />
        <textarea
          {...props}
          ref={ref}
          id={textareaId}
          required={required}
          aria-invalid={error ? true : ariaInvalid}
          aria-describedby={fieldDescriptionIds(textareaId, hint, error, describedBy)}
          className={cn(
            "min-h-28 w-full resize-y rounded-control border border-strong bg-surface px-3 py-2",
            "text-base leading-6 text-text placeholder:text-text-muted",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
            "disabled:cursor-not-allowed disabled:opacity-60",
            className
          )}
        />
        <FieldMessages id={textareaId} hint={hint} error={error} />
      </div>
    );
  }
);

interface ChoiceProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "type">,
    FieldProps {
  children?: ReactNode;
  className?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, ChoiceProps>(
  function Checkbox(
    {
      id,
      label,
      hint,
      error,
      required,
      className,
      children,
      "aria-describedby": describedBy,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref
  ) {
    const generatedId = useId();
    const checkboxId = id ?? generatedId;
    const descriptionIds = fieldDescriptionIds(
      checkboxId,
      hint,
      error,
      describedBy
    );
    return (
      <div className={cn("grid gap-1.5", className)}>
        <label
          htmlFor={checkboxId}
          className="flex min-h-11 items-center gap-3 text-sm leading-6 text-text"
        >
          <input
            {...props}
            ref={ref}
            id={checkboxId}
            type="checkbox"
            required={required}
            aria-invalid={error ? true : ariaInvalid}
            aria-describedby={descriptionIds}
            className="h-5 w-5 shrink-0 rounded border-strong accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          />
          <span>{label}</span>
          {children}
        </label>
        <FieldMessages id={checkboxId} hint={hint} error={error} />
      </div>
    );
  }
);

export const Switch = forwardRef<HTMLInputElement, ChoiceProps>(function Switch(
  {
    id,
    label,
    hint,
    error,
    required,
    className,
    "aria-describedby": describedBy,
    "aria-invalid": ariaInvalid,
    ...props
  },
  ref
) {
  const generatedId = useId();
  const switchId = id ?? generatedId;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label
        htmlFor={switchId}
        className="flex min-h-11 cursor-pointer items-center justify-between gap-4 text-sm leading-6 text-text"
      >
        <span>{label}</span>
        <span
          className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-pill"
        >
          <input
            {...props}
            ref={ref}
            id={switchId}
            type="checkbox"
            role="switch"
            required={required}
            aria-invalid={error ? true : ariaInvalid}
            aria-describedby={fieldDescriptionIds(
              switchId,
              hint,
              error,
              describedBy
            )}
            className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
          />
          <span className="pointer-events-none absolute inset-0 rounded-pill bg-surface-secondary ring-1 ring-inset ring-strong transition-colors peer-checked:bg-brand peer-focus-visible:ring-2 peer-focus-visible:ring-focus-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background" />
          <span className="pointer-events-none absolute left-0.5 h-5 w-5 rounded-pill bg-surface shadow-sm transition-transform peer-checked:translate-x-5" />
        </span>
      </label>
      <FieldMessages id={switchId} hint={hint} error={error} />
    </div>
  );
});
