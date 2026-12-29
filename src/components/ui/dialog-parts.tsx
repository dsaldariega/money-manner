"use client";
import type {ComponentPropsWithRef,ReactNode} from "react";
import {X} from "lucide-react";
import {Button} from "./button";
import {cx} from "./classes";
import {ScrollRegion} from "./scroll-region";
import {useModalClose} from "./modal";

export const dialogContentClass="flex min-h-0 min-w-0 max-h-[calc(100dvh-1.5rem)] flex-col overflow-hidden rounded-[inherit] sm:max-h-[calc(100dvh-3rem)]";
export function DialogHeader({id,title,description,onClose,busy=false,icon}:{id:string;title:ReactNode;description?:ReactNode;onClose?:()=>void;busy?:boolean;icon?:ReactNode}){
 const requestClose=useModalClose();
 return <header className="flex shrink-0 items-start gap-3 border-b border-mm-border px-5 py-4 sm:px-6">
  {icon&&<div aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-mm-control bg-mm-selected text-mm-primary">{icon}</div>}
  <div className="min-w-0 flex-1"><h2 id={id} className="mm-dialog-title m-0 break-words">{title}</h2>{description!=null&&<p className="mt-1 mb-0 text-sm leading-relaxed text-mm-muted">{description}</p>}</div>
  {onClose&&<Button iconOnly variant="ghost" disabled={busy} aria-label="Close dialog" onClick={requestClose??onClose}><X aria-hidden="true" className="size-5"/></Button>}
 </header>;
}
export function DialogBody({className,...props}:ComponentPropsWithRef<"div">){
 return <ScrollRegion role="group" aria-label="Dialog content" {...props} className={cx("@container min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain [&>*]:shrink-0 px-5 py-4 sm:px-6",className)}/>;
}
export function DialogFooter({className,...props}:ComponentPropsWithRef<"div">){
 return <div {...props} className={cx("flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-mm-border bg-mm-surface px-5 py-4 sm:px-6",className)}/>;
}
