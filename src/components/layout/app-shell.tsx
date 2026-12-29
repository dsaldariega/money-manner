"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeftRight, Bell, CalendarClock, ChartNoAxesCombined, ChartPie, LayoutDashboard, Menu, Monitor, Moon, PiggyBank, RefreshCw, Settings, ShieldCheck, Sun, TrendingUp, Wallet, X, FlaskConical } from "lucide-react";
import {useDemoMode} from "@/components/use-demo-mode";
import {navigateWorkspace,workspaceDatabaseName,PERSONAL_DATABASE_NAME} from "@/lib/workspace-mode";
import { connectWorkspaceRefresh } from "@/lib/workspace-refresh";
import { buildNotifications, type AppNotification } from "@/lib/notifications";
import {calculateGoalSavedAmount} from "@/domain/goal";
import { getLocalDatabase, listLocalGoalContributions, listLocalAccounts, listLocalBudgets, listLocalGoals, listLocalSubscriptions, listLocalBudgetExpenses } from "@/database";
import { useThemeMode } from "@/components/providers/theme-provider";
import { BRAND_NAME, BRAND_TAGLINE } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { cx } from "@/components/ui/classes";

const WELCOME_DISMISSED_EVENT = "budgetnest:welcome-dismissed";
const welcomeKey="budgetnest-welcome-dismissed";
function welcomeWasDismissed() {
  try { return window.localStorage.getItem(welcomeKey)==="1"||window.sessionStorage.getItem(welcomeKey)==="1"; } catch { return false; }
}
function persistWelcomeDismissal() {
  try { window.localStorage.setItem(welcomeKey,"1"); } catch { /* optional browser preference */ }
  try { window.sessionStorage.setItem(welcomeKey,"1"); } catch { /* optional browser preference */ }
}

const navItems = [
  {label:"Dashboard",href:"/",icon:LayoutDashboard},
  {label:"Accounts",href:"/accounts",icon:Wallet},
  {label:"Transactions",href:"/transactions",icon:ArrowLeftRight},
  {label:"Budgets",href:"/budgets",icon:ChartPie},
  {label:"Savings Goals",href:"/goals",icon:PiggyBank},
  {label:"Loans",href:"/loans",icon:TrendingUp},
  {label:"Subscriptions",href:"/subscriptions",icon:CalendarClock},
  {label:"Recurring",href:"/recurring",icon:RefreshCw},
  {label:"Reports",href:"/reports",icon:ChartNoAxesCombined},
];
const appearances = [{value:"system",label:"System",icon:Monitor},{value:"light",label:"Light",icon:Sun},{value:"dark",label:"Dark",icon:Moon}] as const;
const iconButton = "mm-icon-action mm-focus relative inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-mm-control border-0 bg-transparent p-2 text-mm-text hover:bg-mm-hover";
const menuItem = "mm-icon-action mm-focus flex min-h-[44px] w-full cursor-pointer items-center gap-3 rounded-mm-control border-0 bg-transparent px-3 py-2 text-left text-sm text-mm-text hover:bg-mm-hover";

