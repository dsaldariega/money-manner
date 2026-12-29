"use client";
import {useEffect,useRef,useState,type KeyboardEvent} from "react";
import Link from "next/link";
import {Bell,Check,CircleAlert,CircleCheck,FileText,History,Info,LoaderCircle,Menu,Monitor,Moon,Settings,ShieldCheck,Sun,TriangleAlert,X} from "lucide-react";
import {BRAND_NAME} from "@/lib/brand";
import {navItems,navigationLabel} from "@/lib/navigation";
import type {AppNotification} from "@/lib/notifications";
import {useThemeMode} from "@/components/providers/theme-provider";
import {Button} from "@/components/ui/button";
import {ScrollRegion} from "@/components/ui/scroll-region";
import {cx} from "@/components/ui/classes";
import {useNotifications} from "@/hooks/use-notifications";
import type {NavigationState} from "@/hooks/use-navigation";
import {iconButton,menuItem,shellHeaderHeight} from "./layout-styles";

const appearances = [{value:"system",label:"System",icon:Monitor},{value:"light",label:"Light",icon:Sun},{value:"dark",label:"Dark",icon:Moon}] as const;
const pageIcons:Record<string,typeof Settings>={"/settings":Settings,"/activity":History,"/about":Info,"/privacy":ShieldCheck,"/terms":FileText};
const severityDetails={
 error:{label:"Urgent",icon:CircleAlert,tone:"bg-mm-danger-surface text-mm-danger-text"},
 warning:{label:"Warning",icon:TriangleAlert,tone:"bg-mm-warning-surface text-mm-warning-text"},
 info:{label:"Reminder",icon:Info,tone:"bg-mm-info-surface text-mm-info-text"},
 success:{label:"Milestone",icon:CircleCheck,tone:"bg-mm-selected text-mm-income-text"},
} satisfies Record<AppNotification["severity"],{label:string;icon:typeof Info;tone:string}>;

