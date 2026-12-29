"use client";

import { useId, type ComponentPropsWithRef } from "react";
import { cx } from "./classes";
import { DateField } from "./date-field";

type FieldProps = ComponentPropsWithRef<"input"> & { label: string; hint?: string; error?: string; onValueChange?: (value:string)=>void };

export function Input({ label, hint, error, id, className, onValueChange, ...props }: FieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const message = error || hint;
  const descriptionId = message ? fieldId + "-description" : undefined;
  const describedBy = [props["aria-describedby"], descriptionId].filter(Boolean).join(" ") || undefined;
  if(props.type==="date") return <DateField {...props} onValueChange={onValueChange} id={fieldId} label={label} hint={hint} error={error} className={className}/>;
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={fieldId} className="text-sm font-medium text-mm-text">{label}{props.required&&<span aria-hidden="true" className="ml-1 text-mm-danger-text">*</span>}</label>
      <input {...props} id={fieldId} aria-invalid={error ? true : props["aria-invalid"]} aria-describedby={describedBy}
        className={cx("mm-focus min-h-12 w-full min-w-0 rounded-mm-control border border-solid bg-mm-surface px-3 py-2 font-sans text-base text-mm-text placeholder:text-mm-muted/75 transition-colors hover:border-mm-primary/60 focus:border-mm-primary disabled:cursor-not-allowed disabled:opacity-60", error ? "border-mm-danger-text" : "border-mm-control-border", className)} />
      {message && <span id={descriptionId} className={cx("text-xs leading-5", error ? "text-mm-danger-text" : "text-mm-muted")}>{message}</span>}
    </div>
  );
}
