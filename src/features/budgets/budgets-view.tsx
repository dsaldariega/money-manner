"use client";
import { useCallback,useEffect,useMemo,useState,useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus,PiggyBank,RefreshCw,Pencil,Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cx } from "@/components/ui/classes";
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

import {budgetWindow,budgetSpent} from "@/domain/budget";
import {formatCurrency,sumCurrencyAmounts} from "@/domain/currency";
import { saveLocalBudget, updateLocalBudget, removeLocalBudget } from "@/database";
import {invalidateWorkspaceQueries} from "@/database/read-cache";
import { listLocalAccounts, listLocalTransactions, listLocalBudgets } from "@/database/view-queries";
import { SuccessToast } from "@/components/feedback/success-toast";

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
  saving,
  onClose,
  onSave,
}: {
  accounts: Account[];
  initial: BudgetForm;
  saving: boolean;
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

  return <Modal titleId="mm-budget-title" busy={saving} onClose={onClose}><form onSubmit={submit} className="flex flex-col gap-4 p-5 sm:p-6"><h2 id="mm-budget-title" className="m-0 text-xl font-bold">{initial.name?"Edit budget":"Create a budget"}</h2><p className="m-0 text-sm text-mm-muted">Set a spending limit for a category and track expenses from the selected account.</p>
    <Input label="Budget name" placeholder="e.g. Monthly groceries" value={form.name} onChange={e=>setForm(v=>({...v,name:e.target.value}))} required maxLength={100}/>
    <Select label="Account" value={form.account_id} onValueChange={selectedValue=>setForm(v=>({...v,account_id:selectedValue}))} required><option value="">Choose account</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name} · {a.currency}</option>)}</Select>
    <Select label="Expense category" value={form.category} onValueChange={selectedValue=>setForm(v=>({...v,category:selectedValue}))}>{!categories.includes(form.category)&&<option value={form.category}>{form.category}</option>}{categories.map(c=><option key={c} value={c}>{c}</option>)}</Select>
    <Input label="Budget amount" type="number" value={form.amount} onChange={e=>setForm(v=>({...v,amount:e.target.value}))} required min="0.01" step="any"/>
    <Select label="Budget period" value={form.period} onValueChange={selectedValue=>setForm(v=>({...v,period:selectedValue as Period,end_date:selectedValue==="custom"?v.end_date:""}))}><option value="weekly">Weekly (repeats every 7 days)</option><option value="monthly">Monthly (repeats monthly)</option><option value="yearly">Yearly (repeats annually)</option><option value="custom">Custom date range</option></Select>
    <div className="grid gap-4 @lg:grid-cols-2"><Input label="Start date" type="date" required value={form.start_date} onValueChange={selectedValue=>setForm(v=>({...v,start_date:selectedValue}))}/><Input label={form.period==="custom"?"End date":"End date (optional)"} type="date" required={form.period==="custom"} value={form.end_date} onValueChange={selectedValue=>setForm(v=>({...v,end_date:selectedValue}))} hint={form.period!=="custom"?"Optional expiry date for this budget":undefined}/></div>
    {formError&&<Alert tone="error">{formError}</Alert>}<div className="mm-dialog-actions flex flex-wrap justify-end gap-2"><Button variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button><Button type="submit" busy={saving}>Save budget</Button></div>
  </form></Modal>;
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
  const [accountFilter, setAccountFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState("all");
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
      setNotice(editing ? "Budget updated." : "Budget created.");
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
      setNotice("Budget deleted.");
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


  return <div className="flex min-w-0 flex-col gap-6 @3xl:gap-8">
    <PageHeader title="Budgets" description="Give every spending category a limit, and keep an eye on your progress." actions={<Button onClick={openCreate} disabled={accounts.every(a=>a.is_archived)}><Plus className="size-4"/>Create budget</Button>}/>
    {error&&<Alert tone="error" onClose={()=>setError("")}>{error}</Alert>}<SuccessToast message={notice} onClose={()=>setNotice("")}/>
    {accounts.every(a=>a.is_archived)&&!loading&&<Alert><div className="flex flex-wrap items-center justify-between gap-2">Add an active account before creating a budget.<Button variant="ghost" onClick={()=>router.push("/accounts")}>Go to accounts</Button></div></Alert>}
    <div className="grid gap-4 @lg:grid-cols-2">{[["Active budget limits",activeRows.length],["Spent / budget limits this period",totalLabels]].map(([label,value])=><Card key={label}><p className="m-0 text-xs text-mm-muted">{label}</p><p className="mt-1 mb-0 break-words text-mm-figure font-bold tracking-tight tabular-nums">{value}</p></Card>)}</div>
    <div><h2 className="m-0 text-xl font-semibold tracking-tight">Your budgets</h2><p className="mt-1 mb-0 text-sm text-mm-muted">{filtered.length} {filtered.length===1?"budget":"budgets"}</p></div>
    <div className="mm-filter-bar grid items-end gap-3 @lg:grid-cols-2 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,160px)_minmax(0,150px)_auto]"><Input label="Search budgets" value={search} placeholder="Search budgets" onChange={e=>setSearch(e.target.value)}/><Select label="Account" value={accountFilter} onValueChange={selectedValue=>setAccountFilter(selectedValue)}><option value="all">All accounts</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</Select><Select label="Period" value={periodFilter} onValueChange={selectedValue=>setPeriodFilter(selectedValue)}><option value="all">All periods</option>{(["weekly","monthly","yearly","custom"] as Period[]).map(p=><option key={p} value={p}>{periodLabel(p)}</option>)}</Select><Button variant="ghost" busy={loading} iconOnly aria-label="Refresh budgets" onClick={()=>{invalidateWorkspaceQueries();void loadData();}}><RefreshCw className="size-4"/></Button></div>
    {loading?<Card><LoadingState/></Card>:filtered.length===0?<EmptyState title={budgets.length?"No matching budgets":"Start with a spending plan"} description={budgets.length?"Try adjusting your filters.":"Create a budget for a category, choose an account, and MoneyManner will track matching expenses automatically."} icon={<PiggyBank className="size-6"/>} action={!budgets.length&&!accounts.every(a=>a.is_archived)?<Button onClick={openCreate}>Create your first budget</Button>:undefined}/>:<div className="grid gap-4 @3xl:grid-cols-2">{filtered.map(({budget,window,spent,account,remaining,progress})=><Card key={budget.id} className="flex flex-col gap-3"><div className="flex items-start gap-3"><div className="grid size-11 shrink-0 place-items-center rounded-mm-control bg-mm-hover text-mm-primary"><PiggyBank className="size-5"/></div><div className="min-w-0 flex-1"><h3 className="m-0 break-words text-lg font-semibold tracking-tight">{budget.name}</h3><p className="mt-1 mb-0 text-sm text-mm-muted">{budget.category} · {account?.name??"Unknown account"}</p></div><ActionMenu label={"Actions for "+budget.name}>{close=><><ActionMenuItem onClick={()=>{close();openEdit(budget);}}><Pencil className="size-4"/>Edit budget</ActionMenuItem><ActionMenuItem danger onClick={()=>{close();setDeleteTarget(budget);}}><Trash2 className="size-4"/>Delete budget</ActionMenuItem></>}</ActionMenu></div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-mm-muted"><span>{window.state==="upcoming"?"Starts":window.state==="ended"?"Ended":"Spent this period"}</span><span className="rounded-full border border-solid border-mm-border px-2 py-1">{periodLabel(budget.period)}</span></div><div className="rounded-mm-control bg-mm-hover p-3"><p className="m-0 text-xs text-mm-muted">{window.state==="active"?(remaining<0?"Over budget":"Remaining this period"):window.state==="upcoming"?"Budget limit":"Spent in period"}</p><p className={cx("mm-financial-figure mt-1 mb-0 text-mm-figure font-semibold",window.state==="active"&&remaining<0&&"text-mm-expense-text")}>{money(window.state==="active"?Math.abs(remaining):window.state==="upcoming"?Number(budget.amount):spent,account?.currency??"PHP")}</p><p className="mt-2 mb-0 text-sm text-mm-muted">{money(spent,account?.currency??"PHP")} spent of {money(Number(budget.amount),account?.currency??"PHP")}</p></div><Progress label={budget.name+" spending progress"} value={window.state==="upcoming"?0:progress} tone={spent>Number(budget.amount)?"error":progress>=80?"warning":"primary"}/><div className="flex flex-wrap justify-between gap-2 text-sm"><span className="text-xs text-mm-muted">{window.state==="upcoming"?"Begins "+dateLabel(window.start):window.state==="ended"?"Ended "+dateLabel(window.end):dateLabel(window.start)+" – "+dateLabel(window.end)}</span><strong className={remaining<0?"text-mm-danger-text":"text-mm-text"}>{window.state==="active"?remaining>=0?money(remaining,account?.currency??"PHP")+" left":money(Math.abs(remaining),account?.currency??"PHP")+" over":window.state==="upcoming"?"Not started":"Completed period"}</strong></div></Card>)}</div>}
    {dialogOpen&&<BudgetDialog accounts={accounts.filter(a=>!a.is_archived||a.id===editing?.account_id)} initial={form} saving={saving} onClose={()=>setDialogOpen(false)} onSave={saveBudget}/>}
    {deleteTarget&&<Modal titleId="mm-delete-budget-title" busy={saving} onClose={()=>setDeleteTarget(null)}><div className="flex flex-col gap-4 p-5 sm:p-6"><h2 id="mm-delete-budget-title" className="m-0 text-xl font-bold">Delete this budget?</h2><p className="m-0 text-sm text-mm-muted">This removes the budget limit. Your transactions will not be affected.</p><div className="flex justify-end gap-2"><Button variant="secondary" disabled={saving} onClick={()=>setDeleteTarget(null)}>Cancel</Button><Button variant="danger" busy={saving} onClick={()=>void deleteBudget()}>Delete</Button></div></div></Modal>}
  </div>;
}
