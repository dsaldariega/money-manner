"use client";
import {DialogHeader,DialogBody,DialogFooter,dialogContentClass} from "@/components/ui/dialog-parts";
import {FormDialog,FormCancelButton} from "@/components/patterns/form-dialog";
import {StatusBadge} from "@/components/ui/status-badge";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Modal } from "@/components/ui/modal";
import { Alert } from "@/components/ui/alert";
import { Pagination } from "@/components/ui/pagination";
import { ActionMenu,ActionMenuItem } from "@/components/ui/action-menu";
import { LoadingState } from "@/components/ui/loading-state";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

import {budgetWindow,budgetSpent} from "@/domain/budget";
import {formatCurrency,sumCurrencyAmounts} from "@/domain/currency";
import { saveLocalBudget, updateLocalBudget, removeLocalBudget } from "@/database";
import {invalidateWorkspaceQueries} from "@/database/read-cache";
import { listLocalAccounts, listLocalTransactions, listLocalBudgets } from "@/database/view-queries";
import { SuccessToast, useToastNotice } from "@/components/feedback/success-toast";

type Period = "weekly" | "monthly" | "yearly" | "custom";
type Account = {
  id: string;
  name: string;
  currency: string;
  is_archived: boolean;
};
type Budget = {
  id: string;
  user_id: string;
  account_id: string;
  name: string;
  category: string;
  amount: number;
  period: Period;
  start_date: string;
  end_date: string | null;
  created_at: string;
};
type Expense = {
  account_id: string;
  category: string | null;
  amount: number;
  transaction_date: string;
  transaction_type: string;
};
type BudgetForm = {
  account_id: string;
  name: string;
  category: string;
  amount: string;
  period: Period;
  start_date: string;
  end_date: string;
};

