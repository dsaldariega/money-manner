"use client";
import {SectionHeader} from "@/components/patterns/section-header";
import {BackupSettingRow} from "@/features/settings/backup-setting-row";
import Link from "next/link";
import {DemoSpaceCard} from "@/features/demo/demo-space-card";
import {useDemoMode} from "@/hooks/use-demo-mode";
import {recordGettingStartedBackupRequest} from "@/features/onboarding/getting-started";
import type { CanonicalSnapshot } from "@/backup/contract/contract";
import { type ChangeEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Download, Upload, FolderOpen, Monitor, Sun, Moon, Settings, Palette, History, BookOpen, ChevronRight, ShieldCheck, CircleHelp, ShieldAlert, FileJson } from "lucide-react";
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

function PreferenceRow({icon,title,description,children}:{icon:ReactNode;title:string;description:string;children:ReactNode}){
 return <div className="grid min-w-0 items-center gap-3 py-3 first:pt-0 last:pb-0 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
  <div className="flex min-w-0 items-start gap-3"><div aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-mm-control bg-mm-selected text-mm-primary">{icon}</div><div className="min-w-0"><h3 className="m-0 text-base font-semibold">{title}</h3><p className="mt-1 mb-0 text-sm leading-relaxed text-mm-muted">{description}</p></div></div>
  <div className="min-w-0 @2xl:justify-self-stretch">{children}</div>
 </div>;
}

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
    <Card className="flex min-w-0 flex-col gap-4"><SectionHeader title="Preferences" description="Personalize this browser and new accounts."/>
      <div className="divide-y divide-solid divide-mm-border">
        <PreferenceRow icon={<Settings className="size-5"/>} title="Default currency" description="Used for newly created accounts. Existing account currencies are not changed."><Select label="Default currency" hideLabel value={currency} disabled={loading||saving} onValueChange={selectedValue=>void saveCurrency(selectedValue)}>{currencies.map(item=><option key={item.code} value={item.code}>{item.code} — {item.name}</option>)}</Select></PreferenceRow>
        <PreferenceRow icon={<Palette className="size-5"/>} title="Appearance" description="Choose how MoneyManner looks on this device."><div role="group" aria-label="Appearance preference" className="flex w-fit max-w-full flex-wrap gap-1 rounded-mm-control border border-mm-border bg-mm-hover p-1 @2xl:ml-auto">{([{value:"system",label:"System",icon:Monitor},{value:"light",label:"Light",icon:Sun},{value:"dark",label:"Dark",icon:Moon}] as const).map(item=><Button key={item.value} className="px-3" variant={preference===item.value?"primary":"ghost"} aria-pressed={preference===item.value} onClick={()=>setPreference(item.value)}><item.icon aria-hidden="true" className="size-4"/>{item.label}</Button>)}</div></PreferenceRow>
      </div>
    </Card>
    <section aria-label="Data and backups" className="min-w-0">
    {demo===null?null:demo?<Card id="backup-restore" className="scroll-mt-24"><h2 className="m-0 text-lg font-semibold">Backup &amp; Restore</h2><p className="mt-2 mb-0 text-sm text-mm-muted">Personal backups and Google Drive are unavailable in Demo Space. Return to your personal finances to manage backups.</p></Card>:<Card id="backup-restore" className="flex min-w-0 scroll-mt-24 flex-col gap-4">
      <SectionHeader title="Backup &amp; Restore" description="Save a complete copy of your financial workspace." actions={<span className="rounded-mm-control bg-mm-hover px-3 py-2 text-xs font-medium text-mm-muted">{loading?"Checking records…":totalRecords.toLocaleString()+" records · "+Object.keys(recordCounts).length+" collections"}</span>}/>
      <div className="flex min-w-0 flex-col divide-y divide-solid divide-mm-border">
        <section aria-label="On this device" className="pb-4">
          <BackupSettingRow title="On this device" description="Save or restore a JSON backup from your device." icon={<FolderOpen className="size-5"/>} actions={<><Button busy={exportingBackup} disabled={importingBackup} onClick={()=>void exportFullBackup()}><Download className="size-4"/>Export JSON backup</Button><Button variant="secondary" busy={importingBackup} disabled={exportingBackup} onClick={()=>fileInput.current?.click()}><Upload className="size-4"/>Restore JSON backup</Button><input ref={fileInput} type="file" hidden accept=".json,application/json" onChange={event=>void chooseFullBackup(event)}/></>}/>
        </section>
        <GoogleDriveSyncManager embedded/>
        <section aria-label="Backup resources" className="pt-4">
          <BackupSettingRow title="Backup resources" description="Download a template or example of the backup format." icon={<FileJson className="size-5"/>} actions={<><Button variant="ghost" onClick={()=>downloadBackup("moneymanner-import-template.json",{format:"budgetnest.sync-snapshot",protocolVersion:1,schemaVersion:1,exportedAt:new Date().toISOString(),deviceId:"replace-with-a-unique-device-id",collections:{accounts:[],categories:[],recurring_rules:[],transactions:[],budgets:[],savings_goals:[],goal_contributions:[],subscriptions:[],subscription_payments:[],loans:[],loan_payments:[],activity_logs:[],app_settings:[]}})}><Download aria-hidden="true" className="size-4"/>JSON template</Button><a href="/templates/budgetnest-sample-data.json" download className="mm-focus inline-flex min-h-[44px] items-center rounded-mm-control px-3 text-sm font-semibold text-mm-text hover:bg-mm-hover"><Download aria-hidden="true" className="mr-2 size-4 shrink-0"/>Sample JSON</a></>}/>
        </section>
      </div>
      <div role="note" className="flex min-w-0 items-start gap-2.5 rounded-mm-control border-l-2 border-mm-warning bg-mm-hover px-3 py-3"><ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-mm-warning-text"/><div className="min-w-0 text-xs leading-relaxed text-mm-muted"><p className="m-0"><strong className="font-semibold text-mm-warning-text">Before restoring: </strong>Restoring replaces the entire workspace. A verified safety backup is required if existing data is present. JSON backups are not encrypted; store them securely.</p><p className="mt-1 mb-0">CSV imports from Transactions add records without replacing the workspace.</p></div></div>
      <p className="m-0 text-xs leading-5 text-mm-muted">Backups include supported accounts, transactions, budgets, goals, recurring schedules, subscriptions, loans, payments, activity history, and portable preferences.</p>
    </Card>}</section>
    <DemoSpaceCard/>
    <div className="grid min-w-0 items-stretch gap-mm-grid @3xl:grid-cols-2">
      <Card className="flex min-w-0 flex-col gap-3"><SectionHeader title={<span className="flex items-center gap-2"><CircleHelp aria-hidden="true" className="size-5 text-mm-primary"/>Help &amp; information</span>}/><div className="flex flex-1 flex-col divide-y divide-solid divide-mm-border">{[{href:"/activity",label:"Activity Log",detail:"Review past changes",icon:History},{href:"/about",label:"About & Help",detail:"Learn how MoneyManner works",icon:BookOpen}].map(item=><Link key={item.href} href={item.href} className="mm-focus flex min-w-0 flex-1 items-center gap-3 rounded-mm-control px-2 py-3 no-underline transition-colors hover:bg-mm-hover"><item.icon aria-hidden="true" className="size-5 shrink-0 text-mm-muted"/><div className="min-w-0 flex-1"><p className="m-0 font-semibold text-mm-primary">{item.label}</p><p className="mt-1 mb-0 text-sm text-mm-muted">{item.detail}</p></div><ChevronRight aria-hidden="true" className="size-4 shrink-0 text-mm-muted"/></Link>)}</div></Card>
      <Card className="flex min-w-0 flex-col gap-3"><SectionHeader title={<span className="flex items-center gap-2"><ShieldCheck aria-hidden="true" className="size-5 text-mm-primary"/>Privacy &amp; analytics</span>}/><AnalyticsPreference/><div className="divide-y divide-solid divide-mm-border border-t border-mm-border">{[{href:"/privacy",label:"Privacy policy"},{href:"/terms",label:"Terms of use"}].map(item=><Link key={item.href} href={item.href} className="mm-focus flex min-h-11 items-center justify-between gap-2 rounded-mm-control px-2 py-2 text-sm font-semibold text-mm-primary no-underline hover:bg-mm-hover">{item.label}<ChevronRight aria-hidden="true" className="size-4 shrink-0 text-mm-muted"/></Link>)}</div></Card>
    </div>
    {demo===false&&pendingBackup&&<BackupRestoreDialog source={pendingBackup.name} preview={pendingBackup.preview} busy={importingBackup} error={toast?.severity==="error"?toast.message:undefined} onCancel={()=>setPendingBackup(null)} onConfirm={verified=>void importFullBackup(verified)}/>}
  </div>;
}
