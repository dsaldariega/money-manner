"use client";
import {Check} from "lucide-react";
import type {ReactNode} from "react";
import {cx} from "./classes";
export function CheckControl({checked,onChange,disabled,label,toggle=false}:{checked:boolean;onChange:(value:boolean)=>void;disabled?:boolean;label:ReactNode;toggle?:boolean}){
 return <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm font-medium has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"><input type="checkbox" role={toggle?"switch":undefined} checked={checked} disabled={disabled} onChange={e=>onChange(e.target.checked)} className="peer sr-only"/><span aria-hidden="true" className={cx("relative mt-0.5 flex shrink-0 items-center border border-mm-control-border transition-colors peer-checked:border-mm-primary peer-checked:bg-mm-primary peer-focus-visible:ring-2 peer-focus-visible:ring-mm-primary peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-mm-surface",toggle?"h-6 w-11 rounded-full bg-mm-hover":"size-5 justify-center rounded-md bg-mm-surface")}>{toggle?<span className={cx("ml-0.5 size-5 rounded-full bg-mm-surface shadow-sm transition-transform motion-reduce:transition-none",checked&&"translate-x-5")}/>:checked?<Check className="size-4 text-mm-on-primary"/>:null}</span><span className="min-w-0 flex-1">{label}</span></label>;
}
