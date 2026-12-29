"use client";
import { useId,type ComponentPropsWithRef } from "react";
import { cx } from "./classes";
export function Textarea({label,id,className,...props}:ComponentPropsWithRef<"textarea">&{label:string}) {
 const generated=useId(),fieldId=id??generated;
 return <div className="flex min-w-0 flex-col gap-2"><label htmlFor={fieldId} className="text-sm font-medium text-mm-text">{label}{props.required&&<span aria-hidden="true" className="ml-1 text-mm-danger-text">*</span>}</label><textarea {...props} id={fieldId} className={cx("mm-focus w-full min-w-0 rounded-mm-control border border-solid border-mm-control-border bg-mm-surface p-3 transition-colors hover:border-mm-primary/60 focus:border-mm-primary font-sans text-base text-mm-text placeholder:text-mm-muted/75 disabled:cursor-not-allowed disabled:opacity-60",className)}/></div>;
}
