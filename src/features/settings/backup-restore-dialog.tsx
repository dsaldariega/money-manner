"use client";
import { useRef,useState } from "react";
import { createCompleteWebCanonicalSnapshot } from "@/backup/contract/complete-adapters";
import { downloadJsonBackup,MAX_BACKUP_BYTES } from "@/backup/local/browser-restore";
import { validateCompleteCanonicalSnapshot,type CanonicalSnapshot } from "@/backup/contract/contract";
import { assertMatchingSafetyBackup } from "@/backup/local/safety-backup";
import type { CanonicalBackupPreview } from "@/backup/local/backup-preview";
import {DialogHeader,DialogBody,DialogFooter,dialogContentClass} from "@/components/ui/dialog-parts";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { CheckControl } from "@/components/ui/check-control";

const labels: Record<string, string> = {
  accounts: "Accounts", categories: "Categories", recurring_rules: "Recurring schedules",
  transactions: "Transactions", budgets: "Budgets", savings_goals: "Savings goals",
  goal_contributions: "Goal contributions", subscriptions: "Subscriptions",
  subscription_payments: "Subscription payments", loans: "Loans", loan_payments: "Loan payments",
  activity_logs: "Activity history", app_settings: "Portable settings",
};


export function BackupRestoreDialog({source,preview,busy,error,onCancel,onConfirm}:{
  source:string;preview:CanonicalBackupPreview;busy:boolean;error?:string;onCancel:()=>void;onConfirm:(verified?:CanonicalSnapshot)=>void;
}) {
  const [confirmed,setConfirmed]=useState(false);
  const [verified,setVerified]=useState<CanonicalSnapshot>();
  const [checking,setChecking]=useState(false),[safetyError,setSafetyError]=useState("");
  const input=useRef<HTMLInputElement>(null);
  async function downloadSafety(){setChecking(true);setSafetyError("");setVerified(undefined);setConfirmed(false);try{const snapshot=await createCompleteWebCanonicalSnapshot(crypto.randomUUID());downloadJsonBackup("moneymanner-safety-"+new Date().toISOString().replace(/[:.]/g,"-")+".json",snapshot);}catch(cause){setSafetyError(cause instanceof Error?cause.message:"Unable to export safety backup.");}finally{setChecking(false);}}
  async function verifySafety(file:File){setChecking(true);setSafetyError("");setVerified(undefined);setConfirmed(false);try{if(file.size>MAX_BACKUP_BYTES)throw new Error("Safety backup exceeds 50 MB.");const snapshot:unknown=JSON.parse(await file.text());validateCompleteCanonicalSnapshot(snapshot);assertMatchingSafetyBackup(await createCompleteWebCanonicalSnapshot(crypto.randomUUID()),snapshot);setVerified(snapshot);}catch(cause){setSafetyError(cause instanceof Error?cause.message:"Unable to verify the saved backup.");}finally{setChecking(false);}}
  return <Modal structured titleId="mm-backup-review-title" busy={busy||checking} onClose={onCancel}>
    <div className={dialogContentClass}><DialogHeader id="mm-backup-review-title" title="Review backup" description="Review the contents, protect existing records, then confirm replacement." onClose={onCancel} busy={busy||checking}/><DialogBody className="flex flex-col gap-4"><section className="flex flex-col gap-2 rounded-mm-control border border-mm-border p-3"><h3 className="m-0 text-sm font-semibold">1. Review backup contents</h3>
      <p className="m-0 break-all text-sm"><strong>Source:</strong> {source}</p>
      <p className="m-0 text-sm"><strong>Backup date:</strong> {new Date(preview.exportedAt).toLocaleString()}</p>
      <p className="m-0 text-sm"><strong>Total records:</strong> {preview.totalRecords.toLocaleString()}</p>
      {preview.collections.length?preview.collections.map(item=><div key={item.name} className="flex justify-between gap-3 text-sm"><span>{labels[item.name]??item.name}</span><strong>{item.count.toLocaleString()}</strong></div>):<div role="alert" className="rounded-mm-control bg-mm-danger-surface p-3 text-sm text-mm-danger-text">This is an empty backup.</div>}
      </section>{preview.warnings?.map(warning=><div key={warning} role="status" className="rounded-mm-control bg-mm-warning-surface p-3 text-sm leading-relaxed text-mm-warning-text">{warning}</div>)}
      <div role="alert" className="rounded-mm-control bg-mm-danger-surface p-3 text-sm leading-6 text-mm-danger-text">Restoring replaces the entire workspace. If this browser already has data, download a safety backup and select the saved file to verify it. Empty workspaces can restore without a safety copy.</div>
      <div className="flex flex-col gap-2 rounded-mm-control border border-mm-border p-3"><h3 className="m-0 text-sm font-semibold">2. Protect existing data</h3><p className="m-0 text-sm text-mm-muted">Download the current workspace, then select the saved file to verify it.</p><div className="flex flex-wrap gap-2"><Button variant="secondary" busy={checking} disabled={busy} onClick={()=>void downloadSafety()}>Download safety backup</Button><Button variant="secondary" disabled={busy||checking} onClick={()=>input.current?.click()}>Verify saved backup</Button><input ref={input} type="file" accept=".json,application/json" hidden onChange={event=>{const file=event.target.files?.[0];event.target.value="";if(file)void verifySafety(file);}}/></div>{verified&&<p role="status" className="text-sm text-mm-primary">Saved backup matches current data. It will be checked again before replacement.</p>}{safetyError&&<p role="alert" className="text-sm text-mm-danger-text">{safetyError}</p>}</div>
      {error&&<div role="alert" className="rounded-mm-control bg-mm-danger-surface p-3 text-sm text-mm-danger-text">{error}</div>}
      <h3 className="m-0 text-sm font-semibold">3. Confirm replacement</h3><CheckControl checked={confirmed} disabled={busy||checking} onChange={setConfirmed} label="I understand that restoring replaces my current workspace."/>
    </DialogBody><DialogFooter><Button variant="secondary" disabled={busy||checking} onClick={onCancel}>Cancel</Button><Button busy={busy} disabled={!confirmed||checking} onClick={()=>onConfirm(verified)}>Restore workspace</Button></DialogFooter></div>
  </Modal>;
}
