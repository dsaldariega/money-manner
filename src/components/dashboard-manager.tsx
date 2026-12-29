"use client";
import { useCallback,useEffect,useMemo,useRef,useState,type ReactNode } from "react";
import Link from "next/link";
import { Wallet,ArrowDown,ArrowUp,PiggyBank,RefreshCw,ArrowLeftRight,CalendarClock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Alert } from "@/components/ui/alert";
import { LoadingState } from "@/components/ui/loading-state";
import { Progress } from "@/components/ui/progress";
import { cx } from "@/components/ui/classes";
import { getLocalDatabase, listLocalAccounts, listLocalTransactions, listLocalBudgets, listLocalGoals, listLocalGoalContributions, listLocalSubscriptions } from "@/database";
import { calculateGoalSavedAmount } from "@/domain/goal";

type Account = {
  id: string;
  name: string;
  currency: string;
  opening_balance: number;
  is_archived: boolean;
  account_type: string;
};
type Transaction = {
  id: string;
  account_id: string;
  transaction_type: "income" | "expense" | "transfer";
  amount: number;
  category: string | null;
  description: string | null;
  transaction_date: string;
  transfer_direction: "in" | "out" | null;
};
type Budget = {
  id: string;
  account_id: string;
  name: string;
  category: string;
  amount: number;
  period: "weekly" | "monthly" | "yearly" | "custom";
  start_date: string;
  end_date: string | null;
};
type Goal = {
  id: string;
  account_id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  status: "active" | "paused" | "completed";
};
type Subscription = {
  id: string;
  account_id: string;
  name: string;
  amount: number;
  billing_frequency: "weekly" | "monthly" | "quarterly" | "yearly";
  next_billing_date: string;
  is_active: boolean;
};
type Period = "month" | "lastMonth" | "90days" | "year";

const periodOptions: { value: Period; label: string }[] = [
  { value: "month", label: "This month" },
  { value: "lastMonth", label: "Last month" },
  { value: "90days", label: "Last 90 days" },
  { value: "year", label: "This year" },
];

