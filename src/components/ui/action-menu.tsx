"use client";
import { createContext, useContext, useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { MoreHorizontal, ChevronDown } from "lucide-react";
import { cx } from "./classes";
import { FloatingPanel } from "./floating-panel";

const MenuCloseContext=createContext<(()=>void)|null>(null);

export function ActionMenu({label,visibleLabel,children}:{label:string;visibleLabel?:string;children:ReactNode}) {
  const menuId=useId();
  const [host,setHost]=useState<HTMLElement|null>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const menu=useRef<HTMLDivElement>(null);
  const dismiss=useCallback(()=>setHost(null),[]);
  const close=useCallback(()=>{dismiss();trigger.current?.focus({preventScroll:true});},[dismiss]);
  useEffect(()=>{
    if(host)menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus({preventScroll:true});
  },[host]);
  return <div className="relative shrink-0">
    <button ref={trigger} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={Boolean(host)} aria-controls={host?menuId:undefined}
      className={cx("mm-icon-action mm-focus flex min-h-mm-control cursor-pointer items-center justify-center gap-2 rounded-mm-control text-mm-text hover:bg-mm-hover",visibleLabel?"border border-mm-control-border bg-mm-surface px-4 text-sm font-semibold":"size-mm-control border-0 bg-transparent")}
      onClick={()=>host?dismiss():setHost(trigger.current?.closest("dialog")??document.body)}
      onKeyDown={event=>{if(event.key==="ArrowDown"&&!host){event.preventDefault();setHost(trigger.current?.closest("dialog")??document.body);}}}>
      {visibleLabel?<>{visibleLabel}<ChevronDown className="size-4" aria-hidden="true"/></>:<MoreHorizontal className="size-5" aria-hidden="true"/>}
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
      }}><MenuCloseContext.Provider value={close}>{children}</MenuCloseContext.Provider></div>
    </FloatingPanel>}
  </div>;
}

export function ActionMenuItem({children,onClick,danger=false,disabled=false}:{children:ReactNode;onClick:()=>void;danger?:boolean;disabled?:boolean}) {
  const close=useContext(MenuCloseContext);
  return <button type="button" role="menuitem" tabIndex={-1} disabled={disabled} onClick={()=>{close?.();onClick();}} className={cx("mm-icon-action mm-focus flex min-h-mm-control w-full cursor-pointer items-center gap-2 rounded-mm-control border-0 bg-transparent px-3 py-2 text-left text-sm break-words transition-colors hover:bg-mm-hover disabled:cursor-not-allowed disabled:opacity-50",danger?"text-mm-danger-text":"text-mm-text")}><span className="flex min-w-0 flex-wrap items-center gap-2 [&>svg]:shrink-0">{children}</span></button>;
}
