"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { cx } from "./classes";

export function ActionMenu({label,children}:{label:string;children:(close:()=>void)=>ReactNode}) {
  const [open,setOpen]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const wasOpen=useRef(false);
  // The render callback only receives a state update; refs stay in effects and event handlers.
  const close=()=>setOpen(false);
  useEffect(()=>{
    if(wasOpen.current&&!open&&document.activeElement===document.body)trigger.current?.focus();
    wasOpen.current=open;
  },[open]);
  useEffect(()=>{
    if(!open)return;
    const pointer=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))setOpen(false);};
    const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"){setOpen(false);trigger.current?.focus();}};
    document.addEventListener("pointerdown",pointer);
    document.addEventListener("keydown",escape);
    return ()=>{document.removeEventListener("pointerdown",pointer);document.removeEventListener("keydown",escape);};
  },[open]);
  return <div ref={root} className="relative shrink-0"><button ref={trigger} type="button" aria-label={label} aria-expanded={open} className="mm-icon-action mm-focus grid size-11 cursor-pointer place-items-center rounded-mm-control border-0 bg-transparent text-mm-text hover:bg-mm-hover" onClick={()=>setOpen(value=>!value)}><MoreHorizontal className="size-5" aria-hidden="true"/></button>{open&&<div className="mm-popover absolute top-full right-0 z-20 mt-1 w-52 max-w-[calc(100vw-2rem)] rounded-mm-card border border-solid border-mm-border bg-mm-surface p-1 shadow-xl">{children(close)}</div>}</div>;
}

export function ActionMenuItem({children,onClick,danger=false}:{children:ReactNode;onClick:()=>void;danger?:boolean}) {
  return <button type="button" onClick={onClick} className={cx("mm-icon-action mm-focus flex min-h-[44px] w-full cursor-pointer items-center gap-2 rounded-mm-control border-0 bg-transparent px-3 py-2 text-left text-sm transition-colors hover:bg-mm-hover",danger?"text-mm-danger-text":"text-mm-text")}>{children}</button>;
}
