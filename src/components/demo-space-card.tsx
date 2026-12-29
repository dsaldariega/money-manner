"use client";
import {useState,useSyncExternalStore} from "react";
import {FlaskConical,ArrowRight,RefreshCw} from "lucide-react";
import {Card} from "@/components/ui/card";
import {Button} from "@/components/ui/button";
import {ConfirmDialog} from "@/components/ui/confirm-dialog";
import {isDemoMode,navigateWorkspace} from "@/lib/workspace-mode";
import {generateDemoData} from "@/database/demo-data";
const subscribe=()=>()=>{};
export function useDemoMode(){return useSyncExternalStore(subscribe,isDemoMode,()=>false);}
export function DemoSpaceCard(){
 const demo=useDemoMode(),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[error,setError]=useState("");
 async function generate(reset=false){
  if(busy)return;setBusy(true);setError("");
  try{await generateDemoData(reset);navigateWorkspace(true);}
  catch(cause){setError(cause instanceof Error?cause.message:"Unable to open Demo Space.");setBusy(false);}
 }
 function exit(){try{navigateWorkspace(false);}catch(cause){setError(cause instanceof Error?cause.message:"Unable to return to personal finances.");}}
 return <Card className="flex flex-col gap-4"><div className="flex items-start gap-3"><div className="grid size-11 shrink-0 place-items-center rounded-mm-control bg-mm-selected text-mm-primary"><FlaskConical className="size-5"/></div><div className="min-w-0"><h2 className="m-0 text-lg font-semibold">Demo Space</h2><p className="mt-1 mb-0 text-sm leading-6 text-mm-muted">{demo?"You are exploring fictional financial records. Changes here do not affect your personal finances.":"Explore MoneyManner with realistic sample finances without changing your personal records."}</p></div></div><p className="m-0 text-sm text-mm-muted">Includes up to 12 months of transactions, accounts, budgets, savings goals, loans, subscriptions, recurring schedules and activity history. Demo records are stored separately on this device.</p>{error&&!confirm&&<p role="alert" className="m-0 text-sm text-mm-danger-text">{error}</p>}<div className="flex flex-wrap gap-2">{demo?<><Button onClick={exit} disabled={busy}>Return to personal finances<ArrowRight className="size-4"/></Button><Button variant="secondary" disabled={busy} onClick={()=>{setError("");setConfirm(true);}}><RefreshCw className="size-4"/>Reset sample data</Button></>:<Button busy={busy} onClick={()=>void generate()}><FlaskConical className="size-4"/>Generate sample data</Button>}</div>{!demo&&<p className="m-0 text-xs text-mm-muted">If a demo already exists, this opens it with your previous demo changes.</p>}{confirm&&<ConfirmDialog title="Reset Demo Space?" description="This replaces only the sample records and any changes you made in Demo Space. Your personal financial records will not be touched." confirmLabel="Reset sample data" busy={busy} error={error} onCancel={()=>setConfirm(false)} onConfirm={()=>void generate(true)}/>}</Card>;
}
