"use client";
import {useEffect,useId,useRef,useState,type FormEventHandler,type ReactNode} from "react";
import {Modal,useModalClose} from "@/components/ui/modal";
import {Button} from "@/components/ui/button";
import {DialogHeader,DialogBody,DialogFooter,dialogContentClass} from "@/components/ui/dialog-parts";
import {cx} from "@/components/ui/classes";

/** Cancel uses the same guarded, animated dismissal as Escape and the close control. */
export function FormCancelButton({disabled=false}:{disabled?:boolean}){
 const requestClose=useModalClose();
 return <Button variant="secondary" disabled={disabled||!requestClose} onClick={()=>requestClose?.()}>Cancel</Button>;
}

function DiscardActions({onContinue,onDiscard}:{onContinue:()=>void;onDiscard:()=>void}){
 const requestClose=useModalClose();
 const keepEditing=useRef<HTMLButtonElement>(null);
 useEffect(()=>{keepEditing.current?.focus();},[]);
 return <div className="flex w-full flex-col gap-3">
  <p role="alert" className="m-0 text-sm text-mm-warning-text">You have unsaved changes. Discard them or continue editing.</p>
  <div className="flex flex-wrap justify-end gap-2">
   <Button ref={keepEditing} variant="secondary" onClick={onContinue}>Continue editing</Button>
   <Button variant="danger" onClick={()=>{onDiscard();requestClose?.();}}>Discard changes</Button>
  </div>
 </div>;
}

export function FormDialog({title,description,children,actions,onClose,onSubmit,busy=false,size="standard",bodyClassName}:{title:ReactNode;description?:ReactNode;children:ReactNode;actions:ReactNode;onClose:()=>void;onSubmit:FormEventHandler<HTMLFormElement>;busy?:boolean;size?:"small"|"standard"|"wide";bodyClassName?:string}){
 const titleId=useId(),formRef=useRef<HTMLFormElement>(null),dirty=useRef(false),allowDiscard=useRef(false);
 const [confirmDiscard,setConfirmDiscard]=useState(false);
 const markDirty=()=>{dirty.current=true;};
 useEffect(()=>{
  const form=formRef.current;
  // Select and DateField change controlled state without dispatching a native input change.
  form?.addEventListener("mm-form-edit",markDirty);
  return ()=>form?.removeEventListener("mm-form-edit",markDirty);
 },[]);
 return <Modal titleId={titleId} onClose={onClose} busy={busy} size={size} structured canClose={()=>{
  if(!dirty.current||allowDiscard.current)return true;
  setConfirmDiscard(true);
  return false;
 }}>
  <form ref={formRef} onChangeCapture={markDirty} onSubmit={event=>{
   if(confirmDiscard){event.preventDefault();return;}
   onSubmit(event);
  }} className={dialogContentClass}>
   <DialogHeader id={titleId} title={title} description={description} onClose={onClose} busy={busy}/>
   <DialogBody inert={confirmDiscard} className={cx("flex flex-col gap-4",bodyClassName)}>{children}</DialogBody>
   <DialogFooter>{confirmDiscard?<DiscardActions onContinue={()=>{
    setConfirmDiscard(false);
    requestAnimationFrame(()=>formRef.current?.querySelector<HTMLButtonElement>('button[type="submit"]')?.focus());
   }} onDiscard={()=>{allowDiscard.current=true;}}/>:actions}</DialogFooter>
  </form>
 </Modal>;
}
