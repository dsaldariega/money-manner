"use client";
import {useId,type ReactNode} from "react";
import {TriangleAlert} from "lucide-react";
import {Modal,useModalClose} from "./modal";
import {Button} from "./button";
import {Alert} from "./alert";
import {DialogHeader,DialogBody,DialogFooter,dialogContentClass} from "./dialog-parts";
function CancelButton({busy,onCancel}:{busy:boolean;onCancel:()=>void}){const close=useModalClose();return <Button variant="secondary" disabled={busy} onClick={close??onCancel}>Cancel</Button>;}
export function ConfirmDialog({title,description,confirmLabel="Delete",busy=false,error,onCancel,onConfirm}:{title:string;description:ReactNode;confirmLabel?:string;busy?:boolean;error?:string;onCancel:()=>void;onConfirm:()=>void}){
 const titleId=useId();
 return <Modal titleId={titleId} busy={busy} onClose={onCancel} size="standard" structured><div className={dialogContentClass}>
  <DialogHeader id={titleId} title={title} onClose={onCancel} busy={busy} icon={<TriangleAlert className="size-6 text-mm-danger-text"/>}/>
  <DialogBody className="flex flex-col gap-4"><div className="text-base leading-relaxed text-mm-muted">{description}</div>{error&&<Alert tone="error">{error}</Alert>}</DialogBody>
  <DialogFooter><CancelButton busy={busy} onCancel={onCancel}/><Button variant="danger" busy={busy} onClick={onConfirm}>{confirmLabel}</Button></DialogFooter>
 </div></Modal>;
}