function dateOnly(date: Date) {
  return new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
}
function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}
function getRange(period: Period, now: Date) {
  const today = dateOnly(now);
  let start: Date;
  let end = today;
  if (period === "lastMonth") {
    start = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1),
    );
    end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0));
  } else if (period === "90days") {
    start = new Date(today);
    start.setUTCDate(start.getUTCDate() - 89);
  } else if (period === "year") {
    start = new Date(Date.UTC(today.getUTCFullYear(), 0, 1));
  } else {
    start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  }
  return { start: isoDate(start), end: isoDate(end) };
}
function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return (
      currency +
      " " +
      value.toLocaleString("en-PH", { maximumFractionDigits: 2 })
    );
  }
}
function shortDate(value: string) {
  const date = new Date(value + "T12:00:00");
  return date.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
function shiftMonths(date: Date, amount: number) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + amount;
  const targetFirst = new Date(Date.UTC(year, month, 1));
  const lastDay = new Date(
    Date.UTC(targetFirst.getUTCFullYear(), targetFirst.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return new Date(
    Date.UTC(
      targetFirst.getUTCFullYear(),
      targetFirst.getUTCMonth(),
      Math.min(date.getUTCDate(), lastDay),
    ),
  );
}
function budgetWindow(budget: Budget, today: Date) {
  const start = new Date(budget.start_date + "T00:00:00Z");
  const current = dateOnly(today);
  const expiry = budget.end_date
    ? new Date(budget.end_date + "T00:00:00Z")
    : null;
  if (current < start || (expiry && current > expiry)) return null;
  if (budget.period === "custom")
    return {
      start: budget.start_date,
      end: budget.end_date ?? isoDate(current),
    };
  let cycleStart: Date;
  let cycleEnd: Date;
  if (budget.period === "weekly") {
    const days = Math.floor((current.getTime() - start.getTime()) / 86400000);
    cycleStart = new Date(start);
    cycleStart.setUTCDate(cycleStart.getUTCDate() + Math.floor(days / 7) * 7);
    cycleEnd = new Date(cycleStart);
    cycleEnd.setUTCDate(cycleEnd.getUTCDate() + 6);
  } else {
    const monthsPerCycle = budget.period === "yearly" ? 12 : 1;
    const monthDiff =
      (current.getUTCFullYear() - start.getUTCFullYear()) * 12 +
      current.getUTCMonth() -
      start.getUTCMonth();
    const cycle = Math.floor(monthDiff / monthsPerCycle);
    cycleStart = shiftMonths(start, cycle * monthsPerCycle);
    cycleEnd = shiftMonths(start, (cycle + 1) * monthsPerCycle);
    cycleEnd.setUTCDate(cycleEnd.getUTCDate() - 1);
  }
  if (expiry && cycleEnd > expiry) cycleEnd = expiry;
  return { start: isoDate(cycleStart), end: isoDate(cycleEnd) };
}

const linkClass="mm-focus inline-flex min-h-[44px] items-center gap-2 rounded-mm-control px-3 py-2 text-sm font-semibold text-mm-primary hover:bg-mm-hover";
function SectionTitle({title,href}:{title:string;href:string}) {
 return <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="m-0 text-lg font-bold">{title}</h2><Link href={href} className={linkClass}>View all</Link></div>;
}
function EmptyState({title,detail,href,action}:{title:string;detail:string;href:string;action:string}) {
 return <div className="flex min-h-[160px] flex-col items-center justify-center gap-2 text-center"><h3 className="m-0 text-sm font-semibold">{title}</h3><p className="m-0 max-w-sm text-xs leading-5 text-mm-muted">{detail}</p><Link href={href} className={linkClass}>{action}</Link></div>;
}
function Metric({title,icon,values,detail}:{title:string;icon:ReactNode;values:string[];detail:string}) {
 return <Card className="flex min-w-0 flex-col gap-3"><div className="flex items-center justify-between gap-2"><span className="text-sm font-medium text-mm-muted">{title}</span><div aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-mm-control bg-mm-hover text-mm-primary">{icon}</div></div><div className="flex flex-col gap-1">{values.map((v,i)=><strong key={i} className="break-words text-xl tabular-nums">{v}</strong>)}</div><p className="mt-auto mb-0 text-xs leading-5 text-mm-muted">{detail}</p></Card>;
}
function CashFlowChart({rows,currency}:{rows:{label:string;income:number;expense:number}[];currency:string}) {
 const maximum=Math.max(1,...rows.flatMap(r=>[r.income,r.expense]));
 return <div className="flex flex-col gap-3"><div className="flex flex-wrap gap-4 text-xs text-mm-muted"><span className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-mm-income"/>Income</span><span className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-mm-expense"/>Expenses</span></div><div className="grid min-w-0 grid-cols-6 gap-2 sm:gap-4">{rows.map((row,i)=><div key={i} className="flex min-w-0 flex-col items-center gap-2"><div className="flex h-[180px] w-full items-end justify-center gap-1 border-b border-solid border-mm-border sm:h-[220px]" aria-label={row.label+": Income "+money(row.income,currency)+", expenses "+money(row.expense,currency)}>{([{value:row.income,tone:"income"},{value:row.expense,tone:"expense"}] as const).map(bar=><div key={bar.tone} title={bar.tone+": "+money(bar.value,currency)} className={cx("w-[35%] max-w-7 rounded-t-sm",bar.tone==="income"?"bg-mm-income":"bg-mm-expense")} style={{height:(bar.value/maximum*100)+"%"}}/>)}</div><span className="text-xs text-mm-muted">{row.label}</span></div>)}</div><details className="text-xs"><summary className="mm-focus cursor-pointer text-mm-muted">View chart values</summary><div className="mt-2 flex flex-col gap-1">{rows.map((row,i)=><div key={i} className="flex flex-wrap justify-between gap-2"><strong>{row.label}</strong><span>Income {money(row.income,currency)} · Expenses {money(row.expense,currency)}</span></div>)}</div></details></div>;
}
export function DashboardManager() {
  const [now, setNow] = useState<Date | null>(null);
  const [period, setPeriod] = useState<Period>("month");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [goalContributions, setGoalContributions] = useState<Array<{ goal_id: string; amount: number }>>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [defaultCurrency, setDefaultCurrency] = useState("PHP");
  const [currencyFilter, setCurrencyFilter] = useState("preferred");
  const loadSequence = useRef(0);

  const loadData = useCallback(async () => {
    const requestId = ++loadSequence.current;
    try {
      const [localAccounts, localTransactions, localBudgets, localGoals, localGoalContributions, localSubscriptions, currencySetting] = await Promise.all([
        listLocalAccounts(),
        listLocalTransactions(),
        listLocalBudgets(),
        listLocalGoals(),
        listLocalGoalContributions(),
        listLocalSubscriptions(),
        getLocalDatabase().settings.get("defaultCurrency"),
      ]);
      if (requestId !== loadSequence.current) return;
      setError("");
      setAccounts(localAccounts as Account[]);
      setTransactions(localTransactions as Transaction[]);
      setBudgets(localBudgets as Budget[]);
      setGoals(localGoals as Goal[]);
      setGoalContributions(localGoalContributions);
      setSubscriptions(localSubscriptions as Subscription[]);
      setDefaultCurrency(typeof currencySetting?.value === "string" ? currencySetting.value : "PHP");
      setNow(new Date());
    } catch (loadError) {
      if (requestId === loadSequence.current) setError(loadError instanceof Error ? loadError.message : "Unable to load dashboard data.");
    } finally {
      if (requestId === loadSequence.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void loadData(); });
    const handleDataChanged = () => void loadData();
    window.addEventListener("budgetnest:data-changed", handleDataChanged);
    return () => {
      active = false;
      loadSequence.current += 1;
      window.removeEventListener("budgetnest:data-changed", handleDataChanged);
    };
  }, [loadData]);

  const accountMap = useMemo(
    () => new Map(accounts.map((account) => [account.id, account])),
    [accounts],
  );
  const currencies = useMemo(
    () =>
      Array.from(
        new Set(accounts.filter((a) => !a.is_archived).map((a) => a.currency)),
      ).sort(),
    [accounts],
  );
  const selectedCurrency =
    currencyFilter === "preferred"
      ? currencies.includes(defaultCurrency)
        ? defaultCurrency
        : currencies.length === 1
          ? currencies[0]
          : "all"
      : currencyFilter === "all" || !currencies.includes(currencyFilter)
        ? "all"
        : currencyFilter;
  const activeAccounts = accounts.filter(
    (account) =>
      !account.is_archived &&
      (selectedCurrency === "all" || account.currency === selectedCurrency),
  );
  const balances = activeAccounts.map((account) => ({
    ...account,
    balance:
      Number(account.opening_balance) +
      transactions
        .filter((t) => t.account_id === account.id)
        .reduce((sum, t) => {
          if (
            t.transaction_type === "income" ||
            (t.transaction_type === "transfer" && t.transfer_direction === "in")
          )
            return sum + Number(t.amount);
          return sum - Number(t.amount);
        }, 0),
  }));
  const range = useMemo(() => now ? getRange(period, now) : null, [period, now]);
  const periodTransactions = useMemo(() => range
    ? transactions.filter(
        (t) =>
          t.transaction_date >= range.start &&
          t.transaction_date <= range.end &&
          t.transaction_type !== "transfer" &&
          (selectedCurrency === "all" ||
            accountMap.get(t.account_id)?.currency === selectedCurrency),
      )
    : [], [range, transactions, selectedCurrency, accountMap]);
  const income = periodTransactions
    .filter((t) => t.transaction_type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const expenses = periodTransactions
    .filter((t) => t.transaction_type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);
  const activeGoals = goals.filter(
    (goal) =>
      goal.status === "active" &&
      (selectedCurrency === "all" ||
        accountMap.get(goal.account_id)?.currency === selectedCurrency),
  );
  const incomeByCurrency = currencies
    .map((currency) => ({
      currency,
      amount: periodTransactions
        .filter(
          (t) =>
            t.transaction_type === "income" &&
            accountMap.get(t.account_id)?.currency === currency,
        )
        .reduce((sum, t) => sum + Number(t.amount), 0),
    }))
    .filter((item) => item.amount > 0);
  const expenseByCurrency = currencies
    .map((currency) => ({
      currency,
      amount: periodTransactions
        .filter(
          (t) =>
            t.transaction_type === "expense" &&
            accountMap.get(t.account_id)?.currency === currency,
        )
        .reduce((sum, t) => sum + Number(t.amount), 0),
    }))
    .filter((item) => item.amount > 0);
  const goalsByCurrency = currencies
    .map((currency) => ({
      currency,
      saved: activeGoals
        .filter(
          (goal) => accountMap.get(goal.account_id)?.currency === currency,
        )
        .reduce((sum, goal) => sum + calculateGoalSavedAmount(
          Number(goal.current_amount),
          goalContributions.filter(item => item.goal_id === goal.id),
        ), 0),
      target: activeGoals
        .filter(
          (goal) => accountMap.get(goal.account_id)?.currency === currency,
        )
        .reduce((sum, goal) => sum + Number(goal.target_amount), 0),
    }))
    .filter((item) => item.saved > 0 || item.target > 0);
  const balanceByCurrency = currencies
    .filter(
      (currency) => selectedCurrency === "all" || currency === selectedCurrency,
    )
    .map((currency) => ({
      currency,
      total: balances
        .filter((account) => account.currency === currency)
        .reduce((sum, account) => sum + account.balance, 0),
    }));
  const chartRows = useMemo(() => {
    if (!now) return [];
    return Array.from({ length: 6 }, (_, index) => {
      const month = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
      const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
      const rows = transactions.filter(
        (t) =>
          t.transaction_date.startsWith(key) &&
          t.transaction_type !== "transfer" &&
          (selectedCurrency === "all" ||
            accountMap.get(t.account_id)?.currency === selectedCurrency),
      );
      return {
        label: month.toLocaleDateString("en-PH", { month: "short" }),
        income: rows
          .filter((t) => t.transaction_type === "income")
          .reduce((sum, t) => sum + Number(t.amount), 0),
        expense: rows
          .filter((t) => t.transaction_type === "expense")
          .reduce((sum, t) => sum + Number(t.amount), 0),
      };
    });
  }, [now, transactions, selectedCurrency, accountMap]);
  const categoryRows = (() => {
    const totals = new Map<
      string,
      { name: string; amount: number; currency: string }
    >();
    periodTransactions
      .filter((t) => t.transaction_type === "expense")
      .forEach((t) => {
        const name = t.category?.trim() || "Uncategorized";
        const currency = accountMap.get(t.account_id)?.currency ?? "PHP";
        const key = `${currency}::${name}`;
        const current = totals.get(key) ?? { name, amount: 0, currency };
        current.amount += Number(t.amount);
        totals.set(key, current);
      });
    return Array.from(totals.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  })();
  const categoryTotalsByCurrency = new Map<string, number>();
  categoryRows.forEach((row) =>
    categoryTotalsByCurrency.set(
      row.currency,
      (categoryTotalsByCurrency.get(row.currency) ?? 0) + row.amount,
    ),
  );
  const budgetRows = budgets
    .filter(
      (b) =>
        selectedCurrency === "all" ||
        accountMap.get(b.account_id)?.currency === selectedCurrency,
    )
    .map((budget) => {
      const window = now ? budgetWindow(budget, now) : null;
      const spent = window
        ? transactions
            .filter(
              (t) =>
                t.account_id === budget.account_id &&
                t.transaction_type === "expense" &&
                t.category?.toLowerCase() === budget.category.toLowerCase() &&
                t.transaction_date >= window.start &&
                t.transaction_date <= window.end,
            )
            .reduce((sum, t) => sum + Number(t.amount), 0)
        : 0;
      return {
        ...budget,
        window,
        spent,
        currency: accountMap.get(budget.account_id)?.currency ?? "PHP",
      };
    })
    .filter((b) => b.window)
    .sort((a, b) => b.spent / Number(b.amount) - a.spent / Number(a.amount))
    .slice(0, 4);
  const upcomingSubscriptions = subscriptions
    .filter(
      (s) =>
        selectedCurrency === "all" ||
        accountMap.get(s.account_id)?.currency === selectedCurrency,
    )
    .slice(0, 5);
  const recentTransactions = transactions
    .filter(
      (t) =>
        selectedCurrency === "all" ||
        accountMap.get(t.account_id)?.currency === selectedCurrency,
    )
    .slice(0, 6);
  const dueSoonCount = now
    ? upcomingSubscriptions.filter((s) => {
        const days =
          (new Date(s.next_billing_date + "T00:00:00Z").getTime() -
            dateOnly(now).getTime()) /
          86400000;
        return days >= 0 && days <= 7;
      }).length
    : 0;


  const multiple=selectedCurrency==="all"&&currencies.length>1;
  const displayCurrency=selectedCurrency==="all"?(currencies[0]??defaultCurrency):selectedCurrency;
  const periodLabel=periodOptions.find(p=>p.value===period)?.label??"";
  const savedTotal=activeGoals.reduce((sum,g)=>sum+calculateGoalSavedAmount(Number(g.current_amount),goalContributions.filter(item=>item.goal_id===g.id)),0);
  const targetTotal=activeGoals.reduce((sum,g)=>sum+Number(g.target_amount),0);
  return <div className="flex min-w-0 flex-col gap-5">
    <Card className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"><div><p className="mt-0 mb-1 text-xs font-semibold tracking-wide text-mm-primary uppercase">Your financial overview</p><h1 className="m-0 text-2xl font-bold tracking-tight sm:text-3xl">Your money at a glance.</h1><p className="mt-2 mb-0 max-w-xl text-sm leading-6 text-mm-muted">A clear picture of what came in, what went out, and what you’re working toward.</p></div><div className="flex flex-wrap items-end gap-2"><Select label="Reporting period" value={period} onChange={event=>setPeriod(event.target.value as Period)}>{periodOptions.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</Select>{currencies.length>1&&<Select label="Currency" value={currencyFilter} onChange={event=>setCurrencyFilter(event.target.value)}><option value="preferred">Preferred ({defaultCurrency})</option><option value="all">All currencies</option>{currencies.map(currency=><option key={currency} value={currency}>{currency}</option>)}</Select>}<Link href="/transactions" className="mm-focus inline-flex min-h-[44px] items-center rounded-mm-control bg-mm-primary px-4 text-sm font-semibold text-mm-on-primary">Add transaction</Link><Button variant="secondary" busy={loading} aria-label="Refresh dashboard" onClick={()=>void loadData()}><RefreshCw className="size-4"/></Button></div></Card>
    {error&&<Alert tone="error">{error}</Alert>}
    {loading?<Card><LoadingState/></Card>:<>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric title="Current balance" icon={<Wallet className="size-5"/>} values={balanceByCurrency.length?balanceByCurrency.map(item=>money(item.total,item.currency)):[money(0,defaultCurrency)]} detail={activeAccounts.length+" active account(s) · based on all transactions"}/><Metric title="Income" icon={<ArrowDown className="size-5 text-mm-income"/>} values={multiple?incomeByCurrency.length?incomeByCurrency.map(item=>money(item.amount,item.currency)):["—"]:[money(income,displayCurrency)]} detail={periodLabel+" · "+periodTransactions.filter(t=>t.transaction_type==="income").length+" entries"}/><Metric title="Expenses" icon={<ArrowUp className="size-5 text-mm-expense"/>} values={multiple?expenseByCurrency.length?expenseByCurrency.map(item=>money(item.amount,item.currency)):["—"]:[money(expenses,displayCurrency)]} detail={periodLabel+" · "+periodTransactions.filter(t=>t.transaction_type==="expense").length+" entries"}/><Metric title="Active savings goals" icon={<PiggyBank className="size-5"/>} values={multiple?goalsByCurrency.length?goalsByCurrency.map(item=>money(item.saved,item.currency)+" / "+money(item.target,item.currency)):["—"]:[money(savedTotal,displayCurrency)+" / "+money(targetTotal,displayCurrency)]} detail={activeGoals.length+" active goal(s) · saved / target"}/></div>
      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card><h2 className="m-0 text-lg font-bold">Cash flow</h2><p className="mt-1 mb-4 text-xs text-mm-muted">Income vs expenses over the last six months</p>{multiple?<Alert>Choose a currency above to view cash flow without combining different currencies.</Alert>:chartRows.some(row=>row.income||row.expense)?<CashFlowChart rows={chartRows} currency={displayCurrency}/>:<EmptyState title="Your cash flow starts here" detail="Record income and expenses to see your monthly cash flow." href="/transactions" action="Add transaction"/>}</Card>
        <Card><SectionTitle title="Spending by category" href="/transactions"/>{categoryRows.length?<div className="flex flex-col gap-4">{categoryRows.map(row=><div key={row.currency+"::"+row.name} className="flex flex-col gap-1"><div className="flex flex-wrap justify-between gap-2 text-sm"><strong className="break-words">{row.name}</strong><span className="font-semibold tabular-nums">{money(row.amount,row.currency)}</span></div><Progress label={row.name+" spending"} value={row.amount/(categoryTotalsByCurrency.get(row.currency)||1)*100} tone="error"/></div>)}</div>:<EmptyState title="No spending yet" detail="Your expense categories will appear here." href="/transactions" action="Add expense"/>}</Card>
        <Card><SectionTitle title="Budget progress" href="/budgets"/>{budgetRows.length?<div className="flex flex-col gap-4">{budgetRows.map(budget=>{const percent=Number(budget.amount)>0?budget.spent/Number(budget.amount)*100:0;return <div key={budget.id} className="flex flex-col gap-1"><div className="flex flex-wrap justify-between gap-2 text-sm"><strong>{budget.name}</strong><span className="text-mm-muted">{percent.toFixed(0)}%</span></div><p className="m-0 text-xs text-mm-muted">{money(budget.spent,budget.currency)} spent of {money(Number(budget.amount),budget.currency)}</p><Progress label={budget.name+" budget progress"} value={percent} tone={percent>100?"error":percent>=80?"warning":"primary"}/></div>;})}</div>:<EmptyState title="No active budgets" detail="Create a budget to monitor your spending." href="/budgets" action="Create a budget"/>}</Card>
        <Card><SectionTitle title="Savings goals" href="/goals"/>{activeGoals.length?<div className="flex flex-col gap-4">{activeGoals.slice(0,4).map(goal=>{const currency=accountMap.get(goal.account_id)?.currency??"PHP",saved=calculateGoalSavedAmount(Number(goal.current_amount),goalContributions.filter(item=>item.goal_id===goal.id)),target=Number(goal.target_amount),percent=target>0?saved/target*100:0;return <div key={goal.id} className="flex flex-col gap-1"><div className="flex flex-wrap justify-between gap-2 text-sm"><strong>{goal.name}</strong><span className="text-mm-muted">{percent.toFixed(0)}%</span></div><p className="m-0 text-xs text-mm-muted">{money(saved,currency)} of {money(target,currency)}</p><Progress label={goal.name+" savings progress"} value={percent} tone="success"/></div>;})}</div>:<EmptyState title="No active goals" detail="Set a savings target and track your progress." href="/goals" action="Create a goal"/>}</Card>
        <Card><SectionTitle title="Recent transactions" href="/transactions"/>{recentTransactions.length?<div className="flex flex-col divide-y divide-solid divide-mm-border">{recentTransactions.map(t=>{const account=accountMap.get(t.account_id),isIncome=t.transaction_type==="income",isTransfer=t.transaction_type==="transfer",Icon=isTransfer?ArrowLeftRight:isIncome?ArrowDown:ArrowUp;return <div key={t.id} className="flex items-center gap-3 py-3"><div className={cx("grid size-10 shrink-0 place-items-center rounded-mm-control bg-mm-hover",isTransfer?"text-mm-primary":isIncome?"text-mm-income":"text-mm-expense")}><Icon className="size-5"/></div><div className="min-w-0 flex-1"><p className="m-0 break-words text-sm font-semibold">{t.description||t.category||(isTransfer?"Transfer":isIncome?"Income":"Expense")}</p><p className="mt-1 mb-0 text-xs text-mm-muted">{account?.name??"Account"} · {shortDate(t.transaction_date)}</p></div><strong className={cx("text-right text-sm tabular-nums",isTransfer?"text-mm-text":isIncome?"text-mm-income":"text-mm-danger-text")}>{isIncome||(isTransfer&&t.transfer_direction==="in")?"+":"−"}{money(Number(t.amount),account?.currency??"PHP")}</strong></div>;})}</div>:<EmptyState title="No transactions yet" detail="Your latest income, expenses, and transfers will appear here." href="/transactions" action="Add a transaction"/>}</Card>
        <Card><SectionTitle title="Upcoming subscriptions" href="/subscriptions"/>{upcomingSubscriptions.length?<div className="flex flex-col divide-y divide-solid divide-mm-border">{upcomingSubscriptions.map(subscription=>{const days=now?Math.round((new Date(subscription.next_billing_date+"T00:00:00Z").getTime()-dateOnly(now).getTime())/86400000):0;return <div key={subscription.id} className="flex items-center gap-3 py-3"><div className="grid size-10 shrink-0 place-items-center rounded-mm-control bg-mm-hover text-mm-primary"><CalendarClock className="size-5"/></div><div className="min-w-0 flex-1"><p className="m-0 break-words text-sm font-semibold">{subscription.name}</p><p className="mt-1 mb-0 text-xs text-mm-muted">{accountMap.get(subscription.account_id)?.name??"Account"} · {days<0?"Overdue by "+Math.abs(days)+"d":days===0?"Due today":"Due "+shortDate(subscription.next_billing_date)}</p></div><strong className="text-right text-sm tabular-nums">{money(Number(subscription.amount),accountMap.get(subscription.account_id)?.currency??"PHP")}</strong></div>;})}</div>:<EmptyState title="No upcoming subscriptions" detail="Active recurring services will show their next billing dates here." href="/subscriptions" action="Manage subscriptions"/>}{dueSoonCount>0&&<Alert>{dueSoonCount} {dueSoonCount===1?"payment is":"payments are"} due in the next 7 days.</Alert>}</Card>
      </div>
      {multiple&&<p className="m-0 text-xs text-mm-muted">Totals are displayed separately by currency where applicable. Amounts from different currencies are never added together.</p>}
      {!accounts.length&&<Alert><div className="flex flex-wrap items-center justify-between gap-2">Start by adding a financial account. Transactions, budgets, and savings goals are linked to an account.<Link href="/accounts" className={linkClass}>Add account</Link></div></Alert>}
      <p className="m-0 text-xs text-mm-muted">Reporting period: {range?shortDate(range.start)+" – "+shortDate(range.end):"Preparing"} · Cash-flow chart: last six calendar months.</p>
    </>}
  </div>;
}
