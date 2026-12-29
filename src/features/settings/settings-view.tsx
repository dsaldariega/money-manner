"use client";
import {SectionHeader} from "@/components/patterns/section-header";
import Link from "next/link";
import {DemoSpaceCard} from "@/features/demo/demo-space-card";
import {useDemoMode} from "@/hooks/use-demo-mode";
import {recordGettingStartedBackupRequest} from "@/features/onboarding/getting-started";
import type { CanonicalSnapshot } from "@/backup/contract/contract";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { Download, Upload, FolderOpen, Monitor, Sun, Moon, Settings, Palette } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/page-header";
import { AnalyticsPreference } from "@/features/settings/analytics-preference";

import { getLocalDatabase } from "@/database";
import { useThemeMode } from "@/components/providers/theme-provider";
import { GoogleDriveSyncManager } from "@/features/settings/google-drive-sync-manager";
import { createCompleteWebCanonicalSnapshot } from "@/backup/contract/complete-adapters";
import { downloadJsonBackup as downloadBackup, MAX_BACKUP_BYTES, prepareBrowserRestore, restoreBrowserBackup } from "@/backup/local/browser-restore";
import { BackupRestoreDialog } from "@/features/settings/backup-restore-dialog";
import { SuccessToast } from "@/components/feedback/success-toast";

const currencies = [
  { code: "PHP", name: "Philippine Peso" }, { code: "USD", name: "US Dollar" },
  { code: "EUR", name: "Euro" }, { code: "GBP", name: "British Pound" },
  { code: "JPY", name: "Japanese Yen" }, { code: "SGD", name: "Singapore Dollar" },
  { code: "AUD", name: "Australian Dollar" }, { code: "CAD", name: "Canadian Dollar" },
  { code: "NZD", name: "New Zealand Dollar" }, { code: "AED", name: "UAE Dirham" },
  { code: "INR", name: "Indian Rupee" },
];

