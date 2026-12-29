"use client";
import {useEffect,useState,type ReactNode} from "react";
import {useDemoMode} from "@/hooks/use-demo-mode";
import {navigateWorkspace,workspaceDatabaseName} from "@/lib/workspace-mode";
import {connectWorkspaceRefresh} from "@/lib/workspace-refresh";
import {getLocalDatabase} from "@/database";
import {Button} from "@/components/ui/button";
import {useNavigation} from "@/hooks/use-navigation";
import {useWelcome} from "@/features/onboarding/use-welcome";
import {WelcomeDialog} from "@/features/onboarding/welcome-dialog";
import {Sidebar} from "./sidebar";
import {Header} from "./header";
import {MobileNavigation} from "./mobile-navigation";
import {Footer} from "./footer";
import {PageContent} from "./page-content";

export function AppShell({children}:{children:ReactNode}){
 const demo=useDemoMode(),navigation=useNavigation();
 const {welcomeOpen,dismissWelcome}=useWelcome();
 const [mobileOpen,setMobileOpen]=useState(false);
  useEffect(()=>{const restore=(event:PageTransitionEvent)=>{if(event.persisted&&getLocalDatabase().name!==workspaceDatabaseName())window.location.reload();};window.addEventListener("pageshow",restore);return()=>window.removeEventListener("pageshow",restore);},[]);
  useEffect(()=>connectWorkspaceRefresh(),[]);

 return <div className="min-h-dvh bg-mm-background font-sans text-mm-text">
  <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[1700] focus:rounded-mm-control focus:bg-mm-surface focus:p-3 focus:text-mm-text">Skip to content</a>
  <Sidebar navigation={navigation}/>
  {mobileOpen&&<MobileNavigation navigation={navigation} onClose={()=>setMobileOpen(false)}/>}
  <div className="flex min-h-dvh min-w-0 flex-col min-[1200px]:ml-[264px]">
   <Header navigation={navigation} mobileOpen={mobileOpen} onOpenNavigation={()=>setMobileOpen(true)}/>
   {demo&&<div role="status" className="flex flex-wrap items-center justify-between gap-2 border-b border-mm-border bg-mm-selected px-4 py-2 text-sm text-mm-primary sm:px-6"><div><strong>Demo Space</strong><span className="ml-2">Sample data only</span></div><Button variant="secondary" onClick={()=>navigateWorkspace(false)}>Exit demo</Button></div>}
   <PageContent pendingHref={navigation.pendingHref}>{children}</PageContent>
   <Footer navigation={navigation}/>
  </div>
  {welcomeOpen&&<WelcomeDialog onClose={dismissWelcome}/>}
 </div>;
}
