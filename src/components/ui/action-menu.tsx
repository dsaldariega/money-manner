"use client";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { cx } from "./classes";
import { FloatingPanel } from "./floating-panel";

export function ActionMenu({label,children}:{label:string;children:(close:()=>void)=>ReactNode}) {
  const menuId=useId();
  const [host,setHost]=useState<HTMLElement|null>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const menu=useRef<HTMLDivElement>(null);
  const dismiss=useCallback(()=>setHost(null),[]);
  const close=()=>{dismiss();trigger.current?.focus({preventScroll:true});};
  useEffect(()=>{
    if(host)menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus({preventScroll:true});
  },[host]);
  return <div className="relative shrink-0">
    <button ref={trigger} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={Boolean(host)} aria-controls={host?menuId:undefined}
      className="mm-icon-action mm-focus grid size-mm-control cursor-pointer place-items-center rounded-mm-control border-0 bg-transparent text-mm-text hover:bg-mm-hover"
      onClick={()=>host?dismiss():setHost(trigger.current?.closest("dialog")??document.body)}
      onKeyDown={event=>{if(event.key==="ArrowDown"&&!host){event.preventDefault();setHost(trigger.current?.closest("dialog")??document.body);}}}>
      <MoreHorizontal className="size-5" aria-hidden="true"/>
    </button>
    {host&&<FloatingPanel anchor={trigger} host={host} onDismiss={dismiss} minWidth={208} align="end">
      <div id={menuId} ref={menu} role="menu" aria-label={label} onKeyDown={event=>{
        if(event.key==="Tab"){close();return;}
        if(!["ArrowDown","ArrowUp","Home","End"].includes(event.key))return;
        const items=Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')??[]);
        if(!items.length)return;
        event.preventDefault();
        const index=items.indexOf(document.activeElement as HTMLButtonElement);
        const next=event.key==="Home"?0:event.key==="End"?items.length-1:event.key==="ArrowDown"?(index+1)%items.length:(index<=0?items.length-1:index-1);
        items[next]?.focus();
      }}>{children(close)}</div>
    </FloatingPanel>}
  </div>;
}

export function ActionMenuItem({children,onClick,danger=false}:{children:ReactNode;onClick:()=>void;danger?:boolean}) {
  return <button type="button" role="menuitem" tabIndex={-1} onClick={onClick} className={cx("mm-icon-action mm-focus flex min-h-mm-control w-full cursor-pointer items-center gap-2 rounded-mm-control border-0 bg-transparent px-3 py-2 text-left text-sm transition-colors hover:bg-mm-hover",danger?"text-mm-danger-text":"text-mm-text")}>{children}</button>;
}
