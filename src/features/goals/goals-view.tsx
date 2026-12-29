"use client";
import { useCallback,useEffect,useMemo,useState,useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus,PiggyBank,RefreshCw,Pencil,Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { Alert } from "@/components/ui/alert";
import { ActionMenu,ActionMenuItem } from "@/components/ui/action-menu";
import { LoadingState } from "@/components/ui/loading-state";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { DataTable } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { cx } from "@/components/ui/classes";

import { saveLocalGoal, updateLocalGoal, removeLocalGoal, saveLocalGoalContribution, removeLocalGoalContribution } from "@/database";
import { listLocalAccounts, listLocalGoals, listLocalGoalContributions } from "@/database/view-queries";
import { calculateGoalSavedAmount } from "@/domain/goal";
import {sumCurrencyAmounts} from "@/domain/currency";
import { SuccessToast } from "@/components/feedback/success-toast";

type GoalStatus = "active" | "completed" | "paused";
type Account = { id: string; name: string; currency: string; is_archived: boolean };
type Goal = {
  id: string; user_id: string; account_id: string; name: string;
  target_amount: number; current_amount: number; target_date: string | null;
  status: GoalStatus; created_at: string;
};
type GoalForm = {
  account_id: string; name: string; target_amount: string;
  current_amount: string; target_date: string; status: GoalStatus;
};
const emptyForm = (): GoalForm => ({
  account_id: "", name: "", target_amount: "", current_amount: "0",
  target_date: "", status: "active",
});
function money(amount: number, currency: string) {
  try { return new Intl.NumberFormat("en-PH", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount); }
  catch { return currency + " " + amount.toLocaleString("en-PH", { maximumFractionDigits: 2 }); }
}
function localToday(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
function dateLabel(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}


function GoalDialog({
  accounts, initial, saving, onClose, onSave,
}: {
  accounts: Account[]; initial: GoalForm; saving: boolean;
  onClose: () => void; onSave: (value: GoalForm) => void;
}) {
  const [form, setForm] = useState(initial);
  const [formError, setFormError] = useState("");
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = Number(form.target_amount);
    const current = Number(form.current_amount);
    if (!form.account_id) return setFormError("Choose an account for this goal.");
    if (!form.name.trim()) return setFormError("Enter a goal name.");
    if (!Number.isFinite(target) || target <= 0) return setFormError("Enter a target amount greater than zero.");
    if (!Number.isFinite(current) || current < 0) return setFormError("Enter a valid amount already saved.");
    if (current > target) return setFormError("The amount saved cannot exceed the target. Increase the target amount if needed.");
    onSave({ ...form, name: form.name.trim(), target_amount: String(target), current_amount: String(current), status: current >= target ? "completed" : form.status });
  }

  return <Modal titleId="mm-goal-title" busy={saving} onClose={onClose}><form onSubmit={submit} className="flex flex-col gap-4 p-5 sm:p-6"><h2 id="mm-goal-title" className="m-0 text-xl font-bold">{initial.name?"Edit savings goal":"Create a savings goal"}</h2><p className="m-0 text-sm text-mm-muted">Give your goal a name, choose where you’re saving, and set a target to work toward.</p>
    <Input label="Goal name" placeholder="e.g. Emergency fund, Japan trip" value={form.name} onChange={e=>setForm(v=>({...v,name:e.target.value}))} required maxLength={100}/>
    <Select label="Linked account" value={form.account_id} onValueChange={selectedValue=>setForm(v=>({...v,account_id:selectedValue}))} required><option value="">Choose account</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</Select>
    <div className="grid gap-4 @lg:grid-cols-2"><Input label="Target amount" type="number" value={form.target_amount} onChange={e=>setForm(v=>({...v,target_amount:e.target.value}))} required min="0.01" step="any"/><Input label="Already saved" type="number" value={form.current_amount} onChange={e=>setForm(v=>({...v,current_amount:e.target.value}))} min="0" step="any"/></div>
    <Input label="Target date (optional)" type="date" value={form.target_date} onValueChange={selectedValue=>setForm(v=>({...v,target_date:selectedValue}))}/>
    <Select label="Status" value={form.status} onValueChange={selectedValue=>setForm(v=>({...v,status:selectedValue as GoalStatus}))}><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option></Select>
    {formError&&<Alert tone="error">{formError}</Alert>}<Alert>The amount already saved is a starting balance. New contributions are recorded separately and reduce the linked account balance.</Alert>
    <div className="mm-dialog-actions flex flex-wrap justify-end gap-2"><Button variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button><Button type="submit" busy={saving}>Save goal</Button></div>
  </form></Modal>;
}
export function GoalsView() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [contributions, setContributions] = useState<Array<{ id: string; goal_id: string; amount: number; contributed_at: string; note: string | null }>>([]);
  const [contributionDelete,setContributionDelete]=useState<{goalId:string;id:string}|null>(null);
  const [historyGoal,setHistoryGoal]=useState<Goal|null>(null);
  const [historyPage,setHistoryPage]=useState(0);
  const [contributionTarget, setContributionTarget] = useState<Goal | null>(null);
  const [contributionAmount, setContributionAmount] = useState("");
  const [contributionDate, setContributionDate] = useState(localToday());
  const [contributionNote, setContributionNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [form, setForm] = useState<GoalForm>(emptyForm());
  const [deleteTarget, setDeleteTarget] = useState<Goal | null>(null);
  const [search, setSearch] = useState("");
  const [accountFilter, setAccountFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadController = useRef<AbortController | null>(null);

  const loadData = useCallback(async () => {
    loadController.current?.abort();
    const controller = new AbortController();
    loadController.current = controller;
    const { signal } = controller;
    try {
      if (signal.aborted) return;
      const [localAccounts, localGoals, localContributions] = await Promise.all([
        listLocalAccounts(), listLocalGoals(), listLocalGoalContributions(),
      ]);
      if (signal.aborted) return;
      setError("");
      setAccounts(localAccounts as Account[]);
      setGoals(localGoals.map(row => ({ ...row, created_at: row.createdAt })) as Goal[]);
      setContributions(localContributions);
    } catch (cause) {
      if (!signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load savings goals.");
    } finally { if (!signal.aborted) setLoading(false); }
  }, []);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void loadData(); });
    let timer:number|undefined;
    const refresh=()=>{window.clearTimeout(timer);timer=window.setTimeout(()=>{if(active)void loadData();},80);};
    window.addEventListener("budgetnest:data-changed",refresh);
    return () => { active = false; window.clearTimeout(timer);window.removeEventListener("budgetnest:data-changed",refresh);loadController.current?.abort(); };
  }, [loadData]);

  function openCreate() {
    setEditing(null);
    setForm({ ...emptyForm(), account_id: accounts.find(a => !a.is_archived)?.id ?? "" });
    setDialogOpen(true);
  }
  function openEdit(goal: Goal) {
    setEditing(goal);
    setForm({ account_id: goal.account_id, name: goal.name, target_amount: String(goal.target_amount), current_amount: String(goal.current_amount), target_date: goal.target_date ?? "", status: goal.status });
    setDialogOpen(true);
  }
  async function saveGoal(value: GoalForm) {
    setSaving(true); setError(""); setNotice("");
    const current = Number(value.current_amount), target = Number(value.target_amount);
    const payload = { account_id: value.account_id, name: value.name, target_amount: target, current_amount: current, target_date: value.target_date || null, status: current >= target ? "completed" : value.status };
    try {
      if (editing) await updateLocalGoal(editing.id, payload);
      else await saveLocalGoal({ ...payload, user_id: "local" });
      setDialogOpen(false); setNotice(editing ? "Savings goal updated." : "Savings goal created."); await loadData();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to save savings goal."); }
    finally { setSaving(false); }
  }
  async function addContribution() {
    if (!contributionTarget) return;
    setSaving(true); setError("");
    try {
      await saveLocalGoalContribution({ goal_id: contributionTarget.id, amount: Number(contributionAmount), contributed_at: contributionDate, note: contributionNote });
      setContributionTarget(null); setContributionAmount(""); setContributionNote("");
      setNotice("Savings contribution recorded."); await loadData();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to record contribution."); }
    finally { setSaving(false); }
  }
  async function deleteContribution(goalId: string, contributionId: string) {
    setSaving(true); setError("");
    try { await removeLocalGoalContribution(goalId, contributionId); setNotice("Contribution removed."); setContributionDelete(null); await loadData(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to remove contribution."); }
    finally { setSaving(false); }
  }
  async function deleteGoal() {
    if (!deleteTarget) return;
    setSaving(true); setError("");
    try {
      await removeLocalGoal(deleteTarget.id);
      setDeleteTarget(null); setNotice("Savings goal deleted."); await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete savings goal."); setDeleteTarget(null);
    } finally { setSaving(false); }
  }
  async function setStatus(goal: Goal, status: GoalStatus) {
    setError("");
    try {
      await updateLocalGoal(goal.id, { status });
      setNotice(status === "completed" ? "Goal marked as completed." : status === "paused" ? "Goal paused." : "Goal resumed."); await loadData();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to update goal status."); }
  }

  const accountById = useMemo(() => new Map(accounts.map(a => [a.id, a])), [accounts]);
  const filtered = goals.filter(goal =>
    (accountFilter === "all" || goal.account_id === accountFilter) &&
    (statusFilter === "all" || goal.status === statusFilter) &&
    (!search || [goal.name, accountById.get(goal.account_id)?.name].join(" ").toLowerCase().includes(search.toLowerCase()))
  );
  const contributionsByGoal=useMemo(()=>{const map=new Map<string,typeof contributions>();for(const item of contributions){const rows=map.get(item.goal_id);if(rows)rows.push(item);else map.set(item.goal_id,[item]);}return map;},[contributions]);
  const fullHistory=historyGoal?contributionsByGoal.get(historyGoal.id)??[]:[];
  const displayedHistoryPage=Math.min(historyPage,Math.max(0,Math.ceil(fullHistory.length/10)-1));
  const currentTotal = (goal: Goal) => calculateGoalSavedAmount(Number(goal.current_amount), contributionsByGoal.get(goal.id) ?? [],accountById.get(goal.account_id)?.currency??"PHP",localToday());
  const activeGoals = goals.filter(g => g.status === "active");
  const completedGoals = goals.filter(g => g.status === "completed");
  const totalProgressByCurrency = new Map<string, { saved: number; target: number }>();
  activeGoals.forEach(g => {
    const currency = accountById.get(g.account_id)?.currency ?? "PHP";
    const values = totalProgressByCurrency.get(currency) ?? { saved: 0, target: 0 };
    values.saved=sumCurrencyAmounts([values.saved,currentTotal(g)],currency); values.target=sumCurrencyAmounts([values.target,Number(g.target_amount)],currency);
    totalProgressByCurrency.set(currency, values);
  });
  const progressLabels = Array.from(totalProgressByCurrency, ([currency, values]) => `${money(values.saved, currency)} / ${money(values.target, currency)}`).join(" · ") || "—";


  return <div className="flex min-w-0 flex-col gap-6 @3xl:gap-8">
    <PageHeader title="Savings goals" description="Turn the things you’re saving for into clear, trackable milestones." actions={<Button onClick={openCreate} disabled={!accounts.some(a=>!a.is_archived)}><Plus className="size-4"/>Create goal</Button>}/>
    {error&&<Alert tone="error" onClose={()=>setError("")}>{error}</Alert>}<SuccessToast message={notice} onClose={()=>setNotice("")}/>
    {!accounts.some(a=>!a.is_archived)&&!loading&&<Alert><div className="flex flex-wrap items-center justify-between gap-2">Add an active account before creating a savings goal.<Button variant="ghost" onClick={()=>router.push("/accounts")}>Go to accounts</Button></div></Alert>}
    <div className="grid gap-4 @lg:grid-cols-2 @3xl:grid-cols-3">{[["Active goals",activeGoals.length],["Saved / active targets",progressLabels],["Completed goals",completedGoals.length]].map(([label,value])=><Card key={label}><p className="m-0 text-xs text-mm-muted">{label}</p><p className="mt-1 mb-0 break-words text-xl font-bold tracking-tight tabular-nums">{value}</p></Card>)}</div>
    <div><h2 className="m-0 text-xl font-semibold tracking-tight">Your goals</h2><p className="mt-1 mb-0 text-sm text-mm-muted">{filtered.length} {filtered.length===1?"goal":"goals"}</p></div>
    <div className="mm-filter-bar grid items-end gap-3 @lg:grid-cols-2 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,160px)_minmax(0,150px)_auto]"><Input label="Search goals" placeholder="Search goals" value={search} onChange={e=>setSearch(e.target.value)}/><Select label="Account" value={accountFilter} onValueChange={selectedValue=>setAccountFilter(selectedValue)}><option value="all">All accounts</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</Select><Select label="Status" value={statusFilter} onValueChange={selectedValue=>setStatusFilter(selectedValue)}><option value="all">All statuses</option><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option></Select><Button variant="ghost" busy={loading} onClick={()=>void loadData()} aria-label="Refresh goals"><RefreshCw className="size-4"/></Button></div>
    {loading?<Card><LoadingState/></Card>:filtered.length===0?<EmptyState title={goals.length?"No matching goals":"Start with your first savings goal"} description={goals.length?"Try adjusting your search or filters.":"Choose an account, set a target amount, and track your progress as you save."} icon={<PiggyBank className="size-6"/>} action={!goals.length&&accounts.some(a=>!a.is_archived)?<Button onClick={openCreate}>Create your first goal</Button>:undefined}/>:<div className="grid gap-4 @3xl:grid-cols-2">{filtered.map(goal=>{const account=accountById.get(goal.account_id),target=Number(goal.target_amount),current=currentTotal(goal),percent=Math.min(100,target>0?current/target*100:0),remaining=Math.max(0,sumCurrencyAmounts([target,-current],account?.currency??"PHP")),history=contributionsByGoal.get(goal.id)??[];return <Card key={goal.id} className={cx("flex flex-col gap-3",goal.status==="paused"&&"opacity-80")}><div className="flex items-start gap-3"><div className="grid size-11 shrink-0 place-items-center rounded-mm-control bg-mm-hover text-mm-primary"><PiggyBank className="size-5"/></div><div className="min-w-0 flex-1"><h3 className="m-0 break-words text-lg font-semibold tracking-tight">{goal.name}</h3><p className="mt-1 mb-0 text-sm text-mm-muted">{account?.name??"Unknown account"}{goal.target_date?" · Target "+dateLabel(goal.target_date):""}</p></div><ActionMenu label={"Actions for "+goal.name}>{close=><><ActionMenuItem onClick={()=>{close();openEdit(goal);}}><Pencil className="size-4"/>Edit goal</ActionMenuItem>{goal.status!=="active"&&<ActionMenuItem onClick={()=>{close();void setStatus(goal,"active");}}>Resume goal</ActionMenuItem>}{goal.status==="active"&&<ActionMenuItem onClick={()=>{close();void setStatus(goal,"paused");}}>Pause goal</ActionMenuItem>}{goal.status!=="completed"&&<ActionMenuItem onClick={()=>{close();void setStatus(goal,"completed");}}>Mark completed</ActionMenuItem>}<ActionMenuItem danger onClick={()=>{close();setDeleteTarget(goal);}}><Trash2 className="size-4"/>Delete goal</ActionMenuItem></>}</ActionMenu></div>
      <div className="flex justify-between gap-2 text-xs text-mm-muted"><span>Savings progress</span><StatusBadge tone={goal.status==="active"||goal.status==="completed"?"success":"neutral"}><span className="capitalize">{goal.status}</span></StatusBadge></div><div className="rounded-mm-control bg-mm-hover p-3"><p className="m-0 text-xs text-mm-muted">Saved so far</p><p className="mm-financial-figure mt-1 mb-0 text-mm-figure font-semibold text-mm-income-text">{money(current,account?.currency??"PHP")}</p><p className="mt-1 mb-0 text-sm text-mm-muted">Target {money(target,account?.currency??"PHP")}</p></div><Progress label={goal.name+" savings progress"} value={percent} tone={goal.status==="completed"?"success":"primary"}/><div className="flex flex-wrap justify-between gap-2 text-xs"><span className="text-mm-muted">{percent.toFixed(0)}% saved</span><strong>{remaining===0?"Target reached":goal.status==="paused"?"Paused":money(remaining,account?.currency??"PHP")+" to go"}</strong></div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-solid border-mm-border pt-3"><Button variant="ghost" onClick={()=>{setHistoryGoal(goal);setHistoryPage(0);}}>History ({history.length})</Button><Button variant="secondary" disabled={goal.status!=="active"||saving} onClick={()=>{setContributionTarget(goal);setContributionAmount("");setContributionDate(localToday());setContributionNote("");}}>Add contribution</Button></div>
      {history.slice(0,1).map(item=><div key={item.id} className="flex items-center justify-between gap-2"><div className="min-w-0"><p className="m-0 text-sm">{money(item.amount,account?.currency??"PHP")}</p><p className="mt-1 mb-0 break-words text-xs text-mm-muted">{dateLabel(item.contributed_at)}{item.contributed_at>localToday()?" · Planned":""}{item.note?" · "+item.note:""}</p></div><Button variant="danger" disabled={saving} onClick={()=>{setError("");setContributionDelete({goalId:goal.id,id:item.id});}}>Remove</Button></div>)}
    </Card>;})}</div>}
    {historyGoal&&<Modal titleId="mm-goal-history" wide busy={saving} onClose={()=>setHistoryGoal(null)}><div className="flex min-w-0 flex-col gap-4 p-5 sm:p-6"><h2 id="mm-goal-history" className="m-0 text-xl font-bold">{historyGoal.name} — contribution history</h2>{error&&<Alert tone="error">{error}</Alert>}{fullHistory.length===0?<Alert>No contributions have been recorded yet.</Alert>:<><DataTable headers={["Date","Amount","Note","Action"]} className="max-h-[360px]">{fullHistory.slice(displayedHistoryPage*10,displayedHistoryPage*10+10).map(item=><tr key={item.id}><td className="whitespace-nowrap">{dateLabel(item.contributed_at)}</td><td className="whitespace-nowrap">{money(item.amount,accountById.get(historyGoal.account_id)?.currency??"PHP")}</td><td className="break-words">{item.note||"—"}</td><td><Button variant="danger" disabled={saving} onClick={()=>{setError("");setContributionDelete({goalId:historyGoal.id,id:item.id});}}>Remove</Button></td></tr>)}</DataTable><Pagination count={fullHistory.length} page={displayedHistoryPage} rowsPerPage={10} onPageChange={setHistoryPage}/></>}<div className="flex justify-end"><Button onClick={()=>setHistoryGoal(null)} disabled={saving}>Close</Button></div></div></Modal>}
    {contributionTarget&&<Modal titleId="mm-contribution-title" busy={saving} onClose={()=>setContributionTarget(null)}><form className="flex flex-col gap-4 p-5 sm:p-6" onSubmit={e=>{e.preventDefault();void addContribution();}}><h2 id="mm-contribution-title" className="m-0 text-xl font-bold">Add savings contribution</h2><p className="m-0 text-sm text-mm-muted">{contributionTarget.name} · This records an expense against the linked account.</p><Input label="Amount" type="number" min="0.01" step="any" required value={contributionAmount} onChange={e=>setContributionAmount(e.target.value)}/><Input label="Contribution date" type="date" required value={contributionDate} onValueChange={selectedValue=>setContributionDate(selectedValue)}/><label className="flex flex-col gap-1.5 text-sm font-medium">Note (optional)<textarea rows={2} className="mm-focus rounded-mm-control border border-solid border-mm-control-border bg-mm-surface p-3 font-sans text-sm text-mm-text" value={contributionNote} onChange={e=>setContributionNote(e.target.value)}/></label>{error&&<Alert tone="error">{error}</Alert>}<div className="flex justify-end gap-2"><Button variant="secondary" disabled={saving} onClick={()=>setContributionTarget(null)}>Cancel</Button><Button type="submit" busy={saving} disabled={!contributionAmount||Number(contributionAmount)<=0}>Record contribution</Button></div></form></Modal>}
    {dialogOpen&&<GoalDialog accounts={accounts.filter(a=>!a.is_archived||a.id===editing?.account_id)} initial={form} saving={saving} onClose={()=>setDialogOpen(false)} onSave={saveGoal}/>}
    {contributionDelete&&<ConfirmDialog title="Remove contribution?" description="This removes the savings contribution and reverses its linked expense. Your account balance and reports will be updated." confirmLabel="Remove contribution" busy={saving} error={error} onCancel={()=>setContributionDelete(null)} onConfirm={()=>void deleteContribution(contributionDelete.goalId,contributionDelete.id)}/>}
    {deleteTarget&&<Modal titleId="mm-delete-goal-title" busy={saving} onClose={()=>setDeleteTarget(null)}><div className="flex flex-col gap-4 p-5 sm:p-6"><h2 id="mm-delete-goal-title" className="m-0 text-xl font-bold">Delete this savings goal?</h2><p className="m-0 text-sm leading-6 text-mm-muted">Pause or complete this goal to keep its history. Deleting removes the goal, contributions and linked expense entries, affecting balances and reports.</p><Alert tone="warning">{(contributionsByGoal.get(deleteTarget.id)??[]).length} contribution record(s) will be removed, including their linked expenses where present.</Alert><div className="flex justify-end gap-2"><Button variant="secondary" disabled={saving} onClick={()=>setDeleteTarget(null)}>Cancel</Button><Button variant="danger" busy={saving} onClick={()=>void deleteGoal()}>Delete</Button></div></div></Modal>}
  </div>;
}
