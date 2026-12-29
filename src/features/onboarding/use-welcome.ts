"use client";
import {useEffect,useState} from "react";
import {getLocalDatabase} from "@/database";
import {PERSONAL_DATABASE_NAME} from "@/lib/workspace-mode";
const WELCOME_DISMISSED_EVENT = "budgetnest:welcome-dismissed";
const welcomeKey="budgetnest-welcome-dismissed";
function welcomeWasDismissed() {
  try { return window.localStorage.getItem(welcomeKey)==="1"||window.sessionStorage.getItem(welcomeKey)==="1"; } catch { return false; }
}
function persistWelcomeDismissal() {
  try { window.localStorage.setItem(welcomeKey,"1"); } catch { /* optional browser preference */ }
  try { window.sessionStorage.setItem(welcomeKey,"1"); } catch { /* optional browser preference */ }
}


export function useWelcome(){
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
  return {welcomeOpen,dismissWelcome};
}
