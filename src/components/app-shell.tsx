"use client";

import { useEffect, useRef, useState, useTransition, type MouseEvent, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeftRight, Bell, CalendarClock, ChartNoAxesCombined, ChevronDown, CircleHelp, History, LayoutDashboard, LogOut, Menu, Monitor, Moon, PiggyBank, RefreshCw, Settings, ShieldCheck, Sun, TrendingUp, Wallet, X } from "lucide-react";
import { buildNotifications, type AppNotification } from "@/lib/notifications";
import { getLocalDatabase, listLocalGoalContributions, listLocalAccounts, listLocalBudgets, listLocalGoals, listLocalSubscriptions, listLocalTransactions } from "@/database";
import { useThemeMode } from "@/components/theme-provider";
import { getGoogleDriveSession, GOOGLE_DRIVE_STATUS_EVENT, revokeGoogleDriveSession } from "@/sync/google-drive-session";
import { PageContentSkeleton } from "@/components/page-content-skeleton";
import { BRAND_NAME, BRAND_TAGLINE } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { LoadingState } from "@/components/ui/loading-state";
import { cx } from "@/components/ui/classes";

const WELCOME_DISMISSED_EVENT = "budgetnest:welcome-dismissed";
const waitForDisconnectTransition = () => new Promise<void>(resolve => window.setTimeout(resolve,650));
const welcomeKey="budgetnest-welcome-dismissed";
function welcomeWasDismissed() {
  try { return window.localStorage.getItem(welcomeKey)==="1"||window.sessionStorage.getItem(welcomeKey)==="1"; } catch { return false; }
}
function persistWelcomeDismissal() {
  try { window.localStorage.setItem(welcomeKey,"1"); } catch { /* optional browser preference */ }
  try { window.sessionStorage.setItem(welcomeKey,"1"); } catch { /* optional browser preference */ }
}

const navGroups = [
  { label:"Overview", items:[{ label:"Dashboard",href:"/",icon:LayoutDashboard }] },
  { label:"Money", items:[
    {label:"Accounts",href:"/accounts",icon:Wallet},{label:"Transactions",href:"/transactions",icon:ArrowLeftRight},
    {label:"Budgets",href:"/budgets",icon:ChartNoAxesCombined},{label:"Reports",href:"/reports",icon:ChartNoAxesCombined},{label:"Goals",href:"/goals",icon:PiggyBank},
  ]},
  { label:"Commitments", items:[
    {label:"Loans",href:"/loans",icon:TrendingUp},{label:"Subscriptions",href:"/subscriptions",icon:RefreshCw},{label:"Recurring",href:"/recurring",icon:CalendarClock},
  ]},
  { label:"Preferences", items:[
    {label:"Activity Log",href:"/activity",icon:History},{label:"Settings",href:"/settings",icon:Settings},{label:"About & Help",href:"/about",icon:CircleHelp},{label:"Privacy",href:"/privacy",icon:ShieldCheck},
  ]},
];
const appearances = [{value:"system",label:"System",icon:Monitor},{value:"light",label:"Light",icon:Sun},{value:"dark",label:"Dark",icon:Moon}] as const;
const iconButton = "mm-focus relative inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-mm-control border-0 bg-transparent p-2 text-mm-text hover:bg-mm-hover";
const menuItem = "mm-focus flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-mm-control border-0 bg-transparent px-3 py-2 text-left text-sm text-mm-text hover:bg-mm-hover";
const slides = [
  { eyebrow:"Welcome to "+BRAND_NAME,title:BRAND_TAGLINE,description:"Manage your accounts, income, expenses, loans, savings, budgets, and financial commitments in one simple place.",icon:Wallet },
  { eyebrow:"Take control of your finances",title:"See where your money is going.",description:"Track everyday money, manage repayments and commitments, and keep an eye on your progress without making finances feel complicated.",icon:ChartNoAxesCombined },
  { eyebrow:"Your money, your device",title:"Start with your local workspace.",description:"Your financial records are stored in this browser. No account or online service is required to use MoneyManner.",icon:ShieldCheck },
];

