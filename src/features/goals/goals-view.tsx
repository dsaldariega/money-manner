"use client";
import {invalidateWorkspaceQueries} from "@/database/read-cache";
import {DialogHeader,DialogBody,DialogFooter,dialogContentClass} from "@/components/ui/dialog-parts";
import {FormDialog,FormCancelButton} from "@/components/patterns/form-dialog";
import {FinancialAmount} from "@/components/patterns/financial-amount";
import {FinancialProgressCard} from "@/components/patterns/financial-progress-card";
import {RecordGrid} from "@/components/patterns/record-grid";
import {FilterToolbar} from "@/components/patterns/filter-toolbar";
import {SectionHeader} from "@/components/patterns/section-header";
import {MetricCard} from "@/components/ui/metric-card";
import {SummaryGrid} from "@/components/patterns/summary-grid";
import { useCallback,useEffect,useMemo,useState,useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus,PiggyBank,RefreshCw,Pencil,Trash2, FilterX } from "lucide-react";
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
import { DataTable } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";

import { saveLocalGoal, updateLocalGoal, removeLocalGoal, saveLocalGoalContribution, removeLocalGoalContribution } from "@/database";
import { listLocalAccounts, listLocalGoals, listLocalGoalContributions } from "@/database/view-queries";
import { calculateGoalSavedAmount } from "@/domain/goal";
import {sumCurrencyAmounts,formatCurrency} from "@/domain/currency";
import { SuccessToast, useToastNotice } from "@/components/feedback/success-toast";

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
const money=formatCurrency;
function localToday(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");}
function dateLabel(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}


function GoalDialog({
  accounts, initial, saving, error, onClose, onSave,
}: {
  accounts: Account[]; initial: GoalForm; saving: boolean; error?:string;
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

  return <FormDialog title={<>{initial.name?"Edit savings goal":"Create a savings goal"}</>} description={<>Give your goal a name, choose where you’re saving, and set a target to work toward.</>} busy={saving} size="wide" onClose={onClose} onSubmit={submit} actions={<><FormCancelButton disabled={saving}/><Button type="submit" busy={saving}>Save goal</Button></>}>
    <Input label="Goal name" placeholder="e.g. Emergency fund, Japan trip" value={form.name} onChange={e=>setForm(v=>({...v,name:e.target.value}))} required maxLength={100}/>
    <Select label="Linked account" value={form.account_id} onValueChange={selectedValue=>setForm(v=>({...v,account_id:selectedValue}))} required><option value="">Choose account</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</Select>
    <div className="grid gap-4 @lg:grid-cols-2"><Input label="Target amount" type="number" value={form.target_amount} onChange={e=>setForm(v=>({...v,target_amount:e.target.value}))} required min="0.01" step="any"/><Input label="Already saved" type="number" value={form.current_amount} onChange={e=>setForm(v=>({...v,current_amount:e.target.value}))} min="0" step="any"/></div>
    <Input label="Target date (optional)" type="date" value={form.target_date} onValueChange={selectedValue=>setForm(v=>({...v,target_date:selectedValue}))}/>
    <Select label="Status" value={form.status} onValueChange={selectedValue=>setForm(v=>({...v,status:selectedValue as GoalStatus}))}><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option></Select>
    {(error||formError)&&<Alert tone="error">{error||formError}</Alert>}<Alert>The amount already saved is a starting balance. New contributions are recorded separately and reduce the linked account balance.</Alert>
  </FormDialog>;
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
  const [page,setPage]=useState(0);
  const pageSize=12;
  const [accountFilter, setAccountFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [error, setError] = useState("");
  const [notice, setNotice, noticeType] = useToastNotice();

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
      setDialogOpen(false); setNotice(editing ? "Savings goal updated." : "Savings goal created.", editing ? "update" : "success"); await loadData();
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
    try { await removeLocalGoalContribution(goalId, contributionId); setNotice("Contribution removed.", "delete"); setContributionDelete(null); await loadData(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to remove contribution."); }
    finally { setSaving(false); }
  }
  async function deleteGoal() {
    if (!deleteTarget) return;
    setSaving(true); setError("");
    try {
      await removeLocalGoal(deleteTarget.id);
      setDeleteTarget(null); setNotice("Savings goal deleted.", "delete"); await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete savings goal."); setDeleteTarget(null);
    } finally { setSaving(false); }
  }
  async function setStatus(goal: Goal, status: GoalStatus) {
    setError("");
    try {
      await updateLocalGoal(goal.id, { status });
      setNotice(status === "completed" ? "Goal marked as completed." : status === "paused" ? "Goal paused." : "Goal resumed.", "update"); await loadData();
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


  const currentPage=Math.min(page,Math.max(0,Math.ceil(filtered.length/pageSize)-1));
  const paginated=filtered.slice(currentPage*pageSize,(currentPage+1)*pageSize);
  return <div className="flex w-full min-w-0 max-w-full flex-col gap-mm-section @3xl:gap-mm-section-wide">
    <PageHeader title="Savings goals" description="Turn the things you’re saving for into clear, trackable milestones." actions={<Button onClick={openCreate} disabled={!accounts.some(a=>!a.is_archived)}><Plus className="size-4"/>Create goal</Button>}/>
    {error&&<Alert tone="error" onClose={()=>setError("")}>{error}</Alert>}<SuccessToast message={notice} type={noticeType} onClose={()=>setNotice("")}/>
    {!accounts.some(a=>!a.is_archived)&&!loading&&<Alert><div className="flex flex-wrap items-center justify-between gap-2">Add an active account before creating a savings goal.<Button variant="ghost" onClick={()=>router.push("/accounts")}>Go to accounts</Button></div></Alert>}
    <SummaryGrid><MetricCard title="Active goals" values={[activeGoals.length]} layout="inline" icon={<PiggyBank className="size-5"/>}/><MetricCard title="Saved / active targets" values={progressLabels.split(" · ")} detail="Separate currencies" layout="inline"/><MetricCard title="Completed goals" values={[completedGoals.length]} layout="inline"/></SummaryGrid>
    <SectionHeader title="Your goals" description={filtered.length+" "+(filtered.length===1?"goal":"goals")} actions={<>{!(accountFilter==="all"&&statusFilter==="all")&&<Button variant="ghost" iconOnly aria-label="Reset all filters" title="Reset all filters" onClick={()=>{setSearch("");setAccountFilter("all");setStatusFilter("all");setPage(0);}}><FilterX aria-hidden="true" className="size-4"/></Button>}<Button variant="ghost" busy={loading} iconOnly onClick={()=>{invalidateWorkspaceQueries();void loadData();}} aria-label="Refresh goals" title="Refresh goals"><RefreshCw className="size-4"/></Button></>}/>
    <FilterToolbar label="Filter goals" layout="search-two"><Input label="Search goals" placeholder="Search goals" value={search} onClear={()=>{setSearch("");setPage(0);}} onChange={e=>{setSearch(e.target.value);setPage(0);}}/><Select label="Account" value={accountFilter} onValueChange={selectedValue=>{setAccountFilter(selectedValue);setPage(0);}}><option value="all">All accounts</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</Select><Select label="Status" value={statusFilter} onValueChange={selectedValue=>{setStatusFilter(selectedValue);setPage(0);}}><option value="all">All statuses</option><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option></Select></FilterToolbar>
    {loading?<Card><LoadingState/></Card>:filtered.length===0?<EmptyState title={goals.length?"No matching goals":"Start with your first savings goal"} description={goals.length?"Try adjusting your search or filters.":"Choose an account, set a target amount, and track your progress as you save."} icon={<PiggyBank className="size-6"/>} action={!goals.length&&accounts.some(a=>!a.is_archived)?<Button onClick={openCreate}>Create your first goal</Button>:undefined}/>:<RecordGrid layout="progress">{paginated.map(goal=>{const account=accountById.get(goal.account_id),target=Number(goal.target_amount),current=currentTotal(goal),percent=Math.min(100,target>0?current/target*100:0),remaining=Math.max(0,sumCurrencyAmounts([target,-current],account?.currency??"PHP")),history=contributionsByGoal.get(goal.id)??[];return <FinancialProgressCard key={goal.id} title={goal.name} description={(account?.name??"Unknown account")+(goal.target_date?" · Target "+dateLabel(goal.target_date):"")} icon={<PiggyBank className="size-5"/>} status={<StatusBadge tone={goal.status==="active"||goal.status==="completed"?"success":"neutral"}><span className="capitalize">{goal.status}</span></StatusBadge>} actions={<ActionMenu label={"Actions for "+goal.name}><ActionMenuItem onClick={()=>{openEdit(goal);}}><Pencil className="size-4"/>Edit goal</ActionMenuItem>{goal.status!=="active"&&<ActionMenuItem onClick={()=>{void setStatus(goal,"active");}}>Resume goal</ActionMenuItem>}{goal.status==="active"&&<ActionMenuItem onClick={()=>{void setStatus(goal,"paused");}}>Pause goal</ActionMenuItem>}{goal.status!=="completed"&&<ActionMenuItem onClick={()=>{void setStatus(goal,"completed");}}>Mark completed</ActionMenuItem>}<ActionMenuItem danger onClick={()=>{setDeleteTarget(goal);}}><Trash2 className="size-4"/>Delete goal</ActionMenuItem></ActionMenu>} figureLabel="Saved so far" figure={<FinancialAmount amount={current} currency={account?.currency??"PHP"} tone="income"/>} detail={"Target "+money(target,account?.currency??"PHP")} progressLabel={goal.name+" savings progress"} progress={percent} progressTone={goal.status==="completed"?"success":"primary"} progressDetail={<><span>{percent.toFixed(0)}% saved</span><strong className="text-mm-text">{remaining===0?"Target reached":goal.status==="paused"?"Paused":money(remaining,account?.currency??"PHP")+" to go"}</strong></>} footer={<><Button variant="ghost" onClick={()=>{setHistoryGoal(goal);setHistoryPage(0);}}>History ({history.length})</Button>{goal.status==="active"?<Button disabled={saving} onClick={()=>{setContributionTarget(goal);setContributionAmount("");setContributionDate(localToday());setContributionNote("");}}>Add contribution</Button>:<span className="text-xs font-medium text-mm-muted">{goal.status==="completed"?"Goal completed":"Goal paused"}</span>}</>}><div className="flex min-w-0 flex-col gap-1 border-t border-mm-border pt-3"><p className="m-0 text-xs text-mm-muted">Latest contribution</p>{history.length?history.slice(0,1).map(item=><div key={item.id} className="min-w-0"><p className="mm-financial-figure m-0 text-sm font-medium">{money(item.amount,account?.currency??"PHP")}</p><p className="mt-1 mb-0 break-words text-xs text-mm-muted">{dateLabel(item.contributed_at)}{item.contributed_at>localToday()?" · Planned":""}{item.note?" · "+item.note:""}</p></div>):<p className="m-0 text-sm text-mm-muted">No contributions recorded</p>}</div>
    </FinancialProgressCard>;})}</RecordGrid>}
    {!loading&&filtered.length>pageSize&&<Pagination label="goals pagination" count={filtered.length} page={currentPage} rowsPerPage={pageSize} options={[pageSize]} onPageChange={setPage}/>}
    {historyGoal&&<Modal titleId="mm-goal-history" wide busy={saving} onClose={()=>setHistoryGoal(null)} structured><div className={dialogContentClass}><DialogHeader id="mm-goal-history" title={<>{historyGoal.name} — contribution history</>}/><DialogBody className="flex flex-col gap-4">{error&&<Alert tone="error">{error}</Alert>}{fullHistory.length===0?<Alert>No contributions have been recorded yet.</Alert>:<><DataTable columns={[{id:"date",header:"Date"},{id:"amount",header:"Amount",align:"end"},{id:"note",header:"Note"},{id:"actions",header:"Action",align:"end"}]} className="max-h-[360px]" footer={<Pagination embedded count={fullHistory.length} page={displayedHistoryPage} rowsPerPage={10} onPageChange={setHistoryPage}/>}>{fullHistory.slice(displayedHistoryPage*10,displayedHistoryPage*10+10).map(item=><tr key={item.id}><td className="whitespace-nowrap">{dateLabel(item.contributed_at)}</td><td className="text-right whitespace-nowrap tabular-nums">{money(item.amount,accountById.get(historyGoal.account_id)?.currency??"PHP")}</td><td className="break-words">{item.note||"—"}</td><td className="text-right"><Button variant="danger" disabled={saving} onClick={()=>{setError("");setContributionDelete({goalId:historyGoal.id,id:item.id});}}>Remove</Button></td></tr>)}</DataTable></>}</DialogBody><DialogFooter><Button onClick={()=>setHistoryGoal(null)} disabled={saving}>Close</Button></DialogFooter></div></Modal>}
    {contributionTarget&&<FormDialog title={<>Add savings contribution</>} description={<>{contributionTarget.name} · This records an expense against the linked account.</>} busy={saving} size="standard" onClose={()=>setContributionTarget(null)} onSubmit={e=>{e.preventDefault();void addContribution();}} actions={<><FormCancelButton disabled={saving}/><Button type="submit" busy={saving} disabled={!contributionAmount||Number(contributionAmount)<=0}>Record contribution</Button></>}>
    <Input label="Amount" type="number" min="0.01" step="any" required value={contributionAmount} onChange={e=>setContributionAmount(e.target.value)}/><Input label="Contribution date" type="date" required value={contributionDate} onValueChange={selectedValue=>setContributionDate(selectedValue)}/><label className="flex flex-col gap-1.5 text-sm font-medium">Note (optional)<textarea rows={2} className="mm-focus rounded-mm-control border border-solid border-mm-control-border bg-mm-surface p-3 font-sans text-sm text-mm-text" value={contributionNote} onChange={e=>setContributionNote(e.target.value)}/></label>{error&&<Alert tone="error">{error}</Alert>}
  </FormDialog>}
    {dialogOpen&&<GoalDialog accounts={accounts.filter(a=>!a.is_archived||a.id===editing?.account_id)} initial={form} saving={saving} error={error} onClose={()=>setDialogOpen(false)} onSave={saveGoal}/>}
    {contributionDelete&&<ConfirmDialog title="Remove contribution?" description="This removes the savings contribution and reverses its linked expense. Your account balance and reports will be updated." confirmLabel="Remove contribution" busy={saving} error={error} onCancel={()=>setContributionDelete(null)} onConfirm={()=>void deleteContribution(contributionDelete.goalId,contributionDelete.id)}/>}
    {deleteTarget&&<Modal titleId="mm-delete-goal-title" busy={saving} onClose={()=>setDeleteTarget(null)} structured><div className={dialogContentClass}><DialogHeader id="mm-delete-goal-title" title={<>Delete this savings goal?</>}/><DialogBody className="flex flex-col gap-4"><p className="m-0 text-sm leading-6 text-mm-muted">Pause or complete this goal to keep its history. Deleting removes the goal, contributions and linked expense entries, affecting balances and reports.</p><Alert tone="warning">{(contributionsByGoal.get(deleteTarget.id)??[]).length} contribution record(s) will be removed, including their linked expenses where present.</Alert></DialogBody><DialogFooter><Button variant="secondary" disabled={saving} onClick={()=>setDeleteTarget(null)}>Cancel</Button><Button variant="danger" busy={saving} onClick={()=>void deleteGoal()}>Delete</Button></DialogFooter></div></Modal>}
  </div>;
}
