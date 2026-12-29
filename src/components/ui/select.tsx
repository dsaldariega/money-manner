"use client";
import { useId, type ComponentPropsWithRef } from "react";
import { ChevronDown } from "lucide-react";
import { cx } from "./classes";
export function Select({label,id,className,children,...props}:ComponentPropsWithRef<"select">&{label:string}) {
  const generatedId=useId();
  const fieldId=id??generatedId;
  return <div className="flex min-w-0 flex-col gap-2"><label htmlFor={fieldId} className="text-sm font-medium text-mm-text">{label}</label><div className="relative min-w-0"><select {...props} id={fieldId} className={cx("peer mm-focus min-h-12 w-full min-w-0 appearance-none rounded-mm-control border border-solid border-mm-control-border bg-mm-surface py-2 pl-3 pr-10 font-sans text-base text-mm-text transition-colors hover:border-mm-primary/60 focus:border-mm-primary disabled:opacity-60",className)}>{children}</select><ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-mm-muted peer-focus:text-mm-primary"/></div></div>;
}