export function Header({navigation,mobileOpen,onOpenNavigation}:{navigation:NavigationState;mobileOpen:boolean;onOpenNavigation:()=>void}){
 const {pathname,pendingHref}=navigation;
 const {visibleNotifications,notificationsLoading,notificationsError,retryNotifications,dismissNotification,dismissAllNotifications}=useNotifications();
 const {preference,setPreference}=useThemeMode();
 const [panel,setPanel]=useState<"appearance"|"notifications"|null>(null);
 const panelRoot=useRef<HTMLDivElement>(null);
 const appearanceButton=useRef<HTMLButtonElement>(null);
 const notificationButton=useRef<HTMLButtonElement>(null);
 const appearancePanel=useRef<HTMLDivElement>(null);
 const notificationPanel=useRef<HTMLElement>(null);
 const notificationTitle=useRef<HTMLHeadingElement>(null);

 const activeHref=pendingHref??pathname;
 const PageIcon=navItems.find(item=>item.href===activeHref)?.icon??pageIcons[activeHref];
 const selectedAppearance=appearances.find(item=>item.value===preference)??appearances[0];
 const attention=visibleNotifications.filter(item=>item.severity==="error"||item.severity==="warning");
 const updates=visibleNotifications.filter(item=>item.severity==="info"||item.severity==="success");
 const alertCount=visibleNotifications.length;
 const notificationStatus=notificationsLoading?"Checking for alerts…":notificationsError?"Alerts unavailable":alertCount+" active "+(alertCount===1?"alert":"alerts");

 useEffect(()=>{
  if(!panel)return;
  if(panel==="appearance"){
   const options=appearancePanel.current;
   (options?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')??options?.querySelector<HTMLButtonElement>("button"))?.focus({preventScroll:true});
  }else notificationTitle.current?.focus({preventScroll:true});
  const outside=(event:PointerEvent)=>{
   if(event.target instanceof Node&&!panelRoot.current?.contains(event.target))setPanel(null);
  };
  document.addEventListener("pointerdown",outside);
  return ()=>document.removeEventListener("pointerdown",outside);
 },[panel]);

 function closePanel(restoreFocus=false){
  if(restoreFocus)(panel==="appearance"?appearanceButton.current:notificationButton.current)?.focus({preventScroll:true});
  setPanel(null);
 }

 function toggle(value:NonNullable<typeof panel>){setPanel(current=>current===value?null:value);}

 function handlePanelKey(event:KeyboardEvent<HTMLDivElement>){
  if(!panel)return;
  if(event.key==="Escape"){
   event.preventDefault();
   event.stopPropagation();
   closePanel(true);
   return;
  }
  if(panel!=="appearance"||!(event.target instanceof Node)||(!appearancePanel.current?.contains(event.target)&&!appearanceButton.current?.contains(event.target))||!["ArrowDown","ArrowUp","Home","End"].includes(event.key))return;
  const options=Array.from(appearancePanel.current?.querySelectorAll<HTMLButtonElement>("button")??[]);
  if(!options.length)return;
  event.preventDefault();
  const current=options.indexOf(document.activeElement as HTMLButtonElement);
  const next=event.key==="Home"?0:event.key==="End"?options.length-1:event.key==="ArrowDown"?(current+1)%options.length:(current<=0?options.length-1:current-1);
  options[next]?.focus();
 }

 function dismissFromList(item:AppNotification,button:HTMLButtonElement){
  if(document.activeElement===button){
   const buttons=Array.from(notificationPanel.current?.querySelectorAll<HTMLButtonElement>("[data-notification-dismiss]")??[]);
   const index=buttons.indexOf(button);
   (buttons[index+1]??buttons[index-1]??notificationTitle.current)?.focus({preventScroll:true});
  }
  dismissNotification(item.id);
 }

 function renderNotification(item:AppNotification){
  const severity=severityDetails[item.severity];
  const SeverityIcon=severity.icon;
  return <div key={item.id} className="flex min-w-0 items-start gap-1 border-b border-mm-border px-1 py-1.5 last:border-b-0">
   <Link href={item.href} onNavigate={event=>{
    event.preventDefault();
    dismissNotification(item.id);
    closePanel(true);
    navigation.navigate(item.href);
   }} className="mm-focus flex min-w-0 flex-1 items-start gap-2.5 rounded-mm-control p-2 hover:bg-mm-hover">
    <span aria-hidden="true" className={cx("grid size-9 shrink-0 place-items-center rounded-mm-control",severity.tone)}><SeverityIcon className="size-5"/></span>
    <span className="flex min-w-0 flex-1 flex-col gap-1">
     <span className="text-xs font-medium text-mm-muted">{severity.label}</span>
     <strong className="break-words text-sm">{item.title}</strong>
     <span className="break-words text-xs leading-5 text-mm-muted">{item.message}</span>
     <span className="text-xs font-semibold text-mm-primary">View details</span>
    </span>
   </Link>
   <button type="button" className={iconButton} data-notification-dismiss aria-label={"Dismiss "+item.title} onClick={event=>dismissFromList(item,event.currentTarget)}><X aria-hidden="true" className="size-4"/></button>
  </div>;
 }

 const panelClass="mm-popover absolute right-0 top-full z-40 mt-2 max-h-[calc(100dvh-5rem)] rounded-mm-card border border-solid border-mm-border bg-mm-surface text-mm-text shadow-xl";

 return <header className={cx("sticky top-0 z-20 flex items-center gap-1 border-b border-solid border-mm-border bg-mm-surface/95 px-3 backdrop-blur-md sm:px-6",shellHeaderHeight)}>
  <button type="button" className={cx(iconButton,"min-[1200px]:hidden")} aria-label="Open navigation" aria-expanded={mobileOpen} onClick={()=>{closePanel();onOpenNavigation();}}><Menu aria-hidden="true" className="size-6"/></button>
  <div className="mr-auto min-w-0 truncate text-sm font-semibold sm:text-base min-[1200px]:hidden">{BRAND_NAME}</div>
  <div className="mr-auto hidden min-w-0 items-center gap-2.5 text-sm font-medium text-mm-muted min-[1200px]:flex">
   {PageIcon&&<PageIcon aria-hidden="true" className="size-5 shrink-0 text-mm-primary"/>}
   <span className="truncate">{navigationLabel(activeHref)}</span>
  </div>
  <div ref={panelRoot} className="relative ml-auto flex shrink-0 items-center gap-1" onKeyDown={handlePanelKey} onBlur={event=>{
   if(!panel||!(event.relatedTarget instanceof Node))return;
   const trigger=panel==="appearance"?appearanceButton.current:notificationButton.current;
   const content=panel==="appearance"?appearancePanel.current:notificationPanel.current;
   if(!trigger?.contains(event.relatedTarget)&&!content?.contains(event.relatedTarget))setPanel(null);
  }}>
   <div className="relative">
    <button ref={appearanceButton} type="button" className={cx(iconButton,panel==="appearance"&&"bg-mm-hover")} title={"Appearance: "+selectedAppearance.label} aria-label={"Appearance: "+selectedAppearance.label} aria-expanded={panel==="appearance"} aria-controls={panel==="appearance"?"mm-header-appearance":undefined} onClick={()=>toggle("appearance")}><selectedAppearance.icon aria-hidden="true" className="size-5"/></button>
    {panel==="appearance"&&<div ref={appearancePanel} id="mm-header-appearance" role="group" aria-label="Appearance preferences" className={cx(panelClass,"w-36 max-w-[calc(100vw-1.5rem)] overflow-y-auto p-1.5")}>
     {appearances.map(item=><button key={item.value} type="button" aria-pressed={preference===item.value}
      className={cx(menuItem,"gap-2 px-2",preference===item.value&&"bg-mm-selected font-semibold text-mm-primary")}
      onClick={()=>{setPreference(item.value);closePanel(true);}}>
      <item.icon aria-hidden="true" className="size-4 shrink-0"/>
      <span className="min-w-0 flex-1">{item.label}</span>
      {preference===item.value&&<Check aria-hidden="true" className="size-4 shrink-0"/>}
     </button>)}
    </div>}
   </div>
   <button ref={notificationButton} type="button" className={cx(iconButton,panel==="notifications"&&"bg-mm-hover")} title="Notifications" aria-label={"Notifications: "+notificationStatus} aria-expanded={panel==="notifications"} aria-controls={panel==="notifications"?"mm-header-notifications":undefined} onClick={()=>toggle("notifications")}>
    <Bell aria-hidden="true" className="size-5"/>
    {notificationsError?<span aria-hidden="true" className="absolute top-1 right-1 rounded-full bg-mm-warning-surface px-1.5 text-xs font-bold text-mm-warning-text">!</span>:alertCount>0&&<span aria-hidden="true" className="absolute top-1 right-1 rounded-full bg-mm-danger-surface px-1 text-xs font-bold text-mm-danger-text">{Math.min(alertCount,9)}{alertCount>9?"+":""}</span>}
   </button>
   <Link href="/settings" aria-label="Settings" aria-current={pathname==="/settings"?"page":undefined} onNavigate={event=>{event.preventDefault();closePanel();navigation.navigate("/settings");}} className={cx(iconButton,"gap-2",activeHref==="/settings"&&"bg-mm-selected text-mm-primary")}><Settings aria-hidden="true" className="mm-icon-rotate size-5 shrink-0"/><span className="hidden text-sm font-semibold sm:block">Settings</span></Link>

   {panel==="notifications"&&<section ref={notificationPanel} id="mm-header-notifications" aria-labelledby="mm-notifications-title" className={cx(panelClass,"flex h-[420px] w-[min(380px,calc(100vw-1.5rem))] min-h-0 flex-col overflow-hidden")}>
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-1 gap-y-0 border-b border-mm-border px-3 py-2">
     <div className="min-w-0 flex-1">
      <h2 ref={notificationTitle} tabIndex={-1} id="mm-notifications-title" className="m-0 text-base font-semibold">Notifications</h2>
      <p aria-live="polite" className="mt-0.5 mb-0 text-xs text-mm-muted">{notificationStatus}</p>
     </div>
     {alertCount>0&&!notificationsError&&!notificationsLoading&&<Button variant="ghost" className="px-2" onClick={()=>{notificationTitle.current?.focus({preventScroll:true});dismissAllNotifications();}}>Clear all</Button>}
     <button type="button" className={iconButton} aria-label="Close notifications" onClick={()=>closePanel(true)}><X aria-hidden="true" className="size-5"/></button>
    </div>
    <ScrollRegion aria-label="Notification list" aria-busy={notificationsLoading||undefined} className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-2 [scrollbar-gutter:stable]">
     {notificationsLoading?<div role="status" className="flex min-h-full flex-col items-center justify-center gap-2 p-4 text-center text-sm text-mm-muted"><LoaderCircle aria-hidden="true" className="size-6 animate-spin text-mm-primary motion-reduce:animate-none"/><p className="m-0">Checking your budgets, goals and subscriptions…</p></div>:notificationsError?<div className="flex min-h-full flex-col items-center justify-center gap-3 p-4 text-center">
      <CircleAlert aria-hidden="true" className="size-7 text-mm-warning-text"/>
      <p role="alert" className="m-0 text-sm text-mm-muted">Couldn’t check your alerts. Please try again.</p>
      <Button variant="secondary" onClick={()=>{notificationTitle.current?.focus({preventScroll:true});retryNotifications();}}>Try again</Button>
     </div>:alertCount===0?<div className="flex min-h-full flex-col items-center justify-center gap-2 p-4 text-center">
      <CircleCheck aria-hidden="true" className="size-7 text-mm-income-text"/>
      <strong className="text-sm">You&apos;re all caught up!</strong>
      <p className="m-0 text-xs text-mm-muted">New reminders will appear here when relevant.</p>
     </div>:<>
      {attention.length>0&&<section aria-labelledby="mm-notifications-attention" className="py-2"><h3 id="mm-notifications-attention" className="m-0 px-2 py-1 text-xs font-semibold text-mm-warning-text">Needs attention</h3>{attention.map(renderNotification)}</section>}
      {updates.length>0&&<section aria-labelledby="mm-notifications-updates" className={cx("py-2",attention.length>0&&"border-t border-mm-border")}><h3 id="mm-notifications-updates" className="m-0 px-2 py-1 text-xs font-semibold text-mm-muted">Updates &amp; reminders</h3>{updates.map(renderNotification)}</section>}
     </>}
    </ScrollRegion>
    <p className="m-0 shrink-0 border-t border-mm-border px-3 py-2 text-xs text-mm-muted">Dismissed alerts may appear again when relevant.</p>
   </section>}
  </div>
 </header>;
}
