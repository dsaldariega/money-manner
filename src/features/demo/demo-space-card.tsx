"use client";
import {useEffect,useState} from "react";
import {useDemoMode} from "@/hooks/use-demo-mode";
import {FlaskConical,ArrowRight,RefreshCw} from "lucide-react";
import {Card} from "@/components/ui/card";
import {Button} from "@/components/ui/button";
import {Select} from "@/components/ui/select";
import {ConfirmDialog} from "@/components/ui/confirm-dialog";
import {navigateWorkspace} from "@/lib/workspace-mode";
import {DEMO_SIZE_OPTIONS,isDemoSize,type DemoSize} from "@/lib/demo-size";
export function DemoSpaceCard(){
 const demo=useDemoMode(),[busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false),[error,setError]=useState("");
 const [size,setSize]=useState<DemoSize>(750),[info,setInfo]=useState<{transactions:number;size:unknown}|null>(null),[checking,setChecking]=useState(true);
 useEffect(()=>{let active=true;void import("@/database/demo-data").then(m=>m.getDemoInfo()).then(result=>{if(active){setInfo(result);if(isDemoSize(result?.size))setSize(result.size);}}).catch(cause=>{if(active)setError(cause instanceof Error?cause.message:"Unable to check Demo Space.");}).finally(()=>{if(active)setChecking(false);});return()=>{active=false;};},[]);
 async function generate(reset=false){
  if(busy)return;setBusy(true);setError("");
  try{const {generateDemoData}=await import("@/database/demo-data");await generateDemoData(reset,new Date(),size);navigateWorkspace(true);}
  catch(cause){setError(cause instanceof Error?cause.message:"Unable to open Demo Space.");setBusy(false);}
 }
 function exit(){try{navigateWorkspace(false);}catch(cause){setError(cause instanceof Error?cause.message:"Unable to return to personal finances.");}}
 return <Card className="flex flex-col gap-4"><div className="flex items-start gap-3"><div className="grid size-11 shrink-0 place-items-center rounded-mm-control bg-mm-selected text-mm-primary"><FlaskConical className="size-5"/></div><div className="min-w-0"><h2 className="m-0 text-lg font-semibold">Demo Space</h2><p className="mt-1 mb-0 text-sm leading-6 text-mm-muted">{demo?"You are exploring fictional financial records. Changes here do not affect your personal finances.":"Explore MoneyManner with realistic sample finances without changing your personal records."}</p></div></div>
 <div className="grid min-w-0 items-start gap-4 border-t border-mm-border pt-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
  <div className="flex min-w-0 flex-col gap-2">
   <h3 className="m-0 text-sm font-semibold">Current demo workspace</h3>
   {checking?<p role="status" className="m-0 text-sm text-mm-muted">Checking sample data…</p>:info?<div><p className="mm-financial-figure m-0 text-mm-figure font-semibold text-mm-primary">{info.transactions.toLocaleString()}</p><p className="mt-1 mb-0 text-sm font-medium">Demo ledger entries</p><p className="mt-1 mb-0 text-xs text-mm-muted">{isDemoSize(info.size)?info.size.toLocaleString()+"-entry seed":"Existing demo"} · Stored separately on this device</p></div>:<p className="m-0 text-sm text-mm-muted">{error?"Unable to check sample data.":"No sample data generated yet."}</p>}
   <p className="m-0 text-sm leading-relaxed text-mm-muted">Includes up to 12 months of sample transactions, accounts, budgets, savings goals, loans, subscriptions, recurring schedules and activity history. Demo records are stored separately on this device.</p>
  </div>
  <div className="flex min-w-0 flex-col gap-2 border-t border-mm-border pt-4 @3xl:border-t-0 @3xl:border-l @3xl:pl-4 @3xl:pt-0">
   <Select label={info?"Size for next reset":"Sample dataset size"} value={String(size)} disabled={busy||checking} onValueChange={value=>{const next=Number(value);if(isDemoSize(next))setSize(next);}}>{DEMO_SIZE_OPTIONS.map(option=><option key={option.value} value={String(option.value)}>{option.label} · {option.value.toLocaleString()} ledger entries</option>)}</Select>
   <p className="m-0 text-xs leading-5 text-mm-muted">{DEMO_SIZE_OPTIONS.find(option=>option.value===size)?.detail}. The 10,000-entry dataset is intended for stress testing and may take longer to generate.</p>
  </div>
 </div>
 {error&&!confirm&&<p role="alert" className="m-0 text-sm text-mm-danger-text">{error}</p>}
 <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-mm-border pt-3">
  <p className="m-0 min-w-0 flex-[1_1_16rem] text-xs leading-5 text-mm-muted">{!demo&&info?"Opening your existing demo preserves your previous changes. Changing its size requires an explicit reset.":demo?"Resetting replaces only the demo workspace, not your personal records.":"Generate fictional records to explore the application."}</p>
  <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 @3xl:ml-auto @3xl:justify-end">{(demo||info)&&<Button variant="secondary" disabled={busy||checking} onClick={()=>{setError("");setConfirm(true);}}><RefreshCw className="size-4"/>Reset sample data</Button>}{demo?<Button onClick={exit} disabled={busy}>Return to personal finances<ArrowRight className="size-4"/></Button>:<Button busy={busy} disabled={demo===null||checking} onClick={()=>void generate()}><FlaskConical className="size-4"/>{info?"Open Demo Space":"Generate sample data"}</Button>}</div>
 </div>
 {confirm&&<ConfirmDialog title="Reset Demo Space?" description={"This replaces only the sample records and any changes you made in Demo Space with "+size.toLocaleString()+" ledger entries. Your personal financial records will not be touched."} confirmLabel="Reset sample data" busy={busy} error={error} onCancel={()=>setConfirm(false)} onConfirm={()=>void generate(true)}/>}</Card>;
}
