"use client";
import Link from "next/link";
import {LoaderCircle} from "lucide-react";
import {navGroups} from "@/lib/navigation";
import type {NavigationState} from "@/hooks/use-navigation";
import {cx} from "@/components/ui/classes";
import {Brand} from "./brand";
import {ScrollRegion} from "@/components/ui/scroll-region";
import {shellHeaderHeight} from "./layout-styles";

export function Navigation({navigation,onSelect}:{navigation:NavigationState;onSelect?:()=>void}){
 const {pathname,pendingHref,navigate}=navigation;
 return <nav aria-label="Main navigation" className="flex min-h-0 flex-1 flex-col"><ScrollRegion aria-label="Navigation links" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-3">
  {navGroups.map(group=><div key={group.label} role="group" aria-label={group.label} className="flex shrink-0 flex-col gap-0.5">
   <p aria-hidden="true" className="m-0 px-3 pb-1 text-xs font-semibold tracking-wide text-mm-muted">{group.label}</p>
   {group.items.map(item=>{
    const current=pathname===item.href, pending=pendingHref===item.href, selected=(pendingHref??pathname)===item.href;
    return <Link key={item.href} href={item.href} aria-current={current?"page":undefined} aria-busy={pending||undefined}
     onNavigate={event=>{event.preventDefault();onSelect?.();navigate(item.href);}}
     className={cx("mm-focus mm-icon-action flex min-h-11 items-center gap-3 rounded-mm-control px-3 py-2 text-sm no-underline transition-colors hover:bg-mm-hover",selected?"bg-mm-selected font-semibold text-mm-primary":"text-mm-text")}>
      <item.icon aria-hidden="true" className="size-5 shrink-0"/>
      <span className="min-w-0 flex-1">{item.label}</span>
      {pending?<LoaderCircle aria-hidden="true" className="size-4 shrink-0 animate-spin motion-reduce:animate-none"/>:selected?<span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-mm-primary"/>:null}
    </Link>;
   })}
  </div>)}
 </ScrollRegion></nav>;
}

export function Sidebar({navigation}:{navigation:NavigationState}){
 return <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-solid border-mm-border bg-mm-surface min-[1200px]:flex">
  <div className={cx("flex items-center border-b border-solid border-mm-border px-5",shellHeaderHeight)}><Brand/></div>
  <Navigation navigation={navigation}/>
 </aside>;
}
