"use client";
import {GettingStarted} from "@/features/onboarding/getting-started";
import {SectionHeader} from "@/components/patterns/section-header";
import {ReportingPeriodSelect} from "@/components/patterns/reporting-period-select";
import {SummaryGrid} from "@/components/patterns/summary-grid";
import {IncomeExpenseChart} from "@/components/charts/income-expense-chart";
import { useCallback,useEffect,useMemo,useRef,useState } from "react";
import Link from "next/link";
import { Wallet,ArrowDown,ArrowUp,RefreshCw,ArrowLeftRight,CalendarClock,ChartNoAxesCombined,Plus } from "lucide-react";
import { Card, CardScrollBody } from "@/components/ui/card";
import { MetricCard } from "@/components/ui/metric-card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Alert } from "@/components/ui/alert";
import { LoadingState } from "@/components/ui/loading-state";
import { Progress } from "@/components/ui/progress";
import { cx } from "@/components/ui/classes";
import { getLocalDatabase } from "@/database";
import {invalidateWorkspaceQueries} from "@/database/read-cache";
import { listLocalAccounts, listLocalTransactions, listLocalBudgets, listLocalGoals, listLocalGoalContributions, listLocalSubscriptions } from "@/database/view-queries";
import {budgetWindow,budgetSpent} from "@/domain/budget";
import {isLoanFinancingEntry} from "@/domain/ledger-kind";
import { accountBalance } from "@/domain/ledger";
import {sumCurrencyAmounts,formatCurrency} from "@/domain/currency";
import { calculateGoalSavedAmount } from "@/domain/goal";
import {financeRange,financePeriodOptions,type FinancePeriod} from "@/domain/period";
import {localLedgerDate} from "@/domain/ledger-kind";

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
type Period=FinancePeriod;
const periodOptions=financePeriodOptions;