export function SettingsView() {
  const demo=useDemoMode();
  const fileInput = useRef<HTMLInputElement>(null);
  const { preference, setPreference } = useThemeMode();
  const [currency, setCurrency] = useState("PHP");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ severity: "success" | "error"; message: string } | null>(null);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [importingBackup, setImportingBackup] = useState(false);
  const [recordCounts, setRecordCounts] = useState<Record<string, number>>({});
  const [pendingBackup, setPendingBackup] = useState<(ReturnType<typeof prepareBrowserRestore> & { name: string }) | null>(null);

  useEffect(() => {
    let active = true;
    const db = getLocalDatabase();
    const refresh = () => { void Promise.all([
      db.settings.get("defaultCurrency"),
      Promise.all(db.tables.filter(table => !["syncChanges", "syncConflicts", "guestState"].includes(table.name))
        .map(async table => [table.name, await table.count()] as const)),
    ]).then(([setting, counts]) => {
      if (!active) return;
      setCurrency(typeof setting?.value === "string" ? setting.value : "PHP");
      setRecordCounts(Object.fromEntries(counts));
    }).catch(cause => {
      if (active) setToast({ severity: "error", message: cause instanceof Error ? cause.message : "Unable to load settings." });
    }).finally(() => { if (active) setLoading(false); }); };
    refresh();
    window.addEventListener("budgetnest:data-changed", refresh);
    return () => { active = false; window.removeEventListener("budgetnest:data-changed", refresh); };
  }, []);

  async function saveCurrency(value: string) {
    setCurrency(value);
    setSaving(true);
    try {
      const now = new Date().toISOString();
      await getLocalDatabase().settings.put({
        id: "defaultCurrency", key: "defaultCurrency", value, createdAt: now, updatedAt: now,
      });
      window.dispatchEvent(new Event("budgetnest:data-changed"));
      setToast({ severity: "success", message: "Default currency saved on this device." });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to save currency.";
      setToast({ severity: "error", message });
    } finally {
      setSaving(false);
    }
  }

  async function exportFullBackup() {
    setExportingBackup(true);
    try {
      const db = getLocalDatabase();
      const deviceSetting = await db.settings.get("syncDeviceId");
      const deviceId = typeof deviceSetting?.value === "string" && deviceSetting.value
        ? deviceSetting.value : crypto.randomUUID();
      const snapshot = await createCompleteWebCanonicalSnapshot(deviceId);
      const filename = "moneymanner-backup-" + new Date().toISOString().slice(0, 10) + ".json";
      downloadBackup(filename, snapshot);
      recordGettingStartedBackupRequest();
      setToast({ severity: "success", message: "Backup download requested. Verify the file in your Downloads." });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to create a complete backup. Check your local data for unresolved references.";
      setToast({ severity: "error", message });
    } finally {
      setExportingBackup(false);
    }
  }

  async function chooseFullBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || importingBackup) return;
    setImportingBackup(true);
    setPendingBackup(null);
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error("Choose a MoneyManner or legacy BudgetNest JSON backup no larger than 50 MB.");
      const prepared = prepareBrowserRestore(JSON.parse(await file.text()) as unknown);
      setPendingBackup({ ...prepared, name: file.name });
    } catch (cause) {
      setToast({ severity: "error", message: cause instanceof Error ? cause.message : "Unable to read backup." });
    } finally { setImportingBackup(false); }
  }

  async function importFullBackup(verified?:CanonicalSnapshot) {
    if (!pendingBackup || importingBackup) return;
    setImportingBackup(true);
    try {
      const safety = await restoreBrowserBackup(pendingBackup.snapshot,verified);
      setPendingBackup(null);
      setToast({ severity: "success", message: safety ? "Backup restored. Your saved safety backup was verified." : "Backup restored successfully." });
    } catch (cause) {
      setToast({ severity: "error", message: cause instanceof Error ? cause.message : "Unable to restore backup." });
    } finally { setImportingBackup(false); }
  }

  const totalRecords = Object.values(recordCounts).reduce((sum, count) => sum + count, 0);


  return <div className="flex w-full min-w-0 max-w-full flex-col gap-mm-section @3xl:gap-mm-section-wide">
    <PageHeader title="Settings" description="Manage your preferences and keep your MoneyManner data portable."/>
    {toast&&<SuccessToast message={toast.message} type={toast.severity} onClose={()=>setToast(null)}/>}
    <section aria-label="Preferences" className="flex min-w-0 flex-col gap-3"><SectionHeader title="Preferences" description="Personalize this browser and new accounts."/><div className="grid w-full min-w-0 max-w-full gap-mm-grid @3xl:grid-cols-2">
      <Card className="flex min-w-0 flex-col gap-3"><SectionHeader title={<span className="flex items-center gap-2"><Settings aria-hidden="true" className="size-5 text-mm-primary"/>General preferences</span>}/><Select label="Default currency" value={currency} disabled={loading||saving} onValueChange={selectedValue=>void saveCurrency(selectedValue)}>{currencies.map(item=><option key={item.code} value={item.code}>{item.code} — {item.name}</option>)}</Select><p className="m-0 text-xs leading-5 text-mm-muted">Used as the default currency when creating new accounts. Existing account currencies are not changed.</p></Card>
      <Card className="flex min-w-0 flex-col gap-3"><SectionHeader title={<span className="flex items-center gap-2"><Palette aria-hidden="true" className="size-5 text-mm-primary"/>Appearance</span>}/><p className="m-0 text-sm text-mm-muted">Choose how MoneyManner looks on this device.</p><div className="flex flex-wrap gap-2" aria-label="Appearance preference">{([{value:"system",label:"System",icon:Monitor},{value:"light",label:"Light",icon:Sun},{value:"dark",label:"Dark",icon:Moon}] as const).map(item=><Button key={item.value} variant={preference===item.value?"primary":"secondary"} aria-pressed={preference===item.value} onClick={()=>setPreference(item.value)}><item.icon className="size-4"/>{item.label}</Button>)}</div></Card>
    </div></section>
    <section aria-label="Data and backups" className="flex min-w-0 flex-col gap-3"><SectionHeader title="Data & backups" description="Keep a portable copy of your financial workspace."/>
    {demo===null?null:demo?<Card><h2 className="m-0 text-lg font-semibold">Backup &amp; Restore</h2><p className="mt-2 mb-0 text-sm text-mm-muted">Personal backups and Google Drive are unavailable in Demo Space. Return to your personal finances to manage backups.</p></Card>:<Card id="backup-restore" className="flex min-w-0 scroll-mt-24 flex-col gap-3"><div><SectionHeader title={<span className="flex items-center gap-2"><Download aria-hidden="true" className="size-5 text-mm-primary"/>Backup &amp; Restore</span>}/><p className="mt-2 mb-0 text-sm leading-6 text-mm-muted">Save a complete copy of your MoneyManner data or restore it on another device. Choose your device or Google Drive as the backup location.</p></div>
      <div className="grid w-full min-w-0 items-stretch gap-mm-grid @4xl:grid-cols-2">
        <Card padding="compact" className="flex min-w-0 flex-col gap-3 shadow-none"><SectionHeader as="h3" title={<span className="flex items-center gap-2"><FolderOpen aria-hidden="true" className="size-5 text-mm-primary"/>On this device</span>}/><p className="m-0 text-sm leading-6 text-mm-muted">Export or restore a complete JSON backup. Restoring replaces the current workspace; transaction CSV imports remain additive from the Transactions page.</p>
          <div className="grid gap-2 @lg:grid-cols-2"><Button className="w-full" busy={exportingBackup} disabled={importingBackup} onClick={()=>void exportFullBackup()}><Download className="size-4"/>Export JSON backup</Button><Button className="w-full" variant="secondary" busy={importingBackup} disabled={exportingBackup} onClick={()=>fileInput.current?.click()}><Upload className="size-4"/>Restore JSON backup</Button><input ref={fileInput} type="file" hidden accept=".json,application/json" onChange={event=>void chooseFullBackup(event)}/></div>
          <div className="mt-auto flex flex-wrap gap-2 border-t border-mm-border pt-2"><Button variant="ghost" onClick={()=>downloadBackup("moneymanner-import-template.json",{format:"budgetnest.sync-snapshot",protocolVersion:1,schemaVersion:1,exportedAt:new Date().toISOString(),deviceId:"replace-with-a-unique-device-id",collections:{accounts:[],categories:[],recurring_rules:[],transactions:[],budgets:[],savings_goals:[],goal_contributions:[],subscriptions:[],subscription_payments:[],loans:[],loan_payments:[],activity_logs:[],app_settings:[]}})}>Download JSON template</Button><a href="/templates/budgetnest-sample-data.json" download className="mm-focus inline-flex min-h-[44px] items-center rounded-mm-control px-3 text-sm font-semibold text-mm-primary hover:bg-mm-hover">Download sample JSON</a></div>
        </Card>
        <GoogleDriveSyncManager/>
      </div>
      <div role="note" className="rounded-mm-control bg-mm-danger-surface p-3 text-sm leading-6 text-mm-danger-text">JSON backups replace the complete workspace when restored. Before replacing existing data, MoneyManner requires a verified saved safety backup of the current workspace before replacement. Portable JSON backups are not encrypted, so store them securely.</div>
      <p className="m-0 text-xs leading-5 text-mm-muted">{totalRecords.toLocaleString()} records currently stored on this device across {Object.keys(recordCounts).length} collections. Backups include supported accounts, transactions, budgets, goals, recurring schedules, subscriptions, loans, payments, activity history, and portable preferences.</p>
    </Card>}</section>
    <section aria-label="Demo Space" className="flex min-w-0 flex-col gap-3"><SectionHeader title="Demo Space" description="Explore with fictional records, separate from your personal finances."/><DemoSpaceCard/></section>
    <Card className="flex flex-col gap-3"><SectionHeader title="Help & information"/><div className="grid gap-3 @lg:grid-cols-2">{[{href:"/activity",label:"Activity Log",detail:"Review past changes"},{href:"/about",label:"About & Help",detail:"Learn how MoneyManner works"}].map(item=><Link key={item.href} href={item.href} className="mm-focus rounded-mm-control border border-mm-border p-3 no-underline transition-colors hover:bg-mm-hover"><p className="m-0 font-semibold text-mm-primary">{item.label}</p><p className="mt-1 mb-0 text-sm text-mm-muted">{item.detail}</p></Link>)}</div></Card>
    <Card className="flex flex-col gap-3"><SectionHeader title="Privacy & analytics"/><AnalyticsPreference/><Link href="/privacy" className="mm-focus self-start text-sm font-semibold text-mm-primary">Read the privacy policy</Link><Link href="/terms" className="mm-focus self-start text-sm font-semibold text-mm-primary">Read the terms of use</Link></Card>
    {demo===false&&pendingBackup&&<BackupRestoreDialog source={pendingBackup.name} preview={pendingBackup.preview} busy={importingBackup} error={toast?.severity==="error"?toast.message:undefined} onCancel={()=>setPendingBackup(null)} onConfirm={verified=>void importFullBackup(verified)}/>}
  </div>;
}