function Brand() {
  return <div className="flex min-w-0 items-center gap-3"><Image src="/brand/moneymanner-mark.svg" alt="" width={36} height={36} className="shrink-0" /><div className="min-w-0"><div className="truncate text-lg font-bold tracking-tight">{BRAND_NAME}</div><div className="truncate text-xs text-mm-muted">Personal finance</div></div></div>;
}
function Navigation({pathname,onSelect}:{pathname:string;onSelect?:()=>void}) {
  return <nav aria-label="Main navigation" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3 py-4">
    {navGroups.map(group=><div key={group.label}>
      <p className="mt-0 mb-2 px-3 text-xs font-semibold tracking-wide text-mm-muted uppercase">{group.label}</p>
      <div className="flex flex-col gap-1">{group.items.map(item=>{
        const selected=pathname===item.href;
        return <Link key={item.href} href={item.href} aria-current={selected?"page":undefined} onClick={onSelect}
          className={cx("mm-focus flex min-h-[44px] items-center gap-3 rounded-mm-control px-3 py-2 text-sm no-underline transition-colors hover:bg-mm-hover group",selected?"bg-mm-selected font-semibold text-mm-primary":"text-mm-text")}>
          <item.icon aria-hidden="true" className="size-5 shrink-0 transition-transform motion-safe:group-hover:scale-105"/><span>{item.label}</span>{selected&&<span aria-hidden="true" className="ml-auto size-1.5 rounded-full bg-mm-primary"/>}
        </Link>;
      })}</div>
    </div>)}
  </nav>;
}

