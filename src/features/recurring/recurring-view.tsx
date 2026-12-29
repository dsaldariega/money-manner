"use client";
import { useCallback,useEffect,useMemo,useState } from "react";
import { Plus, CalendarClock, RefreshCw, Pencil, PauseCircle, PlayCircle, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { Alert } from "@/components/ui/alert";
import { LoadingState } from "@/components/ui/loading-state";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { cx } from "@/components/ui/classes";
import { generateLocalRecurringEntries, removeLocalRecurringRule, saveLocalRecurringRule, setLocalRecurringRuleActive } from "@/database";
import { listLocalAccounts, listLocalRecurringRules, listLocalCategories, listLocalTransactions } from "@/database/view-queries";
import type { AccountRecord, RecurringRuleRecord, CategoryRecord } from "@/database";
import { DEFAULT_CATEGORIES, resolveCategoryChoice } from "@/domain/categories";
import type { RecurringFrequency } from "@/domain/recurring";
import { buildRecurringGenerationPreview, hasMatchingManualRecurringTransaction } from "@/domain/recurring";

const today = () => {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
};
type FormValue = {
  name: string; type: "income" | "expense"; amount: string; account_id: string;
  category_id: string; frequency: RecurringFrequency; interval_count: string;
  start_date: string; end_date: string;
};
const blankForm = (): FormValue => ({
  name: "", type: "expense", amount: "", account_id: "", category_id: "Food & dining",
  frequency: "monthly", interval_count: "1", start_date: today(), end_date: "",
});
function money(amount: number, currency: string) {
  try { return new Intl.NumberFormat("en-PH", { style: "currency", currency }).format(amount); }
  catch { return currency + " " + amount.toLocaleString("en-PH"); }
}
function repeatLabel(rule: RecurringRuleRecord) {
  const unit = rule.frequency === "weekly" ? "week" : rule.frequency === "yearly" ? "year" : rule.frequency === "daily" ? "day" : "month";
  return "Every " + (rule.interval_count === 1 ? "" : rule.interval_count + " ") + unit + (rule.interval_count === 1 ? "" : "s");
}

export function RecurringView() {
  const [rules, setRules] = useState<RecurringRuleRecord[]>([]);
  const [accounts, setAccounts] = useState<AccountRecord[]>([]);
  const [categoryRows,setCategoryRows]=useState<CategoryRecord[]>([]);
  const [transactions, setTransactions] = useState<Awaited<ReturnType<typeof listLocalTransactions>>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteTarget,setDeleteTarget]=useState<RecurringRuleRecord|null>(null);
  const [editing, setEditing] = useState<RecurringRuleRecord | null>(null);
  const [form, setForm] = useState<FormValue>(blankForm());
  const [generateOpen, setGenerateOpen] = useState(false);
  const [throughDate, setThroughDate] = useState(today());
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async () => {
    const [nextRules, nextAccounts, nextTransactions, nextCategories] = await Promise.all([
      listLocalRecurringRules(), listLocalAccounts(), listLocalTransactions(), listLocalCategories(),
    ]);
    setRules(nextRules.filter(rule => !rule.deletedAt));
    setAccounts(nextAccounts.filter(account => !account.is_archived));
    setTransactions(nextTransactions);setCategoryRows(nextCategories);
  }, []);
  useEffect(() => {
    let active = true;
    const run = async () => {
      try { await load(); }
      catch (e) { if (active) setError(e instanceof Error ? e.message : "Unable to load recurring schedules."); }
      finally { if (active) setLoading(false); }
    };
    void run();
    const refresh = () => { void load().catch(e => setError(e instanceof Error ? e.message : "Unable to refresh schedules.")); };
    window.addEventListener("budgetnest:data-changed", refresh);
    return () => { active = false; window.removeEventListener("budgetnest:data-changed", refresh); };
  }, [load]);

  const accountById = useMemo(() => new Map(accounts.map(account => [account.id, account] as const)), [accounts]);
  const activeRules = rules.filter(rule => rule.is_active);
  const categoryOptions=(type:"income"|"expense")=>[...categoryRows.filter(c=>c.type===type).map(c=>({value:c.id,label:c.name})),...DEFAULT_CATEGORIES[type].filter(name=>!categoryRows.some(c=>c.type===type&&c.name.toLowerCase()===name.toLowerCase())).map(name=>({value:name,label:name}))];
  const generationPreview = useMemo(() => {
    try {
      const consumed=new Set<string>();
      const entries = buildRecurringGenerationPreview([...rules].sort((a,b)=>a.next_occurrence_date.localeCompare(b.next_occurrence_date)), throughDate).map(({ rule, dates }) => ({
        rule,
        dates,
        manualMatchDates: dates.filter(date => {
          const sourceRule = rules.find(candidate => candidate.id === rule.id);
          if(!sourceRule)return false;
          const label=resolveCategoryChoice(categoryRows,sourceRule.category_id,sourceRule.type)?.name??sourceRule.category_id;
          if(transactions.some(t=>t.id==="recurring-"+sourceRule.id+"-"+date||(t.recurring_rule_id===sourceRule.id&&t.recurring_occurrence_date===date)))return true;
          const match=transactions.find(t=>!consumed.has(t.id)&&hasMatchingManualRecurringTransaction({...sourceRule,category_id:label},date,[t]));
          if(match)consumed.add(match.id);return Boolean(match);
        }),
      }));
      return { entries, error: "" };
    } catch (e) {
      return {
        entries: [] as { rule: RecurringRuleRecord; dates: string[]; manualMatchDates: string[] }[],
        error: e instanceof Error ? e.message : "Unable to preview recurring entries.",
      };
    }
  }, [rules, throughDate, transactions, categoryRows]);
  function openCreate() {
    const first = accounts[0];
    setEditing(null);
    setForm({ ...blankForm(), account_id: first?.id ?? "",category_id:categoryRows.find(c=>c.type==="expense"&&c.name==="Food & dining")?.id??"Food & dining" });
    setError(""); setNotice(""); setDialogOpen(true);
  }
  function openEdit(rule: RecurringRuleRecord) {
    setEditing(rule);
    setForm({
      name: rule.name, type: rule.type, amount: String(rule.amount),
      account_id: rule.account_id, category_id: rule.category_id,
      frequency: rule.frequency as RecurringFrequency, interval_count: String(rule.interval_count),
      start_date: rule.start_date, end_date: rule.end_date ?? "",
    });
    setError(""); setNotice(""); setDialogOpen(true);
  }
  async function save() {
    setError(""); setNotice("");
    const amount = Number(form.amount), interval = Number(form.interval_count);
    if (!form.name.trim()) return setError("Enter a name for this recurring item.");
    if (!Number.isFinite(amount) || amount <= 0) return setError("Enter an amount greater than zero.");
    if (!Number.isInteger(interval) || interval < 1 || interval > 120) return setError("Repeat interval must be between 1 and 120.");
    if (!form.account_id || !form.category_id) return setError("Choose an account and category.");
    if (!form.start_date) return setError("Choose a start date.");
    if (form.end_date && form.end_date < form.start_date) return setError("End date cannot be before the start date.");
    setSaving(true);
    try {
      await saveLocalRecurringRule({
        id: editing?.id, name: form.name, type: form.type, amount,
        account_id: form.account_id, category_id: form.category_id,
        frequency: form.frequency, interval_count: interval, start_date: form.start_date,
        end_date: form.end_date || null,
      });
      setDialogOpen(false); await load();
      setNotice(editing ? "Recurring schedule updated." : "Recurring schedule created.");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save recurring schedule."); }
    finally { setSaving(false); }
  }
  async function toggle(rule: RecurringRuleRecord) {
    try { await setLocalRecurringRuleActive(rule.id, !rule.is_active); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to update schedule."); }
  }
  async function remove(rule: RecurringRuleRecord) {
    setSaving(true);setError("");
    try { await removeLocalRecurringRule(rule.id); setDeleteTarget(null); await load(); setNotice("Recurring schedule deleted."); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to delete schedule."); }
    finally {setSaving(false);}
  }
  async function generate() {
    setError(""); setNotice(""); setGenerating(true);
    try {
      const result = await generateLocalRecurringEntries(throughDate);
      await load(); setGenerateOpen(false);
      setNotice(result.generatedCount + " recurring transaction(s) generated; " + result.skippedCount + " existing or matching transaction(s) skipped.");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to generate recurring entries."); }
    finally { setGenerating(false); }
  }


  const generatedByRule=new Map<string,number>();
  for(const row of transactions){if(row.recurring_rule_id&&!row.deletedAt)generatedByRule.set(row.recurring_rule_id,(generatedByRule.get(row.recurring_rule_id)??0)+1);}
  return <div className="flex min-w-0 flex-col gap-6 @3xl:gap-8">
    <PageHeader title="Recurring" description="Plan regular income and expenses, then generate the entries when you’re ready." actions={<><Button variant="secondary" onClick={()=>{setThroughDate(today());setGenerateOpen(true);}}><CalendarClock className="size-4"/>Review due entries</Button><Button onClick={openCreate} disabled={!accounts.length}><Plus className="size-4"/>Add schedule</Button></>}/>
    <Alert>Nothing is added to your accounts automatically. Review your schedules and generate due entries explicitly. Generated entries are included in balances and reports, but are managed here rather than in the manual Transactions list.</Alert>
    {notice&&<Alert tone="success" onClose={()=>setNotice("")}>{notice}</Alert>}{error&&!dialogOpen&&!generateOpen&&<Alert tone="error" onClose={()=>setError("")}>{error}</Alert>}
    {loading?<Card><LoadingState/></Card>:!rules.length?<EmptyState title="No recurring schedules yet" description="Add salary, rent, utilities, allowances, or other repeating income and expenses." icon={<RefreshCw className="size-6"/>} action={<Button onClick={openCreate} disabled={!accounts.length}>Create your first schedule</Button>}/>:<>
      <div className="flex flex-wrap gap-2 text-xs">{[rules.length+" schedules",activeRules.length+" active",rules.length-activeRules.length+" paused"].map(label=><span key={label} className="rounded-full border border-solid border-mm-border px-3 py-1.5">{label}</span>)}</div>
      <div className="grid gap-4 @lg:grid-cols-2 @5xl:grid-cols-3">{rules.map(rule=>{const account=accountById.get(rule.account_id);const generatedCount=generatedByRule.get(rule.id)??0;return <Card key={rule.id} className={cx("flex flex-col gap-3",!rule.is_active&&"opacity-75")}><div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="m-0 break-words text-lg font-semibold tracking-tight">{rule.name}</h3><p className="mt-1 mb-0 text-xs text-mm-muted">{rule.type==="income"?"Income":"Expense"} · {repeatLabel(rule)}</p></div><StatusBadge tone={rule.is_active?"success":"neutral"}>{rule.is_active?"Active":"Paused"}</StatusBadge></div><p className={cx("m-0 break-words text-xl font-bold tabular-nums",rule.type==="income"?"text-mm-income-text":"text-mm-expense-text")}>{money(rule.amount,account?.currency??"PHP")}</p><div className="flex flex-col gap-1 text-sm text-mm-muted"><span>{account?.name??"Account unavailable"} · {categoryRows.find(c=>c.id===rule.category_id)?.name??rule.category_id}</span><div className="rounded-mm-control bg-mm-hover p-3"><p className="m-0 text-xs text-mm-muted">Next scheduled date</p><p className="mt-1 mb-0 font-semibold text-mm-text">{rule.next_occurrence_date}</p></div>{rule.end_date&&<span>Ends: {rule.end_date}</span>}<span className="text-xs">{generatedCount} generated transaction(s)</span></div><div className="mt-auto flex flex-wrap justify-end gap-1 border-t border-solid border-mm-border pt-2"><Button variant="ghost" iconOnly aria-label={"Edit "+rule.name} title="Edit schedule" onClick={()=>openEdit(rule)}><Pencil className="size-4"/></Button><Button variant="ghost" iconOnly aria-label={(rule.is_active?"Pause ":"Resume ")+rule.name} title={rule.is_active?"Pause schedule":"Resume schedule"} onClick={()=>void toggle(rule)}>{rule.is_active?<PauseCircle className="size-4"/>:<PlayCircle className="size-4"/>}</Button><Button variant="danger" iconOnly aria-label={"Delete "+rule.name} title="Delete schedule" onClick={()=>{setError("");setDeleteTarget(rule);}}><Trash2 className="size-4"/></Button></div></Card>;})}</div>
    </>}
    {dialogOpen&&<Modal titleId="mm-recurring-title" busy={saving} onClose={()=>setDialogOpen(false)}><form className="flex flex-col gap-4 p-5 sm:p-6" onSubmit={event=>{event.preventDefault();void save();}}><h2 id="mm-recurring-title" className="m-0 text-xl font-bold">{editing?"Edit recurring schedule":"New recurring schedule"}</h2>
      <Input label="Name" value={form.name} onChange={e=>setForm(v=>({...v,name:e.target.value}))} placeholder="e.g. Monthly salary" required/>
      <Select label="Type" value={form.type} onValueChange={selectedValue=>setForm(v=>({...v,type:selectedValue as "income"|"expense",category_id:categoryOptions(selectedValue as "income"|"expense")[0]?.value??""}))}><option value="income">Income</option><option value="expense">Expense</option></Select>
      <Input label="Amount" type="number" value={form.amount} onChange={e=>setForm(v=>({...v,amount:e.target.value}))} min="0.01" step="any" required/>
      <Select label="Linked account" value={form.account_id} onValueChange={selectedValue=>setForm(v=>({...v,account_id:selectedValue}))} required><option value="">Choose account</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</Select>
      <Select label="Category" value={form.category_id} onValueChange={selectedValue=>setForm(v=>({...v,category_id:selectedValue}))} required>{!categoryOptions(form.type).some(c=>c.value===form.category_id)&&<option value={form.category_id}>{form.category_id}</option>}{categoryOptions(form.type).map(c=><option key={c.value} value={c.value}>{c.label}</option>)}</Select>
      <div className="grid gap-4 @lg:grid-cols-2"><Input label="Repeat every" type="number" value={form.interval_count} onChange={e=>setForm(v=>({...v,interval_count:e.target.value}))} min={1} max={120} step={1} required/><Select label="Frequency" value={form.frequency} onValueChange={selectedValue=>setForm(v=>({...v,frequency:selectedValue as RecurringFrequency}))}><option value="daily">Day(s)</option><option value="weekly">Week(s)</option><option value="monthly">Month(s)</option><option value="yearly">Year(s)</option></Select></div>
      <Input label="Start date" type="date" value={form.start_date} onValueChange={selectedValue=>setForm(v=>({...v,start_date:selectedValue}))} required/><Input label="End date (optional)" type="date" value={form.end_date} onValueChange={selectedValue=>setForm(v=>({...v,end_date:selectedValue}))}/>
      {error&&<Alert tone="error">{error}</Alert>}<div className="mm-dialog-actions flex flex-wrap justify-end gap-2"><Button variant="secondary" disabled={saving} onClick={()=>setDialogOpen(false)}>Cancel</Button><Button type="submit" busy={saving}>{editing?"Save changes":"Create schedule"}</Button></div>
    </form></Modal>}
    {deleteTarget&&<ConfirmDialog title="Delete recurring schedule?" description={transactions.some(t=>t.recurring_rule_id===deleteTarget.id)?"Generated transactions will remain in your history. Only this schedule will be removed.":"This recurring schedule will be removed."} busy={saving} error={error} onCancel={()=>setDeleteTarget(null)} onConfirm={()=>void remove(deleteTarget)}/>}
    {generateOpen&&<Modal titleId="mm-generate-title" busy={generating} onClose={()=>setGenerateOpen(false)}><div className="flex flex-col gap-4 p-5 sm:p-6"><h2 id="mm-generate-title" className="m-0 text-xl font-bold">Generate due entries?</h2><p className="m-0 text-sm leading-6 text-mm-muted">This creates scheduled income and expenses due through the selected date. A manual transaction is treated as already entered only when its account, type, amount, category, and date match exactly.</p><Input label="Generate through" type="date" value={throughDate} onValueChange={selectedValue=>setThroughDate(selectedValue)}/>
      {generationPreview.error?<Alert tone="error">{generationPreview.error}</Alert>:<><Alert>Preview: {generationPreview.entries.reduce((total,entry)=>total+entry.dates.length-entry.manualMatchDates.length,0)} transaction(s) to generate across {generationPreview.entries.length} schedule(s). {generationPreview.entries.reduce((total,entry)=>total+entry.manualMatchDates.length,0)} matching manual transaction(s) will be skipped.</Alert>{generationPreview.entries.length?<div className="flex flex-col gap-2">{generationPreview.entries.map(({rule,dates,manualMatchDates})=><div key={rule.id} className="border-b border-solid border-mm-border pb-2"><div className="flex flex-wrap justify-between gap-1 text-sm"><strong>{rule.name}</strong><span className="text-mm-muted">{dates.length-manualMatchDates.length} to generate · {manualMatchDates.length} already entered</span></div><p className="mt-1 mb-0 text-xs text-mm-muted">{dates.map(date=>new Date(date+"T00:00:00").toLocaleDateString("en-PH",{month:"short",day:"numeric",year:"numeric"})).join(" · ")}</p></div>)}</div>:<p className="m-0 text-sm text-mm-muted">No active recurring entries are due through this date.</p>}</>}
      {error&&<Alert tone="error">{error}</Alert>}<div className="mm-dialog-actions flex flex-wrap justify-end gap-2"><Button variant="secondary" disabled={generating} onClick={()=>setGenerateOpen(false)}>Cancel</Button><Button busy={generating} disabled={!throughDate||Boolean(generationPreview.error)} onClick={()=>void generate()}>Generate entries</Button></div></div></Modal>}
  </div>;
}
