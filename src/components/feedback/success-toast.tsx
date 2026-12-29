"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CircleCheck, Pencil, Trash2, CircleAlert, Info, TriangleAlert, X } from "lucide-react";
import { cx } from "@/components/ui/classes";
export type ToastKind = "success" | "update" | "delete" | "warning" | "error" | "info";
type SuccessToastProps = { message: string; onClose: () => void; type?: ToastKind };


function getToastKind(message: string): ToastKind {
  if (/\b(deleted|removed)\b/i.test(message)) return "delete";
  if (/\b(updated|edited|changed)\b/i.test(message)) return "update";
  if (/\b(warning|attention|please check)\b/i.test(message)) return "warning";
  if (/\b(unable|failed|error|could not)\b/i.test(message)) return "error";
  if (/\b(info|reminder|processing)\b/i.test(message)) return "info";
  return "success";
}


const icons={success:CircleCheck,update:Pencil,delete:Trash2,warning:TriangleAlert,error:CircleAlert,info:Info};

/** Classify feedback at the action site instead of interpreting the message. */
export function useToastNotice(){
  const [notice,setNoticeState]=useState<{message:string;type:ToastKind}>({message:"",type:"success"});
  const setNotice=useCallback((message:string,type:ToastKind="success")=>setNoticeState({message,type}),[]);
  return [notice.message,setNotice,notice.type] as const;
}

export function SuccessToast({message,onClose,type}:SuccessToastProps) {
  const kind=type??getToastKind(message);
  const Icon=icons[kind];
  const closeRef=useRef(onClose);
  const [hovered,setHovered]=useState(false),[focused,setFocused]=useState(false);
  useEffect(()=>{closeRef.current=onClose;},[onClose]);
  useEffect(()=>{
    if(!message||hovered||focused)return;
    const timer=window.setTimeout(()=>closeRef.current(),kind==="error"||kind==="warning"?6000:4000);
    return ()=>window.clearTimeout(timer);
  },[message,kind,hovered,focused]);
  if(!message)return null;
  return <div onPointerEnter={event=>{if(event.pointerType==="mouse")setHovered(true);}} onPointerLeave={()=>setHovered(false)} onFocusCapture={()=>setFocused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(false);}} role={kind==="error"||kind==="warning"?"alert":"status"} className={cx("mm-toast fixed top-3 right-3 left-3 z-[1500] flex items-start gap-3 rounded-mm-card border border-solid border-mm-border p-3 shadow-lg sm:left-auto sm:w-[380px]",kind==="error"||kind==="delete"?"bg-mm-danger-surface text-mm-danger-text":kind==="warning"?"bg-mm-warning-surface text-mm-warning-text":kind==="info"?"bg-mm-info-surface text-mm-info-text":"bg-mm-surface text-mm-text")}><Icon aria-hidden="true" className={cx("mt-1 size-5 shrink-0",kind==="success"||kind==="update"?"text-mm-income-text":"")}/><span className="min-w-0 flex-1 break-words pt-0.5 text-sm font-medium leading-6">{message}</span><button type="button" onClick={onClose} aria-label="Dismiss notification" className="mm-focus grid size-mm-control -my-1 -mr-1 shrink-0 cursor-pointer place-items-center rounded-mm-control border-0 bg-transparent text-current"><X className="size-4"/></button></div>;
}
