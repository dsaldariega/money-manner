import type { ReactNode } from "react";
import { cx } from "./classes";
export type StatusTone="neutral"|"success"|"warning"|"danger"|"info";
export function StatusBadge({children,tone="neutral",className}:{children:ReactNode;tone?:StatusTone;className?:string}){
 return <span data-tone={tone} className={cx("inline-flex w-fit items-center gap-1.5 rounded-full bg-mm-hover px-2.5 py-1 text-xs font-medium text-mm-muted data-[tone=success]:bg-mm-selected data-[tone=success]:text-mm-primary data-[tone=warning]:bg-mm-warning-surface data-[tone=warning]:text-mm-warning-text data-[tone=danger]:bg-mm-danger-surface data-[tone=danger]:text-mm-danger-text data-[tone=info]:bg-mm-info-surface data-[tone=info]:text-mm-info-text",className)}><span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current"/>{children}</span>;
}
