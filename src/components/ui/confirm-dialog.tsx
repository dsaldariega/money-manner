"use client";
import {useId,type ReactNode} from "react";
import {TriangleAlert} from "lucide-react";
import {Modal} from "./modal";
import {Button} from "./button";
import {Alert} from "./alert";
export function ConfirmDialog({title,description,confirmLabel="Delete",busy=false,error,onCancel,onConfirm}:{title:string;description:ReactNode;confirmLabel?:string;busy?:boolean;error?:string;onCancel:()=>void;onConfirm:()=>void}){
 const titleId=useId();
 return <Modal titleId={titleId} busy={busy} onClose={onCancel}><div className="flex flex-col gap-4 p-5 sm:p-6"><div aria-hidden="true" className="grid size-12 place-items-center rounded-xl bg-mm-danger-surface text-mm-danger-text"><TriangleAlert className="size-6"/></div><h2 id={titleId} className="text-xl font-semibold tracking-tight">{title}</h2><div className="text-base leading-relaxed text-mm-muted">{description}</div>{error&&<Alert tone="error">{error}</Alert>}<div className="mm-dialog-actions flex flex-wrap justify-end gap-2"><Button variant="secondary" disabled={busy} onClick={onCancel}>Cancel</Button><Button variant="danger" busy={busy} onClick={onConfirm}>{confirmLabel}</Button></div></div></Modal>;
}
