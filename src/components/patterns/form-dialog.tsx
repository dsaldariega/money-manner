"use client";
import {useId,type FormEventHandler,type ReactNode} from "react";
import {Modal} from "@/components/ui/modal";
import {DialogHeader,DialogBody,DialogFooter,dialogContentClass} from "@/components/ui/dialog-parts";
import {cx} from "@/components/ui/classes";

export function FormDialog({title,description,children,actions,onClose,onSubmit,busy=false,size="standard",bodyClassName}:{title:ReactNode;description?:ReactNode;children:ReactNode;actions:ReactNode;onClose:()=>void;onSubmit:FormEventHandler<HTMLFormElement>;busy?:boolean;size?:"small"|"standard"|"wide";bodyClassName?:string}){
 const titleId=useId();
 return <Modal titleId={titleId} onClose={onClose} busy={busy} size={size} structured>
  <form onSubmit={onSubmit} className={dialogContentClass}>
   <DialogHeader id={titleId} title={title} description={description} onClose={onClose} busy={busy}/>
   <DialogBody className={cx("flex flex-col gap-4",bodyClassName)}>{children}</DialogBody>
   <DialogFooter>{actions}</DialogFooter>
  </form>
 </Modal>;
}