function Welcome({onClose}:{onClose:()=>void}) {
  const [index,setIndex]=useState(0);
  const slide=slides[index];
  return <Modal titleId="mm-welcome-title" onClose={onClose}>
    <div className="flex justify-end p-3"><button type="button" className={iconButton} aria-label="Close welcome" onClick={onClose}><X className="size-5"/></button></div>
    <div className="flex min-h-[300px] flex-col items-center justify-center gap-4 px-6 py-8 text-center sm:px-10">
      <div className="grid size-16 place-items-center rounded-mm-card bg-mm-hover text-mm-primary"><slide.icon aria-hidden="true" className="size-8"/></div>
      <p className="m-0 text-xs font-semibold tracking-wide text-mm-primary uppercase">{slide.eyebrow}</p>
      <h2 id="mm-welcome-title" className="m-0 text-2xl font-bold tracking-tight">{slide.title}</h2>
      <p className="m-0 text-sm leading-6 text-mm-muted">{slide.description}</p>
    </div>
    <div className="flex flex-col gap-4 border-t border-solid border-mm-border p-5">
      <div className="flex justify-center gap-2" aria-label={`Onboarding slide ${index+1} of ${slides.length}`}>{slides.map((_,i)=><span key={i} className={cx("h-2 rounded-full",i===index?"w-6 bg-mm-primary":"w-2 bg-mm-hover")}/>)}</div>
      {index===slides.length-1?<Button onClick={onClose}>Continue to {BRAND_NAME}</Button>:<div className="flex justify-between"><Button variant="ghost" disabled={index===0} onClick={()=>setIndex(i=>i-1)}>Back</Button><Button onClick={()=>setIndex(i=>i+1)}>Next</Button></div>}
    </div>
  </Modal>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname=usePathname();
  const router=useRouter();
  const [navigationLoading,startNavigation]=useTransition();
  const [notifications,setNotifications]=useState<AppNotification[]>([]);
  const [dismissedIds,setDismissedIds]=useState<string[]>([]);
  const [notificationsLoading,setNotificationsLoading]=useState(true);
  const [welcomeOpen,setWelcomeOpen]=useState(false);
  useEffect(()=>{
    let active=true;
    const inspect=async()=>{
      if(welcomeWasDismissed()){persistWelcomeDismissal();if(active)setWelcomeOpen(false);return;}
      try{
        const db=getLocalDatabase();
        const counts=await Promise.all([db.accounts.count(),db.transactions.count(),db.budgets.count(),db.goals.count(),db.loans.count(),db.subscriptions.count(),db.recurring_rules.count(),db.activity.count()]);
        if(!active)return;
        if(counts.some(n=>n>0)){persistWelcomeDismissal();setWelcomeOpen(false);}
        else setWelcomeOpen(!welcomeWasDismissed());
      }catch{if(active)setWelcomeOpen(false);}
    };
    const dismiss=()=>{if(active)setWelcomeOpen(false);};
    const storage=(event:StorageEvent)=>{if(event.key===welcomeKey&&event.newValue==="1")dismiss();};
    void inspect();
    window.addEventListener(WELCOME_DISMISSED_EVENT,dismiss);
    window.addEventListener("storage",storage);
    window.addEventListener("budgetnest:data-changed",inspect);
    return()=>{active=false;window.removeEventListener(WELCOME_DISMISSED_EVENT,dismiss);window.removeEventListener("storage",storage);window.removeEventListener("budgetnest:data-changed",inspect);};
  },[]);
  const dismissWelcome=()=>{
    setWelcomeOpen(false);persistWelcomeDismissal();
    window.dispatchEvent(new Event(WELCOME_DISMISSED_EVENT));
  };
  useEffect(() => {
    let active = true;
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    let sequence=0;

    const loadNotifications = async () => {
      const request=++sequence;
      try {
        const [accounts, budgets, goals, subscriptions, transactions, contributions] = await Promise.all([
          listLocalAccounts(),
          listLocalBudgets(),
          listLocalGoals(),
          listLocalSubscriptions(),
          listLocalTransactions(),
          listLocalGoalContributions(),
        ]);
        if (!active||request!==sequence) return;
        const totals=new Map<string,number>();
        for(const item of contributions)totals.set(item.goal_id,(totals.get(item.goal_id)??0)+item.amount);
        setNotifications(buildNotifications({
          accounts: accounts.map((account) => ({ id: account.id, currency: account.currency })),
          budgets,
          expenses: transactions.filter((transaction) => transaction.transaction_type === "expense"),
          goals:goals.map(goal=>({...goal,current_amount:goal.current_amount+(totals.get(goal.id)??0)})),
          subscriptions,
        }));
      } catch (error) {
        if (active&&request===sequence) {
          console.error("Unable to load local notifications:", error);
          setNotifications([]);
        }
      } finally {
        if (active&&request===sequence) setNotificationsLoading(false);
      }
    };

    const handleDataChanged = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => void loadNotifications(), 180);
    };

    void loadNotifications();
    window.addEventListener("budgetnest:data-changed", handleDataChanged);
    window.addEventListener("focus",handleDataChanged);
    return () => {
      active = false;
      if (debounceTimer) clearTimeout(debounceTimer);
      window.removeEventListener("budgetnest:data-changed", handleDataChanged);
      window.removeEventListener("focus",handleDataChanged);
    };
  }, []);

  const visibleNotifications = notifications.filter(
    (item) => !dismissedIds.includes(item.id),
  );
  const dismissNotification = (id: string) =>
    setDismissedIds((current) => [...current, id]);
  const dismissAllNotifications = () =>
    setDismissedIds((current) => [
      ...current,
      ...visibleNotifications.map((item) => item.id),
    ]);


  const {preference,setPreference}=useThemeMode();
  const [mobileOpen,setMobileOpen]=useState(false);
  const [panel,setPanel]=useState<"appearance"|"notifications"|"profile"|null>(null);
  const panelRoot=useRef<HTMLDivElement>(null);
  const [googleDriveConnected,setGoogleDriveConnected]=useState(()=>Boolean(getGoogleDriveSession().token));
  const [googleDriveEmail,setGoogleDriveEmail]=useState(()=>getGoogleDriveSession().email);
  const [googleDriveDisconnecting,setGoogleDriveDisconnecting]=useState(false);
  useEffect(()=>{
    const handle=(event:Event)=>{
      const detail=(event as CustomEvent<{connected?:boolean;email?:string}>).detail;
      setGoogleDriveConnected(detail?.connected===true);
      setGoogleDriveEmail(detail?.connected===true?detail.email??"":"");
    };
    window.addEventListener(GOOGLE_DRIVE_STATUS_EVENT,handle);
    return ()=>window.removeEventListener(GOOGLE_DRIVE_STATUS_EVENT,handle);
  },[]);
  useEffect(()=>{
    if(!panel)return;
    const close=(event:PointerEvent)=>{if(event.target instanceof Node&&!panelRoot.current?.contains(event.target))setPanel(null);};
    const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"){setPanel(null);panelRoot.current?.querySelector<HTMLButtonElement>("[aria-expanded=true]")?.focus();}};
    document.addEventListener("pointerdown",close);
    document.addEventListener("keydown",escape);
    return ()=>{document.removeEventListener("pointerdown",close);document.removeEventListener("keydown",escape);};
  },[panel]);
  const closeMenus=()=>{setPanel(null);setMobileOpen(false);};
  const handleNavigationClick=(event:MouseEvent<HTMLElement>)=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||!(event.target instanceof Element))return;
    const anchor=event.target.closest("a");
    if(!anchor||anchor.hasAttribute("download")||(anchor.target&&anchor.target!=="_self"))return;
    const destination=new URL(anchor.href,window.location.href);
    if(destination.origin!==window.location.origin||destination.pathname===pathname)return;
    event.preventDefault();
    closeMenus();
    startNavigation(()=>router.push(destination.pathname+destination.search+destination.hash));
  };
  const disconnectGoogleDrive=async()=>{
    setPanel(null);setGoogleDriveDisconnecting(true);
    try { await Promise.all([revokeGoogleDriveSession(),waitForDisconnectTransition()]); }
    finally {setGoogleDriveConnected(false);setGoogleDriveEmail("");setGoogleDriveDisconnecting(false);}
  };
  const selectedAppearance=appearances.find(item=>item.value===preference)??appearances[0];
  const email=googleDriveEmail||"Local workspace";
  const toggle=(value:NonNullable<typeof panel>)=>setPanel(current=>current===value?null:value);
  const panelClass="absolute right-0 top-full z-40 mt-3 max-h-[calc(100dvh-5rem)] w-[min(380px,calc(100vw-2rem))] overflow-y-auto rounded-mm-card border border-solid border-mm-border bg-mm-surface p-2 text-mm-text shadow-xl";
  return (
    <div onClickCapture={handleNavigationClick} className="min-h-dvh bg-mm-background font-sans text-mm-text">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-mm-control focus:bg-mm-surface focus:p-3 focus:text-mm-text">Skip to content</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-solid border-mm-border bg-mm-surface min-[1200px]:flex">
        <div className="flex h-[68px] shrink-0 items-center border-b border-solid border-mm-border px-5"><Brand/></div>
        <Navigation pathname={pathname}/>
        <div className="m-3 rounded-mm-card bg-mm-hover p-3 text-xs leading-5 text-mm-muted"><strong className="text-mm-text">A little progress adds up.</strong><div>Build a clearer picture of your money, one entry at a time.</div></div>
      </aside>
      {mobileOpen&&<Modal titleId="mm-navigation-title" onClose={()=>setMobileOpen(false)} drawer>
        <div className="flex h-full min-h-0 flex-col">
          <div id="mm-navigation-title" className="flex h-[68px] shrink-0 items-center justify-between gap-2 border-b border-solid border-mm-border px-3"><Brand/><button type="button" className={iconButton} aria-label="Close navigation" onClick={()=>setMobileOpen(false)}><X className="size-5"/></button></div>
          <Navigation pathname={pathname} onSelect={()=>setMobileOpen(false)}/>
        </div>
      </Modal>}
      <div className="flex min-h-dvh min-w-0 flex-col min-[1200px]:ml-[264px]">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-1 border-b border-solid border-mm-border bg-mm-surface/95 px-3 backdrop-blur-md sm:h-[72px] sm:px-6">
          <button type="button" className={cx(iconButton,"min-[1200px]:hidden")} aria-label="Open navigation" aria-expanded={mobileOpen} onClick={()=>{setPanel(null);setMobileOpen(true);}}><Menu className="size-6"/></button>
          <div className="mr-auto min-w-0 truncate text-sm font-semibold sm:text-base min-[1200px]:hidden">{BRAND_NAME}</div>
          <div className="hidden min-w-0 flex-1 truncate text-sm font-semibold text-mm-muted min-[1200px]:block">{navGroups.flatMap(group=>group.items).find(item=>item.href===pathname)?.label??BRAND_NAME}</div>
          <div ref={panelRoot} className="relative ml-auto flex items-center gap-1">
            <button type="button" className={iconButton} aria-label={"Appearance: "+preference} aria-expanded={panel==="appearance"} onClick={()=>toggle("appearance")}><selectedAppearance.icon className="size-5"/></button>
            <button type="button" className={iconButton} aria-label={`Notifications (${visibleNotifications.length})`} aria-expanded={panel==="notifications"} onClick={()=>toggle("notifications")}><Bell className="size-5"/>{visibleNotifications.length>0&&<span className="absolute top-1 right-1 rounded-full bg-mm-danger-surface px-1 text-xs font-bold text-mm-danger-text">{Math.min(visibleNotifications.length,9)}{visibleNotifications.length>9?"+":""}</span>}</button>
            <button type="button" className={cx(iconButton,"gap-2")} aria-label="Open profile menu" aria-expanded={panel==="profile"} onClick={()=>toggle("profile")}><span className="grid size-8 shrink-0 place-items-center rounded-full bg-mm-primary text-xs font-bold text-mm-on-primary">{email[0]?.toUpperCase()??"L"}</span><span className="hidden max-w-[120px] truncate text-sm font-semibold sm:block">{email}</span><ChevronDown className="size-4"/></button>
            {panel==="appearance"&&<div className={cx(panelClass,"w-44")} aria-label="Appearance preferences">{appearances.map(item=><button key={item.value} type="button" aria-pressed={preference===item.value} className={cx(menuItem,preference===item.value&&"bg-mm-hover font-semibold text-mm-primary")} onClick={()=>{setPreference(item.value);setPanel(null);}}><item.icon className="size-4"/>{item.label}</button>)}</div>}
            {panel==="profile"&&<div className={panelClass} aria-label="Profile"><div className="border-b border-solid border-mm-border px-3 py-3"><div className="break-all text-sm font-bold">{email}</div><p className="mt-1 mb-0 text-xs leading-5 text-mm-muted">{googleDriveConnected?"Google Drive account connected":"Your financial data stays in this browser on this device."}</p></div><Link href="/settings" className={menuItem} onClick={closeMenus}><Settings className="size-4"/>Local settings</Link>{googleDriveConnected&&<button type="button" className={menuItem} onClick={()=>void disconnectGoogleDrive()}><LogOut className="size-4"/>Disconnect Google Drive</button>}</div>}
            {panel==="notifications"&&<section className={panelClass} aria-label="Notifications"><div className="flex items-center justify-between gap-2 px-3 py-2"><div><strong>Notifications</strong><p className="mt-1 mb-0 text-xs text-mm-muted">{visibleNotifications.length} active alerts</p></div>{visibleNotifications.length>0&&<Button variant="ghost" onClick={dismissAllNotifications}>Clear all</Button>}</div>
              {notificationsLoading?<p className="p-4 text-sm text-mm-muted">Checking your budgets and goals…</p>:visibleNotifications.length===0?<p className="p-4 text-center text-sm text-mm-muted">You&apos;re all caught up!</p>:visibleNotifications.map(item=><div key={item.id} className="flex items-start gap-1 border-t border-solid border-mm-border p-2"><Link href={item.href} onClick={()=>{dismissNotification(item.id);closeMenus();}} className="mm-focus min-w-0 flex-1 rounded-mm-control p-2 hover:bg-mm-hover"><div className="flex items-center gap-2"><span aria-hidden="true" className={cx("size-2 shrink-0 rounded-full",item.severity==="error"?"bg-mm-expense":item.severity==="warning"?"bg-mm-warning":item.severity==="success"?"bg-mm-income":"bg-mm-savings")}/><strong className="text-sm">{item.title}</strong></div><p className="mt-1 mb-0 text-xs leading-5 text-mm-muted">{item.message}</p><span className="text-xs font-semibold text-mm-primary">View details</span></Link><button type="button" className={iconButton} aria-label={"Dismiss "+item.title} onClick={()=>dismissNotification(item.id)}><X className="size-4"/></button></div>)}
              <p className="m-0 px-3 py-2 text-xs text-mm-muted">Dismissed alerts may appear again when relevant.</p>
            </section>}
          </div>
        </header>
        <main id="main-content" tabIndex={-1} aria-busy={navigationLoading} className="@container mx-auto w-full max-w-[1680px] min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{navigationLoading?<PageContentSkeleton/>:<div key={pathname} className="page-transition min-w-0">{children}</div>}</main>
        <footer className="border-t border-solid border-mm-border px-4 py-3 text-xs text-mm-muted sm:px-6">{BRAND_NAME} · {BRAND_TAGLINE}</footer>
      </div>
      {welcomeOpen&&<Welcome onClose={dismissWelcome}/>}
      {googleDriveDisconnecting&&<Modal titleId="mm-disconnect-title" busy onClose={()=>{}}><div id="mm-disconnect-title"><LoadingState label="Disconnecting Google Drive…"/></div></Modal>}
    </div>
  );
}
