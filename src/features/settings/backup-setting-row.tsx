import type { ReactNode } from "react";

/** Let actions use their intrinsic width and wrap only when the row cannot accommodate them. */
export function BackupSettingRow({title,description,icon,status,actions}:{title:string;description:string;icon:ReactNode;status?:ReactNode;actions:ReactNode}){
 return <div className="flex min-w-0 flex-col items-start gap-x-6 gap-y-3 @3xl:flex-row @3xl:flex-wrap @3xl:items-center">
  <div className="flex min-w-0 max-w-full items-start gap-3 @3xl:flex-[1_1_18rem]">
   <div aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-mm-control bg-mm-selected text-mm-primary">{icon}</div>
   <div className="min-w-0">
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"><h3 className="m-0 text-base font-semibold">{title}</h3>{status}</div>
    <p className="mt-1 mb-0 break-words text-sm leading-relaxed text-mm-muted">{description}</p>
   </div>
  </div>
  <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 @3xl:ml-auto @3xl:justify-end">{actions}</div>
 </div>;
}
