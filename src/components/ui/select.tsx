"use client";
import { useId, type ComponentPropsWithRef } from "react";
import { cx } from "./classes";

export function Select({label,id,className,children,...props}:ComponentPropsWithRef<"select">&{label:string}) {
  const generatedId=useId();
  const fieldId=id??generatedId;
  return <div className="flex min-w-0 flex-col gap-1.5"><label htmlFor={fieldId} className="text-sm font-medium text-mm-text">{label}</label><select {...props} id={fieldId} className={cx("mm-focus min-h-[44px] w-full min-w-0 rounded-mm-control border border-solid border-mm-control-border bg-mm-surface px-3 py-2 font-sans text-sm text-mm-text disabled:opacity-60",className)}>{children}</select></div>;
}