function Brand() {
  return <div className="flex min-w-0 items-center gap-3"><Image src="/brand/moneymanner-mark.svg" alt="" width={36} height={36} className="shrink-0" /><div className="min-w-0"><div className="truncate text-lg font-bold tracking-tight">{BRAND_NAME}</div><div className="truncate text-xs text-mm-muted">Personal finance</div></div></div>;
}
function Navigation({pathname,onSelect}:{pathname:string;onSelect?:()=>void}) {
  return <nav aria-label="Main navigation" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
    {navItems.map(item=>{
      const selected=pathname===item.href;
      return <Link key={item.href} href={item.href} aria-current={selected?"page":undefined} onNavigate={onSelect}
        className={cx("mm-focus mm-icon-action flex min-h-11 items-center gap-3 rounded-mm-control px-3 py-2 text-sm no-underline transition-colors hover:bg-mm-hover",selected?"bg-mm-selected font-semibold text-mm-primary":"text-mm-text")}>
        <item.icon aria-hidden="true" className="size-5 shrink-0"/>
        <span className="min-w-0 flex-1">{item.label}</span>
        {selected&&<span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-mm-primary"/>}
      </Link>;
    })}
  </nav>;
}

function Welcome({onClose}:{onClose:()=>void}) {
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 async function explore(){
  if(busy)return;setBusy(true);setError("");
  try{const {generateDemoData}=await import("@/database/demo-data");await generateDemoData();navigateWorkspace(true);onClose();}
  catch(cause){setError(cause instanceof Error?cause.message:"Unable to open Demo Space.");setBusy(false);}
 }
 return <Modal titleId="mm-welcome-title" busy={busy} onClose={onClose}>
  <div className="flex flex-col gap-5 p-5 sm:p-8">
   <div className="flex items-start justify-between gap-2"><div className="grid size-14 place-items-center rounded-mm-card bg-mm-selected text-mm-primary"><Wallet aria-hidden="true" className="size-7"/></div><button type="button" disabled={busy} className={iconButton} aria-label="Close welcome" onClick={onClose}><X className="size-5"/></button></div>
   <div><p className="m-0 text-xs font-semibold uppercase tracking-wide text-mm-primary">Welcome to {BRAND_NAME}</p><h2 id="mm-welcome-title" className="mt-2 mb-0 text-2xl font-semibold tracking-tight">{BRAND_TAGLINE}</h2><p className="mt-2 mb-0 text-sm leading-6 text-mm-muted">Choose how you want to begin. Your personal records stay in this browser, and no sign-in is required.</p></div>
   <div className="grid gap-3 sm:grid-cols-2">
    <div className="flex flex-col gap-3 rounded-mm-card border border-mm-border p-4"><Wallet className="size-6 text-mm-primary" aria-hidden="true"/><h3 className="m-0 font-semibold">Start fresh</h3><p className="m-0 flex-1 text-sm text-mm-muted">Create your own accounts and record your finances. No data is erased.</p><Button disabled={busy} onClick={onClose}>Start fresh</Button></div>
    <div className="flex flex-col gap-3 rounded-mm-card border border-mm-border p-4"><FlaskConical className="size-6 text-mm-primary" aria-hidden="true"/><h3 className="m-0 font-semibold">Explore demo</h3><p className="m-0 flex-1 text-sm text-mm-muted">Try fictional finances in a separate workspace. Return to personal finances anytime.</p><Button variant="secondary" busy={busy} onClick={()=>void explore()}>Explore demo</Button></div>
   </div>
   {error&&<p role="alert" className="m-0 text-sm text-mm-danger-text">{error}</p>}
   <p className="m-0 flex items-center gap-2 text-xs text-mm-muted"><ShieldCheck aria-hidden="true" className="size-4 shrink-0"/>Your data stays under your control.</p>
  </div>
 </Modal>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const demo=useDemoMode();
  useEffect(()=>{const restore=(event:PageTransitionEvent)=>{if(event.persisted&&getLocalDatabase().name!==workspaceDatabaseName())window.location.reload();};window.addEventListener("pageshow",restore);return()=>window.removeEventListener("pageshow",restore);},[]);
  useEffect(()=>connectWorkspaceRefresh(),[]);
  const pathname=usePathname();
  const [notifications,setNotifications]=useState<AppNotification[]>([]);
  const [dismissedIds,setDismissedIds]=useState<string[]>([]);
  const [notificationsLoading,setNotificationsLoading]=useState(true);
  const [welcomeOpen,setWelcomeOpen]=useState(false);
  useEffect(()=>{
    let active=true;
    const inspect=async()=>{
      if(getLocalDatabase().name!==PERSONAL_DATABASE_NAME){if(active)setWelcomeOpen(false);return;}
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
        const [accounts, budgets, goals, subscriptions, contributions] = await Promise.all([
          listLocalAccounts(),
          listLocalBudgets(),
          listLocalGoals(),
          listLocalSubscriptions(),
          listLocalGoalContributions(),
        ]);
        if (!active||request!==sequence) return;
        const transactions=await listLocalBudgetExpenses(budgets);
        if (!active||request!==sequence) return;
        const contributionsByGoal=new Map<string,typeof contributions>();
        for(const item of contributions){const rows=contributionsByGoal.get(item.goal_id);if(rows)rows.push(item);else contributionsByGoal.set(item.goal_id,[item]);}
        const currencyByAccount=new Map(accounts.map(account=>[account.id,account.currency]));
        setNotifications(buildNotifications({
          accounts: accounts.map((account) => ({ id: account.id, currency: account.currency })),
          budgets,
          expenses: transactions.filter((transaction) => transaction.transaction_type === "expense"),
          goals:goals.map(goal=>({...goal,current_amount:calculateGoalSavedAmount(goal.current_amount,contributionsByGoal.get(goal.id)??[],currencyByAccount.get(goal.account_id)??"PHP")})),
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
  const closeMenus=()=>{setPanel(null);setMobileOpen(false);};
  const selectedAppearance=appearances.find(item=>item.value===preference)??appearances[0];
  const toggle=(value:NonNullable<typeof panel>)=>setPanel(current=>current===value?null:value);
  const panelClass="mm-popover absolute right-0 top-full z-40 mt-3 max-h-[calc(100dvh-5rem)] w-[min(380px,calc(100vw-2rem))] overflow-y-auto rounded-mm-card border border-solid border-mm-border bg-mm-surface p-2 text-mm-text shadow-xl";
  return (
    <div className="min-h-dvh bg-mm-background font-sans text-mm-text">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-mm-control focus:bg-mm-surface focus:p-3 focus:text-mm-text">Skip to content</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-solid border-mm-border bg-mm-surface min-[1200px]:flex">
        <div className="flex h-[68px] shrink-0 items-center border-b border-solid border-mm-border px-5"><Brand/></div>
        <Navigation pathname={pathname}/>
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
          <div ref={panelRoot} className="relative ml-auto flex items-center gap-1">
            <button type="button" className={iconButton} aria-label={"Appearance: "+preference} aria-expanded={panel==="appearance"} onClick={()=>toggle("appearance")}><selectedAppearance.icon className="size-5"/></button>
            <button type="button" className={iconButton} aria-label={`Notifications (${visibleNotifications.length})`} aria-expanded={panel==="notifications"} onClick={()=>toggle("notifications")}><Bell className="size-5"/>{visibleNotifications.length>0&&<span className="absolute top-1 right-1 rounded-full bg-mm-danger-surface px-1 text-xs font-bold text-mm-danger-text">{Math.min(visibleNotifications.length,9)}{visibleNotifications.length>9?"+":""}</span>}</button>
            <Link href="/settings" aria-label="Settings" aria-current={pathname==="/settings"?"page":undefined} onNavigate={closeMenus} className={cx(iconButton,"gap-2",pathname==="/settings"&&"bg-mm-selected text-mm-primary")}><Settings className="mm-icon-rotate size-5 shrink-0"/><span className="hidden text-sm font-semibold sm:block">Settings</span></Link>
            {panel==="appearance"&&<div className={cx(panelClass,"w-44")} aria-label="Appearance preferences">{appearances.map(item=><button key={item.value} type="button" aria-pressed={preference===item.value} className={cx(menuItem,preference===item.value&&"bg-mm-hover font-semibold text-mm-primary")} onClick={()=>{setPreference(item.value);setPanel(null);}}><item.icon className="size-4"/>{item.label}</button>)}</div>}

            {panel==="notifications"&&<section className={panelClass} aria-label="Notifications"><div className="flex items-center justify-between gap-2 px-3 py-2"><div><strong>Notifications</strong><p className="mt-1 mb-0 text-xs text-mm-muted">{visibleNotifications.length} active alerts</p></div>{visibleNotifications.length>0&&<Button variant="ghost" onClick={dismissAllNotifications}>Clear all</Button>}</div>
              {notificationsLoading?<p className="p-4 text-sm text-mm-muted">Checking your budgets and goals…</p>:visibleNotifications.length===0?<p className="p-4 text-center text-sm text-mm-muted">You&apos;re all caught up!</p>:visibleNotifications.map(item=><div key={item.id} className="flex items-start gap-1 border-t border-solid border-mm-border p-2"><Link href={item.href} onNavigate={()=>{dismissNotification(item.id);closeMenus();}} className="mm-focus min-w-0 flex-1 rounded-mm-control p-2 hover:bg-mm-hover"><div className="flex items-center gap-2"><span aria-hidden="true" className={cx("size-2 shrink-0 rounded-full",item.severity==="error"?"bg-mm-expense":item.severity==="warning"?"bg-mm-warning":item.severity==="success"?"bg-mm-income":"bg-mm-savings")}/><strong className="text-sm">{item.title}</strong></div><p className="mt-1 mb-0 text-xs leading-5 text-mm-muted">{item.message}</p><span className="text-xs font-semibold text-mm-primary">View details</span></Link><button type="button" className={iconButton} aria-label={"Dismiss "+item.title} onClick={()=>dismissNotification(item.id)}><X className="size-4"/></button></div>)}
              <p className="m-0 px-3 py-2 text-xs text-mm-muted">Dismissed alerts may appear again when relevant.</p>
            </section>}
          </div>
        </header>
        {demo&&<div role="status" className="flex flex-wrap items-center justify-between gap-2 border-b border-mm-border bg-mm-selected px-4 py-2 text-sm text-mm-primary sm:px-6"><div><strong>Demo Space</strong><span className="ml-2">Sample data only</span></div><Button variant="secondary" onClick={()=>navigateWorkspace(false)}>Exit demo</Button></div>}
        <main id="main-content" tabIndex={-1} className="@container mx-auto w-full max-w-[1680px] min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</main>
        <footer className="border-t border-solid border-mm-border px-4 py-3 text-sm text-mm-muted sm:px-6">
          <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center justify-between gap-x-6 gap-y-1">
            <p className="m-0">{BRAND_NAME} · {BRAND_TAGLINE}</p>
            <nav aria-label="Legal information" className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Link href="/privacy" aria-current={pathname==="/privacy"?"page":undefined} className={cx("mm-focus inline-flex min-h-11 items-center rounded-mm-control px-1 transition-colors hover:text-mm-primary hover:underline",pathname==="/privacy"&&"font-semibold text-mm-primary")}>Privacy Policy</Link>
              <Link href="/terms" aria-current={pathname==="/terms"?"page":undefined} className={cx("mm-focus inline-flex min-h-11 items-center rounded-mm-control px-1 transition-colors hover:text-mm-primary hover:underline",pathname==="/terms"&&"font-semibold text-mm-primary")}>Terms of Use</Link>
            </nav>
          </div>
        </footer>
      </div>
      {welcomeOpen&&<Welcome onClose={dismissWelcome}/>}
    </div>
  );
}
