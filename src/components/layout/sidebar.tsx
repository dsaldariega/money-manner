"use client";
import Link from "next/link";
import {LoaderCircle} from "lucide-react";
import {navItems} from "@/lib/navigation";
import type {NavigationState} from "@/hooks/use-navigation";
import {cx} from "@/components/ui/classes";
import {Brand} from "./brand";
import {shellHeaderHeight} from "./layout-styles";

export function Navigation({navigation,onSelect}:{navigation:NavigationState;onSelect?:()=>void}){
 const {pathname,pendingHref,navigate}=navigation;
 return <nav aria-label="Main navigation" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
  {navItems.map(item=>{
   const current=pathname===item.href, pending=pendingHref===item.href, selected=(pendingHref??pathname)===item.href;
   return <Link key={item.href} href={item.href} aria-current={current?"page":undefined} aria-busy={pending||undefined}
    onNavigate={event=>{event.preventDefault();onSelect?.();navigate(item.href);}}
    className={cx("mm-focus mm-icon-action flex min-h-11 items-center gap-3 rounded-mm-control px-3 py-2 text-sm no-underline transition-colors hover:bg-mm-hover",selected?"bg-mm-selected font-semibold text-mm-primary":"text-mm-text")}>
     <item.icon aria-hidden="true" className="size-5 shrink-0"/>
     <span className="min-w-0 flex-1">{item.label}</span>
     {pending?<LoaderCircle aria-hidden="true" className="size-4 shrink-0 animate-spin motion-reduce:animate-none"/>:selected?<span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-mm-primary"/>:null}
   </Link>;
  })}
 </nav>;
}
export function Sidebar({navigation}:{navigation:NavigationState}){
 return <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-solid border-mm-border bg-mm-surface min-[1200px]:flex">
  <div className={cx("flex items-center border-b border-solid border-mm-border px-5",shellHeaderHeight)}><Brand/></div>
  <Navigation navigation={navigation}/>
 </aside>;
}
