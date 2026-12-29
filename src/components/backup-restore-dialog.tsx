"use client";
import { useState } from "react";
import type { CanonicalBackupPreview } from "@/sync/backup-preview";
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
  source:string;preview:CanonicalBackupPreview;busy:boolean;error?:string;onCancel:()=>void;onConfirm:()=>void;
}) {
  const [confirmed,setConfirmed]=useState(false);
  return <Modal titleId="mm-backup-review-title" busy={busy} onClose={onCancel}>
    <div className="flex flex-col gap-4 p-5 sm:p-6"><h2 id="mm-backup-review-title" className="m-0 text-xl font-semibold tracking-tight">Review backup</h2>
      <p className="m-0 break-all text-sm"><strong>Source:</strong> {source}</p>
      <p className="m-0 text-sm"><strong>Backup date:</strong> {new Date(preview.exportedAt).toLocaleString()}</p>
      <p className="m-0 text-sm"><strong>Total records:</strong> {preview.totalRecords.toLocaleString()}</p>
      {preview.collections.length?preview.collections.map(item=><div key={item.name} className="flex justify-between gap-3 text-sm"><span>{labels[item.name]??item.name}</span><strong>{item.count.toLocaleString()}</strong></div>):<div role="alert" className="rounded-mm-control bg-mm-danger-surface p-3 text-sm text-mm-danger-text">This is an empty backup.</div>}
      <div role="alert" className="rounded-mm-control bg-mm-danger-surface p-3 text-sm leading-6 text-mm-danger-text">Restoring replaces the entire local workspace. Keep a separate verified JSON backup of any existing data before continuing. MoneyManner also requests a safety download before replacement; browsers may block it.</div>
      {error&&<div role="alert" className="rounded-mm-control bg-mm-danger-surface p-3 text-sm text-mm-danger-text">{error}</div>}
      <CheckControl checked={confirmed} disabled={busy} onChange={setConfirmed} label="I understand that restoring replaces my current workspace, and have backed up any existing data."/>
    </div>
    <div className="flex justify-end gap-2 border-t border-solid border-mm-border p-4"><Button variant="secondary" disabled={busy} onClick={onCancel}>Cancel</Button><Button busy={busy} disabled={!confirmed} onClick={onConfirm}>Restore workspace</Button></div>
  </Modal>;
}
