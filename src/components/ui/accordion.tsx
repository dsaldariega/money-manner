"use client";
import {useId,useState,type ReactNode} from "react";
import {ChevronDown} from "lucide-react";
import {cx} from "./classes";
export function Accordion({title,children,className}:{title:string;children:ReactNode;className?:string}){
 const id=useId(),[open,setOpen]=useState(false);
 return <section className={cx("rounded-mm-card border border-mm-border bg-mm-surface",className)}><button id={id+"-trigger"} type="button" aria-expanded={open} aria-controls={id+"-content"} onClick={()=>setOpen(v=>!v)} className="mm-icon-action mm-focus flex min-h-12 w-full items-center justify-between gap-3 rounded-mm-card px-4 py-3 text-left text-sm font-semibold transition-colors hover:bg-mm-hover">{title}<ChevronDown aria-hidden="true" className={cx("mm-icon-state size-5 shrink-0 text-mm-muted transition-transform motion-reduce:transition-none",open&&"rotate-180")}/></button><div id={id+"-content"} role="region" aria-labelledby={id+"-trigger"} hidden={!open}>{open&&<div className="mm-accordion-content px-4 pb-4 text-sm leading-relaxed text-mm-muted">{children}</div>}</div></section>;
}