const categories = [
  "Food & dining",
  "Groceries",
  "Transportation",
  "Housing",
  "Bills & utilities",
  "Shopping",
  "Health",
  "Education",
  "Entertainment",
  "Travel",
  "Personal care",
  "Family",
  "Other expense",
  "Savings",
];
const today = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
const emptyForm = (): BudgetForm => ({
  account_id: "",
  name: "",
  category: "Food & dining",
  amount: "",
  period: "monthly",
  start_date: today(),
  end_date: "",
});
const parseDate = (value: string) => {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const money=formatCurrency;
function dateLabel(value: string) {
  return parseDate(value).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
function periodLabel(period: Period) {
  return {
    weekly: "Weekly",
    monthly: "Monthly",
    yearly: "Yearly",
    custom: "Custom dates",
  }[period];
}


function BudgetDialog({
  accounts,
  initial,
  saving, error, onClose,
  onSave,
}: {
  accounts: Account[];
  initial: BudgetForm;
  saving: boolean; error?:string;
  onClose: () => void;
  onSave: (value: BudgetForm) => void;
}) {
  const [form, setForm] = useState(initial);
  const [formError, setFormError] = useState("");
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(form.amount);
    if (!form.account_id)
      return setFormError("Choose an account for this budget.");
    if (!form.name.trim()) return setFormError("Enter a budget name.");
    if (!Number.isFinite(amount) || amount <= 0)
      return setFormError("Enter an amount greater than zero.");
    if (!form.start_date) return setFormError("Choose a start date.");
    if (form.period === "custom" && !form.end_date)
      return setFormError("Choose an end date for a custom budget.");
    if (form.end_date && form.end_date < form.start_date)
      return setFormError("The end date cannot be before the start date.");
    onSave({ ...form, name: form.name.trim(), amount: String(amount) });
  }

  return <FormDialog title={<>{initial.name?"Edit budget":"Create a budget"}</>} description={<>Set a spending limit for a category and track expenses from the selected account.</>} busy={saving} size="wide" onClose={onClose} onSubmit={submit} actions={<><FormCancelButton disabled={saving}/><Button type="submit" busy={saving}>Save budget</Button></>}>
    <Input label="Budget name" placeholder="e.g. Monthly groceries" value={form.name} onChange={e=>setForm(v=>({...v,name:e.target.value}))} required maxLength={100}/>
    <Select label="Account" value={form.account_id} onValueChange={selectedValue=>setForm(v=>({...v,account_id:selectedValue}))} required><option value="">Choose account</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</Select>
    <Select label="Expense category" value={form.category} onValueChange={selectedValue=>setForm(v=>({...v,category:selectedValue}))}>{!categories.includes(form.category)&&<option value={form.category}>{form.category}</option>}{categories.map(c=><option key={c} value={c}>{c}</option>)}</Select>
    <Input label="Budget amount" type="number" value={form.amount} onChange={e=>setForm(v=>({...v,amount:e.target.value}))} required min="0.01" step="any"/>
    <Select label="Budget period" value={form.period} onValueChange={selectedValue=>setForm(v=>({...v,period:selectedValue as Period,end_date:selectedValue==="custom"?v.end_date:""}))}><option value="weekly">Weekly (repeats every 7 days)</option><option value="monthly">Monthly (repeats monthly)</option><option value="yearly">Yearly (repeats annually)</option><option value="custom">Custom date range</option></Select>
    <div className="grid gap-4 @lg:grid-cols-2"><Input label="Start date" type="date" required value={form.start_date} onValueChange={selectedValue=>setForm(v=>({...v,start_date:selectedValue}))}/><Input label={form.period==="custom"?"End date":"End date (optional)"} type="date" required={form.period==="custom"} value={form.end_date} onValueChange={selectedValue=>setForm(v=>({...v,end_date:selectedValue}))} hint={form.period!=="custom"?"Optional expiry date for this budget":undefined}/></div>
    {(error||formError)&&<Alert tone="error">{error||formError}</Alert>}
  </FormDialog>;
}
export function BudgetsView() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [form, setForm] = useState<BudgetForm>(emptyForm());
  const [deleteTarget, setDeleteTarget] = useState<Budget | null>(null);
  const [search, setSearch] = useState("");
  const [page,setPage]=useState(0);
  const pageSize=12;
  const [accountFilter, setAccountFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState("all");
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
      const [localAccounts, localTransactions, localBudgets] = await Promise.all([
        listLocalAccounts(), listLocalTransactions(), listLocalBudgets(),
      ]);
      if (signal.aborted) return;
      setAccounts(localAccounts as Account[]);
      setBudgets(localBudgets.map(row => ({ ...row, created_at: row.createdAt })) as Budget[]);
      setError("");
      setExpenses(localTransactions
        .filter(row => row.transaction_type === "expense")
        .map(row => ({
          account_id: row.account_id, category: row.category, amount: row.amount,
          transaction_date: row.transaction_date, transaction_type: row.transaction_type,
        })));
    } catch (cause) {
      if (!signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load budgets.");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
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
    setForm({
      ...emptyForm(),
      account_id: accounts.find((a) => !a.is_archived)?.id ?? "",
    });
    setDialogOpen(true);
  }
  function openEdit(budget: Budget) {
    setEditing(budget);
    setForm({
      account_id: budget.account_id,
      name: budget.name,
      category: budget.category,
      amount: String(budget.amount),
      period: budget.period,
      start_date: budget.start_date,
      end_date: budget.end_date ?? "",
    });
    setDialogOpen(true);
  }
  async function saveBudget(value: BudgetForm) {
    setSaving(true);
    setError("");
    setNotice("");
    const payload = {
      account_id: value.account_id,
      name: value.name,
      category: value.category,
      amount: Number(value.amount),
      period: value.period,
      start_date: value.start_date,
      end_date: value.end_date || null,
    };
    try {
      if (editing) await updateLocalBudget(editing.id, payload);
      else await saveLocalBudget({ ...payload, user_id: "local" });
      setDialogOpen(false);
      setNotice(editing ? "Budget updated." : "Budget created.", editing ? "update" : "success");
      await loadData();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save budget.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteBudget() {
    if (!deleteTarget) return;
    setSaving(true);
    setError("");
    try {
      await removeLocalBudget(deleteTarget.id);
      setDeleteTarget(null);
      setNotice("Budget deleted.", "delete");
      await loadData();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to delete budget.",
      );
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  }

  const accountById = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts],
  );
  const rows = budgets.map((budget) => {
    const window=budgetWindow(budget,today());
    const account=accountById.get(budget.account_id);
    const spent=budgetSpent(budget,window,expenses,account?.currency??"PHP");
    return {
      budget,
      window,
      spent,
      account,
      remaining: sumCurrencyAmounts([Number(budget.amount),-spent],account?.currency??"PHP"),
      progress: Math.min(100, (spent / Number(budget.amount)) * 100),
    };
  });
  const filtered = rows.filter(
    (row) =>
      (accountFilter === "all" || row.budget.account_id === accountFilter) &&
      (periodFilter === "all" || row.budget.period === periodFilter) &&
      (!search ||
        [row.budget.name, row.budget.category, row.account?.name]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase())),
  );
  const activeRows = rows.filter((r) => r.window.state === "active");
  const totals = new Map<string, { budget: number; spent: number }>();
  activeRows.forEach((r) => {
    const currency = r.account?.currency ?? "PHP";
    const item = totals.get(currency) ?? { budget: 0, spent: 0 };
    item.budget=sumCurrencyAmounts([item.budget,Number(r.budget.amount)],currency);
    item.spent=sumCurrencyAmounts([item.spent,r.spent],currency);
    totals.set(currency, item);
  });
  const totalLabels =
    Array.from(
      totals,
      ([currency, item]) =>
        `${money(item.spent, currency)} / ${money(item.budget, currency)}`,
    ).join(" · ") || "—";


  const currentPage=Math.min(page,Math.max(0,Math.ceil(filtered.length/pageSize)-1));
  const paginated=filtered.slice(currentPage*pageSize,(currentPage+1)*pageSize);
  return <div className="flex w-full min-w-0 max-w-full flex-col gap-mm-section @3xl:gap-mm-section-wide">
    <PageHeader title="Budgets" description="Give every spending category a limit, and keep an eye on your progress." actions={<Button onClick={openCreate} disabled={accounts.every(a=>a.is_archived)}><Plus className="size-4"/>Create budget</Button>}/>
    {error&&<Alert tone="error" onClose={()=>setError("")}>{error}</Alert>}<SuccessToast message={notice} type={noticeType} onClose={()=>setNotice("")}/>
    {accounts.every(a=>a.is_archived)&&!loading&&<Alert><div className="flex flex-wrap items-center justify-between gap-2">Add an active account before creating a budget.<Button variant="ghost" onClick={()=>router.push("/accounts")}>Go to accounts</Button></div></Alert>}
    <SummaryGrid><MetricCard title="Active budget limits" values={[activeRows.length]} layout="inline" icon={<PiggyBank className="size-5"/>}/><MetricCard title="Spent / limits across active budgets" values={totalLabels.split(" · ")} detail="Separate currencies · active budget windows" layout="inline"/></SummaryGrid>
    <SectionHeader title="Your budgets" description={filtered.length+" "+(filtered.length===1?"budget":"budgets")} actions={<>{!(accountFilter==="all"&&periodFilter==="all")&&<Button variant="ghost" iconOnly aria-label="Reset all filters" title="Reset all filters" onClick={()=>{setSearch("");setAccountFilter("all");setPeriodFilter("all");setPage(0);}}><FilterX aria-hidden="true" className="size-4"/></Button>}<Button variant="ghost" busy={loading} iconOnly aria-label="Refresh budgets" title="Refresh budgets" onClick={()=>{invalidateWorkspaceQueries();void loadData();}}><RefreshCw className="size-4"/></Button></>}/>
    <FilterToolbar label="Filter budgets" layout="search-two"><Input label="Search budgets" value={search} onClear={()=>{setSearch("");setPage(0);}} placeholder="Search budgets" onChange={e=>{setSearch(e.target.value);setPage(0);}}/><Select label="Account" value={accountFilter} onValueChange={selectedValue=>{setAccountFilter(selectedValue);setPage(0);}}><option value="all">All accounts</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</Select><Select label="Period" value={periodFilter} onValueChange={selectedValue=>{setPeriodFilter(selectedValue);setPage(0);}}><option value="all">All periods</option>{(["weekly","monthly","yearly","custom"] as Period[]).map(p=><option key={p} value={p}>{periodLabel(p)}</option>)}</Select></FilterToolbar>
    {loading?<Card><LoadingState/></Card>:filtered.length===0?<EmptyState title={budgets.length?"No matching budgets":"Start with a spending plan"} description={budgets.length?"Try adjusting your filters.":"Create a budget for a category, choose an account, and MoneyManner will track matching expenses automatically."} icon={<PiggyBank className="size-6"/>} action={!budgets.length&&!accounts.every(a=>a.is_archived)?<Button onClick={openCreate}>Create your first budget</Button>:undefined}/>:<RecordGrid layout="progress">{paginated.map(({budget,window,spent,account,remaining,progress})=><FinancialProgressCard key={budget.id} title={budget.name} description={budget.category+" · "+(account?.name??"Unknown account")+" · "+periodLabel(budget.period)} icon={<PiggyBank className="size-5"/>} status={<StatusBadge tone={window.state==="upcoming"?"info":window.state==="ended"?"neutral":"success"}>{window.state==="active"?"Active":window.state==="upcoming"?"Not started":"Completed period"}</StatusBadge>} actions={<ActionMenu label={"Actions for "+budget.name}><ActionMenuItem onClick={()=>{openEdit(budget);}}><Pencil className="size-4"/>Edit budget</ActionMenuItem><ActionMenuItem danger onClick={()=>{setDeleteTarget(budget);}}><Trash2 className="size-4"/>Delete budget</ActionMenuItem></ActionMenu>} figureLabel={window.state==="active"?(remaining<0?"Over budget":"Remaining allowance"):window.state==="upcoming"?"Budget limit":"Spent in period"} figure={<FinancialAmount amount={window.state==="active"?Math.abs(remaining):window.state==="upcoming"?Number(budget.amount):spent} currency={account?.currency??"PHP"} tone={window.state==="active"&&remaining<0?"expense":"neutral"}/>} detail={money(spent,account?.currency??"PHP")+" spent of "+money(Number(budget.amount),account?.currency??"PHP")} progressLabel={budget.name+" spending progress"} progress={window.state==="upcoming"?0:progress} progressTone={spent>Number(budget.amount)?"error":progress>=80?"warning":"primary"} progressDetail={<><strong className="text-mm-text">{window.state==="upcoming"?"0% used":(Number(budget.amount)>0?spent/Number(budget.amount)*100:0).toFixed(0)+"% used"}</strong>{window.state!=="upcoming"&&(remaining<=0||progress>=80)&&<StatusBadge tone={remaining<0?"danger":"warning"}>{remaining<0?"Over budget":remaining===0?"Limit reached":"Near limit"}</StatusBadge>}</>} footer={<span className="text-xs text-mm-muted">{window.state==="upcoming"?"Begins "+dateLabel(window.start):window.state==="ended"?"Ended "+dateLabel(window.end):dateLabel(window.start)+" – "+dateLabel(window.end)}</span>}/>)}</RecordGrid>}
    {!loading&&filtered.length>pageSize&&<Pagination label="budgets pagination" count={filtered.length} page={currentPage} rowsPerPage={pageSize} options={[pageSize]} onPageChange={setPage}/>}
    {dialogOpen&&<BudgetDialog accounts={accounts.filter(a=>!a.is_archived||a.id===editing?.account_id)} initial={form} saving={saving} error={error} onClose={()=>setDialogOpen(false)} onSave={saveBudget}/>}
    {deleteTarget&&<Modal titleId="mm-delete-budget-title" busy={saving} onClose={()=>setDeleteTarget(null)} structured><div className={dialogContentClass}><DialogHeader id="mm-delete-budget-title" title={<>Delete this budget?</>}/><DialogBody className="flex flex-col gap-4"><p className="m-0 text-sm text-mm-muted">This removes the budget limit. Your transactions will not be affected.</p></DialogBody><DialogFooter><Button variant="secondary" disabled={saving} onClick={()=>setDeleteTarget(null)}>Cancel</Button><Button variant="danger" busy={saving} onClick={()=>void deleteBudget()}>Delete</Button></DialogFooter></div></Modal>}
  </div>;
}
