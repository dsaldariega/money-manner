import type { ReactNode } from "react";
import { X } from "lucide-react";
import { cx } from "./classes";

export function Alert({children,tone="info",onClose}:{children:ReactNode;tone?:"info"|"success"|"error"|"warning";onClose?:()=>void}) {
  return <div role={tone==="error"||tone==="warning"?"alert":"status"} className={cx("flex items-start justify-between gap-3 rounded-mm-control border border-current/10 p-4 text-sm leading-6",tone==="error"?"bg-mm-danger-surface text-mm-danger-text":tone==="warning"?"bg-mm-warning-surface text-mm-warning-text":tone==="success"?"bg-mm-selected text-mm-income-text":"bg-mm-info-surface text-mm-info-text")}><div className="min-w-0 flex-1">{children}</div>{onClose&&<button type="button" className="mm-focus flex size-mm-control -my-1 -mr-1 shrink-0 cursor-pointer items-center justify-center rounded-mm-control border-0 bg-transparent text-current" aria-label="Dismiss message" onClick={onClose}><X className="size-4"/></button>}</div>;
}
