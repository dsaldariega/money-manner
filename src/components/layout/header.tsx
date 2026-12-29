"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {Bell,Menu,Monitor,Moon,Settings,Sun,X} from "lucide-react";
import {BRAND_NAME} from "@/lib/brand";
import {useThemeMode} from "@/components/providers/theme-provider";
import {Button} from "@/components/ui/button";
import {ScrollRegion} from "@/components/ui/scroll-region";
import {cx} from "@/components/ui/classes";
import {useNotifications} from "@/hooks/use-notifications";
import type {NavigationState} from "@/hooks/use-navigation";
import {iconButton,menuItem,shellHeaderHeight} from "./layout-styles";
const appearances = [{value:"system",label:"System",icon:Monitor},{value:"light",label:"Light",icon:Sun},{value:"dark",label:"Dark",icon:Moon}] as const;

export function Header({navigation,mobileOpen,onOpenNavigation}:{navigation:NavigationState;mobileOpen:boolean;onOpenNavigation:()=>void}){
 const {pathname}=navigation;
 const {visibleNotifications,notificationsLoading,dismissNotification,dismissAllNotifications}=useNotifications();
  const {preference,setPreference}=useThemeMode();
  const [panel,setPanel]=useState<"appearance"|"notifications"|null>(null);
  const panelRoot=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!panel)return;
    const close=(event:PointerEvent)=>{if(event.target instanceof Node&&!panelRoot.current?.contains(event.target))setPanel(null);};
    const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"){setPanel(null);panelRoot.current?.querySelector<HTMLButtonElement>("[aria-expanded=true]")?.focus();}};
    document.addEventListener("pointerdown",close);
    document.addEventListener("keydown",escape);
    return ()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",escape);};
  },[panel]);
  const closeMenus=()=>{setPanel(null);};
  const selectedAppearance=appearances.find(item=>item.value===preference)??appearances[0];
  const toggle=(value:NonNullable<typeof panel>)=>setPanel(current=>current===value?null:value);
  const panelClass="mm-popover absolute right-0 top-full z-40 mt-3 max-h-[calc(100dvh-5rem)] rounded-mm-card border border-solid border-mm-border bg-mm-surface p-2 text-mm-text shadow-xl";

 return (
<header className={cx("sticky top-0 z-20 flex items-center gap-1 border-b border-solid border-mm-border bg-mm-surface/95 px-3 backdrop-blur-md sm:px-6",shellHeaderHeight)}>
          <button type="button" className={cx(iconButton,"min-[1200px]:hidden")} aria-label="Open navigation" aria-expanded={mobileOpen} onClick={()=>{setPanel(null);onOpenNavigation();}}><Menu className="size-6"/></button>
          <div className="mr-auto min-w-0 truncate text-sm font-semibold sm:text-base min-[1200px]:hidden">{BRAND_NAME}</div>
          <div ref={panelRoot} className="relative ml-auto flex items-center gap-1">
            <button type="button" className={iconButton} aria-label={"Appearance: "+preference} aria-expanded={panel==="appearance"} onClick={()=>toggle("appearance")}><selectedAppearance.icon className="size-5"/></button>
            <button type="button" className={iconButton} aria-label={`Notifications (${visibleNotifications.length})`} aria-expanded={panel==="notifications"} onClick={()=>toggle("notifications")}><Bell className="size-5"/>{visibleNotifications.length>0&&<span className="absolute top-1 right-1 rounded-full bg-mm-danger-surface px-1 text-xs font-bold text-mm-danger-text">{Math.min(visibleNotifications.length,9)}{visibleNotifications.length>9?"+":""}</span>}</button>
            <Link href="/settings" aria-label="Settings" aria-current={pathname==="/settings"?"page":undefined} onNavigate={event=>{event.preventDefault();closeMenus();navigation.navigate("/settings");}} className={cx(iconButton,"gap-2",(navigation.pendingHref??pathname)==="/settings"&&"bg-mm-selected text-mm-primary")}><Settings className="mm-icon-rotate size-5 shrink-0"/><span className="hidden text-sm font-semibold sm:block">Settings</span></Link>
            {panel==="appearance"&&<div className={cx(panelClass,"w-36 max-w-[calc(100vw-2rem)] overflow-y-auto")} aria-label="Appearance preferences">{appearances.map(item=><button key={item.value} type="button" aria-pressed={preference===item.value} className={cx(menuItem,preference===item.value&&"bg-mm-hover font-semibold text-mm-primary")} onClick={()=>{setPreference(item.value);setPanel(null);}}><item.icon className="size-4"/>{item.label}</button>)}</div>}

            {panel==="notifications"&&<section className={cx(panelClass,"flex h-[420px] w-[min(380px,calc(100vw-2rem))] min-h-0 flex-col")} aria-label="Notifications"><div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-mm-border px-3 py-2"><div><strong>Notifications</strong><p className="mt-1 mb-0 text-xs text-mm-muted">{visibleNotifications.length} active alerts</p></div>{visibleNotifications.length>0&&<Button variant="ghost" onClick={dismissAllNotifications}>Clear all</Button>}</div>
              <ScrollRegion aria-label="Notification list" aria-busy={notificationsLoading||undefined} className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto pr-2 [scrollbar-gutter:stable]">
              {notificationsLoading?<p className="p-4 text-sm text-mm-muted">Checking your budgets and goals…</p>:visibleNotifications.length===0?<p className="p-4 text-center text-sm text-mm-muted">You&apos;re all caught up!</p>:visibleNotifications.map(item=><div key={item.id} className="flex min-w-0 items-start gap-1 border-b border-mm-border p-2 last:border-b-0"><Link href={item.href} onNavigate={event=>{event.preventDefault();dismissNotification(item.id);closeMenus();navigation.navigate(item.href);}} className="mm-focus min-w-0 flex-1 rounded-mm-control p-2 hover:bg-mm-hover"><div className="flex items-center gap-2"><span aria-hidden="true" className={cx("size-2 shrink-0 rounded-full",item.severity==="error"?"bg-mm-expense":item.severity==="warning"?"bg-mm-warning":item.severity==="success"?"bg-mm-income":"bg-mm-savings")}/><strong className="min-w-0 break-words text-sm">{item.title}</strong></div><p className="mt-1 mb-0 break-words text-xs leading-5 text-mm-muted">{item.message}</p><span className="text-xs font-semibold text-mm-primary">View details</span></Link><button type="button" className={iconButton} aria-label={"Dismiss "+item.title} onClick={()=>dismissNotification(item.id)}><X className="size-4"/></button></div>)}
              </ScrollRegion>
              <p className="m-0 shrink-0 border-t border-mm-border px-3 py-2 text-xs text-mm-muted">Dismissed alerts may appear again when relevant.</p>
            </section>}
          </div>
        </header>
 );
}
