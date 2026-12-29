"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {CheckCircle2, Circle, ShieldCheck, X} from "lucide-react";
import {Card} from "@/components/ui/card";
import {Button} from "@/components/ui/button";
import {useDemoMode} from "@/hooks/use-demo-mode";
import {isDemoMode} from "@/lib/workspace-mode";

const prefix="moneymanner:getting-started:";
const backupEvent=prefix+"backup-requested";
function read(key:string){
 for(const storage of ["localStorage","sessionStorage"] as const){
  try{const value=window[storage].getItem(prefix+key);if(value)return value;}catch{/* Optional browser UI preference. */}
 }
 return null;
}
function write(key:string,value:string){
 for(const storage of ["localStorage","sessionStorage"] as const){
  try{window[storage].setItem(prefix+key,value);}catch{/* Optional browser UI preference. */}
 }
}

/** This records a download request, not verification that a file was saved. */
export function recordGettingStartedBackupRequest(){
 if(isDemoMode())return;
 write("backup-requested","1");
 window.dispatchEvent(new Event(backupEvent));
}

export function GettingStarted({hasAccounts,hasTransactions,initiallyEmpty}:{hasAccounts:boolean;hasTransactions:boolean;initiallyEmpty:boolean}){
 const demo=useDemoMode();
 const [visible,setVisible]=useState(false);
 const [backupRequested,setBackupRequested]=useState(false);
 useEffect(()=>{
  if(demo!==false)return;
  let active=true;
  const refresh=()=>{
   if(!active)return;
   const state=read("status");
   if(state!=="dismissed"&&(state==="started"||initiallyEmpty)){
    if(state!=="started")write("status","started");
    setVisible(true);
   }else setVisible(false);
   setBackupRequested(read("backup-requested")==="1");
  };
  queueMicrotask(refresh);
  window.addEventListener(backupEvent,refresh);
  window.addEventListener("storage",refresh);
  return()=>{active=false;window.removeEventListener(backupEvent,refresh);window.removeEventListener("storage",refresh);};
 },[demo,initiallyEmpty]);
 const dismiss=()=>{write("status","dismissed");setVisible(false);};
 if(demo!==false||!visible)return null;
 const steps=[
  {title:"Add an account",description:"Choose where you keep your money.",done:hasAccounts,href:"/accounts"},
  {title:"Record a transaction",description:"Add your first income, expense or transfer.",done:hasTransactions,href:hasAccounts?"/transactions?action=add":"/accounts"},
  {title:"Export a backup",description:backupRequested?"Export requested. Check that the JSON file is saved in Downloads.":"Request a JSON backup and keep the file somewhere safe.",done:backupRequested,href:"/settings#backup-restore"},
 ];
 const count=steps.filter(step=>step.done).length;
 return <Card className="flex flex-col gap-3">
  <div className="flex items-start justify-between gap-2">
   <div className="min-w-0"><h2 className="m-0 text-lg font-semibold">Getting started</h2><p className="mt-1 mb-0 text-sm text-mm-muted">{count===3?"Your initial setup steps are complete. Verify your backup file before dismissing this guide.":"Three simple steps to start managing your money."}</p></div>
   <Button iconOnly variant="ghost" aria-label="Dismiss getting started guide" onClick={dismiss}><X className="size-5"/></Button>
  </div>
  <div className="flex items-center gap-3"><div role="progressbar" aria-label="Getting started steps" aria-valuemin={0} aria-valuemax={3} aria-valuenow={count} className="h-2 flex-1 overflow-hidden rounded-full bg-mm-progress-track"><div className="h-full rounded-full bg-mm-primary motion-safe:transition-[width] motion-safe:duration-300" style={{width:count/3*100+"%"}}/></div><span className="shrink-0 text-xs font-medium text-mm-muted">{count} of 3</span></div>
  <div className="grid min-w-0 gap-2 @3xl:grid-cols-3">{steps.map(step=><Link key={step.title} href={step.href} className="mm-focus flex min-w-0 items-start gap-2 rounded-mm-control border border-mm-border p-3 no-underline hover:bg-mm-hover">
   {step.done?<CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-mm-income-text"/>:<Circle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-mm-muted"/>}
   <span className="min-w-0"><strong className="block text-sm text-mm-text">{step.title}<span className="sr-only">{step.done?", step completed":", step pending"}</span></strong><span className="mt-1 block text-xs leading-5 text-mm-muted">{step.description}</span></span>
  </Link>)}</div>
  <p className="m-0 flex items-center gap-2 text-xs text-mm-muted"><ShieldCheck aria-hidden="true" className="size-4 shrink-0"/>This guide is optional. Your financial data stays in your browser.</p>
 </Card>;
}