function dateOnly(date: Date) {
  return new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
}
function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}
const getRange=financeRange;
const money=formatCurrency;
function shortDate(value: string) {
  const date = new Date(value + "T12:00:00");
  return date.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
const linkClass="mm-focus inline-flex min-h-[44px] items-center gap-2 rounded-mm-control px-3 py-2 text-sm font-semibold text-mm-primary hover:bg-mm-hover";
function SectionTitle({title,href}:{title:string;href:string}) {
 return <SectionHeader className="mb-3 shrink-0" title={title} actions={<Link href={href} className={linkClass}>View all</Link>}/>;
}
function EmptyState({title,detail,href,action}:{title:string;detail:string;href:string;action:string}) {
 return <div className="flex min-w-0 flex-col items-center justify-center gap-2 py-5 text-center"><h3 className="m-0 text-sm font-semibold">{title}</h3><p className="m-0 max-w-sm text-xs leading-5 text-mm-muted">{detail}</p><Link href={href} className={linkClass}>{action}</Link></div>;
}
export function DashboardView() {
  const [now, setNow] = useState<Date | null>(null);
  const [period, setPeriod] = useState<Period>("month");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [goalContributions, setGoalContributions] = useState<Array<{ goal_id: string; amount: number; contributed_at:string }>>([]);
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
        new Set(accounts.map((a) => a.currency)),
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
  const entriesByAccount=useMemo(()=>{const map=new Map<string,Transaction[]>();for(const row of transactions){const rows=map.get(row.account_id);if(rows)rows.push(row);else map.set(row.account_id,[row]);}return map;},[transactions]);
  const actualDate=now?localLedgerDate(now):undefined;
  const balances=activeAccounts.map(account=>({...account,balance:accountBalance(account,entriesByAccount.get(account.id)??[],actualDate)}));
  const range = useMemo(() => now ? getRange(period, now) : null, [period, now]);
  const periodTransactions = useMemo(() => range
    ? transactions.filter(
        (t) =>
          t.transaction_date >= range.start &&
          t.transaction_date <= range.end &&
          t.transaction_type !== "transfer" && !isLoanFinancingEntry(t.id) &&
          (selectedCurrency === "all" ||
            accountMap.get(t.account_id)?.currency === selectedCurrency),
      )
    : [], [range, transactions, selectedCurrency, accountMap]);
  const activeGoals = goals.filter(
    (goal) =>
      goal.status === "active" &&
      (selectedCurrency === "all" ||
        accountMap.get(goal.account_id)?.currency === selectedCurrency),
  );
  const incomeByCurrency = currencies
    .map((currency) => ({
      currency,
      amount: sumCurrencyAmounts(periodTransactions.filter(t=>t.transaction_type==="income"&&accountMap.get(t.account_id)?.currency===currency).map(t=>Number(t.amount)),currency),
    }))
    .filter((item) => item.amount > 0);
  const expenseByCurrency = currencies
    .map((currency) => ({
      currency,
      amount: sumCurrencyAmounts(periodTransactions.filter(t=>t.transaction_type==="expense"&&accountMap.get(t.account_id)?.currency===currency).map(t=>Number(t.amount)),currency),
    }))
    .filter((item) => item.amount > 0);
  const goalsByCurrency = currencies
    .map((currency) => ({
      currency,
      saved: sumCurrencyAmounts(activeGoals.filter(goal=>accountMap.get(goal.account_id)?.currency===currency).map(goal=>calculateGoalSavedAmount(goal.current_amount,goalContributions.filter(item=>item.goal_id===goal.id),currency,now?localLedgerDate(now):undefined)),currency),
      target: sumCurrencyAmounts(activeGoals.filter(goal=>accountMap.get(goal.account_id)?.currency===currency).map(goal=>goal.target_amount),currency),
    }))
    .filter((item) => item.saved > 0 || item.target > 0);
  const balanceByCurrency = currencies
    .filter(
      (currency) => selectedCurrency === "all" || currency === selectedCurrency,
    )
    .map((currency) => ({
      currency,
      total: sumCurrencyAmounts(balances.filter(account=>account.currency===currency).map(account=>account.balance),currency),
    }));
  const chartRows = useMemo(() => {
    if (!now||(selectedCurrency==="all"&&currencies.length>1)) return [];
    const byMonth=new Map<string,Transaction[]>();
    const earliest=localLedgerDate(new Date(now.getFullYear(),now.getMonth()-5,1));
    const latest=localLedgerDate(now);
    for(const t of transactions){if(t.transaction_date<earliest||t.transaction_date>latest||t.transaction_type==="transfer"||isLoanFinancingEntry(t.id)||(selectedCurrency!=="all"&&accountMap.get(t.account_id)?.currency!==selectedCurrency))continue;const key=t.transaction_date.slice(0,7),rows=byMonth.get(key);if(rows)rows.push(t);else byMonth.set(key,[t]);}
    return Array.from({ length: 6 }, (_, index) => {
      const month = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
      const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
      const rows=byMonth.get(key)??[];
      return {
        label: month.toLocaleDateString("en-PH", { month: "short" }),
        income: sumCurrencyAmounts(rows.filter(t=>t.transaction_type==="income").map(t=>t.amount),selectedCurrency==="all"?(currencies[0]??defaultCurrency):selectedCurrency),
        expense: sumCurrencyAmounts(rows.filter(t=>t.transaction_type==="expense").map(t=>t.amount),selectedCurrency==="all"?(currencies[0]??defaultCurrency):selectedCurrency),
      };
    });
  }, [now, transactions, selectedCurrency, accountMap,currencies,defaultCurrency]);
  const budgetRows = budgets
    .filter(
      (b) =>
        selectedCurrency === "all" ||
        accountMap.get(b.account_id)?.currency === selectedCurrency,
    )
    .map((budget) => {
      const window=now?budgetWindow(budget,isoDate(dateOnly(now))):null;
      const spent=window?budgetSpent(budget,window,entriesByAccount.get(budget.account_id)??[],accountMap.get(budget.account_id)?.currency??"PHP",now?localLedgerDate(now):undefined):0;
      return {
        ...budget,
        window,
        spent,
        currency: accountMap.get(budget.account_id)?.currency ?? "PHP",
      };
    })
    .filter((b) => b.window?.state==="active")
    .sort((a, b) => b.spent / Number(b.amount) - a.spent / Number(a.amount))
    .slice(0, 4);
  const sortedSubscriptions = subscriptions
    .filter(
      (s) =>
        selectedCurrency === "all" ||
        accountMap.get(s.account_id)?.currency === selectedCurrency,
    )
    .filter(s=>s.is_active)
    .sort((a,b)=>a.next_billing_date.localeCompare(b.next_billing_date));
  const upcomingSubscriptions=sortedSubscriptions.slice(0,5);
  const recentTransactions = transactions
    .filter(t=>t.transaction_date<=(now?localLedgerDate(now):localLedgerDate())&&(selectedCurrency==="all"||accountMap.get(t.account_id)?.currency===selectedCurrency))
    .sort((a,b)=>b.transaction_date.localeCompare(a.transaction_date))
    .slice(0, 6);
  const plannedCount=transactions.filter(t=>t.transaction_date>(now?localLedgerDate(now):localLedgerDate())&&(selectedCurrency==="all"||accountMap.get(t.account_id)?.currency===selectedCurrency)).length;
  const dueSoonCount = now
    ? sortedSubscriptions.filter((s) => {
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
  const periodRange=range?(period==="all"?"All recorded history through "+shortDate(range.end):shortDate(range.start)+" – "+shortDate(range.end)):"Preparing";
  const currencyScope=multiple?"All currencies · totals shown separately":displayCurrency;
  const formatScoped=(amount:number,currency:string)=>money(amount,currency)+(multiple?" · "+currency:"");
  const netByCurrency=balanceByCurrency.map(({currency})=>({currency,amount:sumCurrencyAmounts([incomeByCurrency.find(item=>item.currency===currency)?.amount??0,-(expenseByCurrency.find(item=>item.currency===currency)?.amount??0)],currency)}));
  const netValues=multiple?netByCurrency.map(item=>formatScoped(item.amount,item.currency)):[money(netByCurrency.find(item=>item.currency===displayCurrency)?.amount??0,displayCurrency)];
  return <div className="flex w-full min-w-0 max-w-full flex-col gap-mm-section @3xl:gap-mm-section-wide">
    <section className="flex min-w-0 flex-col gap-3 @4xl:flex-row @4xl:items-end @4xl:justify-between"><div><h1 className="m-0 text-mm-page font-semibold tracking-tight">Dashboard</h1><p className="mt-1 mb-0 max-w-xl text-base leading-relaxed text-mm-muted">Your balances, spending and financial goals at a glance.</p></div><div className="flex flex-wrap items-end gap-2">{currencies.length>1&&<Select label="Currency" value={currencyFilter} onValueChange={selectedValue=>setCurrencyFilter(selectedValue)}><option value="preferred">Preferred ({defaultCurrency})</option><option value="all">All currencies</option>{currencies.map(currency=><option key={currency} value={currency}>{currency}</option>)}</Select>}<Link href={accounts.some(a=>!a.is_archived)?"/transactions?action=add":"/accounts"} className="mm-focus inline-flex min-h-mm-field items-center gap-2 rounded-mm-control bg-mm-primary px-4 text-sm font-semibold text-mm-on-primary"><Plus className="size-4" aria-hidden="true"/>{accounts.some(a=>!a.is_archived)?"Add transaction":"Add account"}</Link><Button variant="secondary" busy={loading} iconOnly aria-label="Refresh dashboard" onClick={()=>{invalidateWorkspaceQueries();void loadData();}}><RefreshCw className="size-4"/></Button></div></section>
    {error&&<Alert tone="error">{error}</Alert>}
    {loading?<Card><LoadingState/></Card>:<>
      {!error&&<GettingStarted hasAccounts={accounts.some(a=>!a.is_archived)} hasTransactions={transactions.length>0} initiallyEmpty={accounts.length===0&&transactions.length===0&&budgets.length===0&&goals.length===0&&subscriptions.length===0}/>}
      <section aria-label="Current balance" className="flex min-w-0 flex-col gap-2.5">
        <SectionHeader title="Balance today" description={currencyScope+" · "+(actualDate?shortDate(actualDate):"Today")}/>
        <MetricCard featured title="Current balance" icon={<Wallet className="size-5"/>} values={balanceByCurrency.length?balanceByCurrency.map(item=>formatScoped(item.total,item.currency)):[money(0,defaultCurrency)]} detail={activeAccounts.length+" active "+(activeAccounts.length===1?"account":"accounts")+" · independent of the reporting period"}/>
      </section>
      <section aria-label="Cash flow for the selected period" className="flex min-w-0 flex-col gap-2.5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <SectionHeader title="Cash flow" description={periodRange+" · "+currencyScope}/>
          <ReportingPeriodSelect value={period} onChange={setPeriod}/>
        </div>
        <SummaryGrid><MetricCard tone="income" title="Income" icon={<ArrowDown className="size-5 text-mm-income-text"/>} values={multiple?incomeByCurrency.length?incomeByCurrency.map(item=>formatScoped(item.amount,item.currency)):["—"]:[money(incomeByCurrency.find(item=>item.currency===displayCurrency)?.amount??0,displayCurrency)]} detail={periodLabel+" · "+periodTransactions.filter(t=>t.transaction_type==="income").length+" entries"}/><MetricCard tone="expense" title="Expenses" icon={<ArrowUp className="size-5 text-mm-danger-text"/>} values={multiple?expenseByCurrency.length?expenseByCurrency.map(item=>formatScoped(item.amount,item.currency)):["—"]:[money(expenseByCurrency.find(item=>item.currency===displayCurrency)?.amount??0,displayCurrency)]} detail={periodLabel+" · "+periodTransactions.filter(t=>t.transaction_type==="expense").length+" entries"}/><MetricCard title="Net income" icon={<ChartNoAxesCombined className="size-5"/>} values={netValues.length?netValues:[money(0,defaultCurrency)]} detail={periodLabel+" · income minus expenses"}/></SummaryGrid>
        <p className="m-0 text-xs text-mm-muted">Actual income and expenses only; excludes transfers and loan financing. Includes historical entries from archived accounts.</p>
      </section>
      <SectionHeader title="Your money at a glance" description={"Current activity and progress · "+currencyScope}/>
      <div className="grid w-full min-w-0 max-w-full items-stretch gap-mm-grid @3xl:grid-cols-2">
        <Card className="mm-dashboard-list-card flex min-h-0 flex-col"><SectionTitle title="Recent transactions" href="/transactions"/><CardScrollBody label="Recent transactions list" className="pr-2">{recentTransactions.length?<div className="flex flex-col divide-y divide-solid divide-mm-border">{recentTransactions.map(t=>{const account=accountMap.get(t.account_id),isIncome=t.transaction_type==="income",isTransfer=t.transaction_type==="transfer",Icon=isTransfer?ArrowLeftRight:isIncome?ArrowDown:ArrowUp;return <div key={t.id} className="flex min-w-0 items-center gap-2 py-2"><div className={cx("grid size-10 shrink-0 place-items-center rounded-mm-control bg-mm-hover",isTransfer?"text-mm-transfer-text":isIncome?"text-mm-income-text":"text-mm-expense-text")}><Icon className="size-5"/></div><div className="min-w-0 flex-1"><p className="m-0 break-words text-sm font-semibold">{t.description||t.category||(isTransfer?"Transfer":isIncome?"Income":"Expense")}</p><p className="mt-1 mb-0 text-xs text-mm-muted">{account?.name??"Account"} · {shortDate(t.transaction_date)}</p></div><strong className={cx("mm-financial-figure max-w-[50%] text-right text-sm",isTransfer?"text-mm-transfer-text":isIncome?"text-mm-income-text":"text-mm-expense-text")}>{isIncome||(isTransfer&&t.transfer_direction==="in")?"+":"−"}{money(Number(t.amount),account?.currency??"PHP")}</strong></div>;})}</div>:<EmptyState title={transactions.length?"No recent transactions in this view":"No transactions yet"} detail={transactions.length?"Try another currency or view your full transaction history.":"Your latest income, expenses, and transfers will appear here."} href={accounts.some(a=>!a.is_archived)?"/transactions?action=add":"/accounts"} action={accounts.some(a=>!a.is_archived)?"Add a transaction":"Add an account"}/>}</CardScrollBody></Card>
        <Card className="mm-dashboard-list-card flex min-h-0 flex-col"><SectionTitle title="Upcoming subscriptions" href="/subscriptions"/><CardScrollBody label="Upcoming subscriptions list" className="pr-2">{upcomingSubscriptions.length?<div className="flex flex-col divide-y divide-solid divide-mm-border">{upcomingSubscriptions.map(subscription=>{const days=now?Math.round((new Date(subscription.next_billing_date+"T00:00:00Z").getTime()-dateOnly(now).getTime())/86400000):0;return <div key={subscription.id} className="flex min-w-0 items-center gap-2 py-2"><div className="grid size-10 shrink-0 place-items-center rounded-mm-control bg-mm-hover text-mm-primary"><CalendarClock className="size-5"/></div><div className="min-w-0 flex-1"><p className="m-0 break-words text-sm font-semibold">{subscription.name}</p><p className="mt-1 mb-0 text-xs text-mm-muted">{accountMap.get(subscription.account_id)?.name??"Account"} · {days<0?"Overdue by "+Math.abs(days)+"d":days===0?"Due today":"Due "+shortDate(subscription.next_billing_date)}</p></div><strong className="mm-financial-figure min-w-0 max-w-[50%] text-right text-sm tabular-nums">{money(Number(subscription.amount),accountMap.get(subscription.account_id)?.currency??"PHP")}</strong></div>;})}</div>:<EmptyState title={subscriptions.length?"No active subscriptions in this view":"No upcoming subscriptions"} detail={subscriptions.length?"Review your subscriptions or change the currency selection.":"Active subscriptions will show their next billing dates here."} href="/subscriptions" action="Manage subscriptions"/>}</CardScrollBody>{dueSoonCount>0&&<div className="mt-2 shrink-0"><Alert>{dueSoonCount} {dueSoonCount===1?"payment is":"payments are"} due in the next 7 days.</Alert></div>}</Card>
        <Card className="mm-dashboard-list-card flex min-h-0 flex-col"><SectionTitle title="Budget progress" href="/budgets"/><CardScrollBody label="Budget progress list" className="pr-2">{budgetRows.length?<div className="flex min-w-0 flex-col gap-3">{budgetRows.map(budget=>{const percent=Number(budget.amount)>0?budget.spent/Number(budget.amount)*100:0;return <div key={budget.id} className="flex flex-col gap-1"><div className="flex flex-wrap justify-between gap-2 text-sm"><strong>{budget.name}</strong><span className="text-mm-muted">{percent.toFixed(0)}%</span></div><p className="m-0 text-xs text-mm-muted">{money(budget.spent,budget.currency)} spent of {money(Number(budget.amount),budget.currency)}</p><Progress label={budget.name+" budget progress"} value={percent} tone={percent>100?"error":percent>=80?"warning":"primary"}/></div>;})}</div>:<EmptyState title={budgets.length?"No active budgets in this view":"No active budgets"} detail={budgets.length?"Review budget periods or change the currency selection.":"Create a budget to monitor your spending."} href="/budgets" action="Create a budget"/>}</CardScrollBody></Card>
        <Card className="mm-dashboard-list-card flex min-h-0 flex-col"><SectionTitle title="Savings goals" href="/goals"/><CardScrollBody label="Savings goals list" className="pr-2">{goalsByCurrency.length>0&&<div className="mb-3 rounded-mm-control bg-mm-hover p-2.5"><p className="m-0 text-xs text-mm-muted">Saved toward active goals</p>{goalsByCurrency.map(item=><p key={item.currency} className="mm-financial-figure mt-1 mb-0 text-lg font-semibold text-mm-income-text">{money(item.saved,item.currency)} <span className="text-sm font-normal text-mm-muted">of {money(item.target,item.currency)}</span></p>)}</div>}{activeGoals.length?<div className="flex min-w-0 flex-col gap-3">{activeGoals.slice(0,4).map(goal=>{const currency=accountMap.get(goal.account_id)?.currency??"PHP",saved=calculateGoalSavedAmount(Number(goal.current_amount),goalContributions.filter(item=>item.goal_id===goal.id),currency,now?localLedgerDate(now):undefined),target=Number(goal.target_amount),percent=target>0?saved/target*100:0;return <div key={goal.id} className="flex flex-col gap-1"><div className="flex flex-wrap justify-between gap-2 text-sm"><strong>{goal.name}</strong><span className="text-mm-muted">{percent.toFixed(0)}%</span></div><p className="m-0 text-xs text-mm-muted">{money(saved,currency)} of {money(target,currency)}</p><Progress label={goal.name+" savings progress"} value={percent} tone="success"/></div>;})}</div>:<EmptyState title={goals.length?"No active goals in this view":"No active goals"} detail={goals.length?"Review your goals or change the currency selection.":"Set a savings target and track your progress."} href="/goals" action="Create a goal"/>}</CardScrollBody></Card>
        <Card padding="spacious" className="@3xl:col-span-2"><SectionTitle title="Income and expenses" href="/reports"/><p className="mt-2 mb-4 text-xs text-mm-muted">Last six calendar months through today · independent of the reporting period · excludes transfers and loan financing</p>{multiple?<Alert>Choose a currency above to view income and expenses without combining different currencies.</Alert>:chartRows.some(row=>row.income||row.expense)?<IncomeExpenseChart rows={chartRows} currency={displayCurrency}/>:<EmptyState title="Your income and expenses start here" detail="Record income and expenses to see your monthly income and expenses." href="/transactions" action="Add transaction"/>}</Card>
      </div>
      {plannedCount>0&&<Alert>{plannedCount} planned ledger {plannedCount===1?"entry":"entries"} excluded from actual totals. <Link href="/transactions" className="font-semibold underline">View transactions</Link></Alert>}
      {multiple&&<p className="m-0 text-xs text-mm-muted">Totals are displayed separately by currency where applicable. Amounts from different currencies are never added together.</p>}
      {!accounts.length&&<Alert><div className="flex flex-wrap items-center justify-between gap-2">Start by adding a financial account. Transactions, budgets, and savings goals are linked to an account.<Link href="/accounts" className={linkClass}>Add account</Link></div></Alert>}
      
    </>}
  </div>;
}
