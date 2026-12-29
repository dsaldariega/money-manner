import type {ReactNode} from "react";
import {Card} from "@/components/ui/card";
import {cx} from "@/components/ui/classes";
export type RecordCardProps={title:ReactNode;description?:ReactNode;icon?:ReactNode;status?:ReactNode;actions?:ReactNode;children:ReactNode;footer?:ReactNode;className?:string};
export function RecordCard({title,description,icon,status,actions,children,footer,className}:RecordCardProps){
 return <Card className={cx("flex min-w-0 flex-col gap-mm-card-content",className)}>
  <div className="flex min-w-0 items-start gap-2.5">
   {icon!=null&&<div aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-mm-control bg-mm-selected text-mm-primary">{icon}</div>}
   <div className="min-w-0 flex-1"><h3 className="m-0 break-words text-lg font-semibold tracking-tight">{title}</h3>{description!=null&&<div className="mt-1 break-words text-sm leading-normal text-mm-muted">{description}</div>}{status!=null&&<div className="mt-2">{status}</div>}</div>
   {actions!=null&&<div className="flex shrink-0 items-center gap-1">{actions}</div>}
  </div>
  <div className="flex min-w-0 flex-1 flex-col gap-3">{children}</div>
  {footer!=null&&<div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-mm-border pt-3">{footer}</div>}
 </Card>;
}
