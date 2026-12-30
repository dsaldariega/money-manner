import type { ReactNode } from "react";

/** Keep backup actions aligned without stretching them across the card. */
export function BackupSettingRow({title,description,icon,status,actions}:{title:string;description:string;icon:ReactNode;status?:ReactNode;actions:ReactNode}){
 return <div className="grid min-w-0 items-center gap-3 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
  <div className="flex min-w-0 items-start gap-3">
   <div aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-mm-control bg-mm-selected text-mm-primary">{icon}</div>
   <div className="min-w-0">
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"><h3 className="m-0 text-base font-semibold">{title}</h3>{status}</div>
    <p className="mt-1 mb-0 break-words text-sm leading-relaxed text-mm-muted">{description}</p>
   </div>
  </div>
  <div className="flex min-w-0 flex-wrap items-center gap-2 @3xl:justify-end">{actions}</div>
 </div>;
}
