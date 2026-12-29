"use client";
import {useCallback,useId,useRef,useState,type ReactNode} from "react";
import {Info} from "lucide-react";
import {Button} from "@/components/ui/button";
import {FloatingPanel} from "@/components/ui/floating-panel";

/** A non-modal, keyboard-accessible explanation for secondary guidance. */
export function ContextHelp({label,children}:{label:string;children:ReactNode}){
 const id=useId(),trigger=useRef<HTMLButtonElement>(null);
 const [host,setHost]=useState<HTMLElement|null>(null);
 const dismiss=useCallback(()=>setHost(null),[]);
 return <>
  <Button ref={trigger} variant="ghost" iconOnly aria-label={label} title={label} aria-expanded={!!host} aria-controls={host?id:undefined} aria-describedby={host?id:undefined} onClick={()=>host?dismiss():setHost(trigger.current?.closest("dialog")??document.body)} onKeyDown={event=>{if(event.key==="Tab")dismiss();}}><Info aria-hidden="true" className="size-5"/></Button>
  {host&&<FloatingPanel host={host} anchor={trigger} onDismiss={dismiss} align="end" minWidth={320}><div id={id} className="p-3 text-sm leading-relaxed text-mm-text">{children}</div></FloatingPanel>}
 </>;
}
