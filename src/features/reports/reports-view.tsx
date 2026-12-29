"use client";
import { useCallback,useEffect,useMemo,useRef,useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, RefreshCw, ChartNoAxesCombined, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingState } from "@/components/ui/loading-state";
import { EmptyState } from "@/components/ui/empty-state";
import { cx } from "@/components/ui/classes";

import {formatCurrency,sumCurrencyAmounts} from "@/domain/currency";
import {financePeriodOptions} from "@/domain/period";
import {invalidateWorkspaceQueries} from "@/database/read-cache";
import { listLocalAccounts, listLocalTransactions } from "@/database/view-queries";
import {
  buildFinancialReport,
  type FinancialReport,
  type ReportPeriod,
} from "@/domain/reports";

const periodOptions=financePeriodOptions;

const money=formatCurrency;

function monthLabel(value: string) {
  return new Date(value + "-01T12:00:00").toLocaleDateString("en-PH", {
    month: "short",
    year: "2-digit",
  });
}

function dateLabel(value: string) {
  return new Date(value + "T12:00:00").toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function Progress({value,tone="primary",label}:{value:number;tone?:"primary"|"income"|"expense";label:string}) {
  const safe=Math.min(100,Math.max(0,Number.isFinite(value)?value:0));
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(safe)} className="h-2 min-w-0 overflow-hidden rounded-full bg-mm-progress-track"><div className={cx("h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none",tone==="income"?"bg-mm-income":tone==="expense"?"bg-mm-progress-expense":"bg-mm-primary")} style={{width:safe+"%"}}/></div>;
}

export function ReportsView() {
  const [period, setPeriod] = useState<ReportPeriod>("month");
  const [report, setReport] = useState<FinancialReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const loadSequence = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++loadSequence.current;
    try {
      const [accounts, transactions] = await Promise.all([
        listLocalAccounts(),
        listLocalTransactions(),
      ]);
      if (requestId !== loadSequence.current) return;
      setError("");
      setReport(buildFinancialReport(accounts, transactions, period, new Date()));
    } catch (cause) {
      if (requestId === loadSequence.current) setError(cause instanceof Error ? cause.message : "Unable to load financial reports.");
    } finally {
      if (requestId === loadSequence.current) setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void load(); });
    const handleDataChanged = () => void load();
    window.addEventListener("budgetnest:data-changed", handleDataChanged);
    return () => {
      active = false;
      loadSequence.current += 1;
      window.removeEventListener("budgetnest:data-changed", handleDataChanged);
    };
  }, [load]);

  const currencies = useMemo(
    () => Array.from(new Set([
      ...(report?.summary.map((item) => item.currency) ?? []),
      ...(report?.categories.map((item) => item.currency) ?? []),
      ...(report?.monthlyTrend.map((item) => item.currency) ?? []),
    ])).sort(),
    [report],
  );


  return <div className="flex min-w-0 flex-col gap-6 @3xl:gap-8">
    <PageHeader title="Reports" description="Review your income, spending, and cash flow from your locally stored transactions." actions={<div className="flex flex-wrap gap-1" aria-label="Reporting period">{periodOptions.map(option=><Button key={option.value} variant={period===option.value?"primary":"secondary"} aria-pressed={period===option.value} onClick={()=>setPeriod(option.value)}>{option.label}</Button>)}<Button variant="ghost" busy={loading} iconOnly aria-label="Refresh reports" onClick={()=>{invalidateWorkspaceQueries();void load();}}><RefreshCw className="size-4"/></Button></div>}/>
    {error&&<div role="alert" className="flex items-center justify-between gap-2 rounded-mm-control bg-mm-danger-surface p-3 text-sm text-mm-danger-text">{error}<button type="button" className="mm-focus border-0 bg-transparent text-mm-danger-text" aria-label="Dismiss error" onClick={()=>setError("")}><X className="size-5"/></button></div>}
    {loading&&!report?<Card><LoadingState/></Card>:report&&<>
      <p className="m-0 text-xs text-mm-muted">Reporting period: {period==="all"?"All recorded history through "+dateLabel(report.range.end):dateLabel(report.range.start)+" – "+dateLabel(report.range.end)}</p>
      {report.summary.length===0?<EmptyState title="No financial activity yet" description="Record an income or expense to start seeing reports for this period." icon={<ChartNoAxesCombined className="size-6"/>} action={<Link href="/transactions" className="mm-focus inline-flex min-h-[44px] items-center rounded-mm-control bg-mm-primary px-4 text-sm font-semibold text-mm-on-primary">Add transaction</Link>}/>:<div className="grid gap-4 @lg:grid-cols-2 @5xl:grid-cols-3">{report.summary.map(item=><Card key={item.currency}><h2 className="mt-0 mb-3 text-base font-semibold">{item.currency} overview</h2><div className="flex flex-col gap-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><span className="flex items-center gap-1 text-mm-muted"><ArrowDown className="size-4 text-mm-income"/>Income</span><strong className="mm-financial-figure text-mm-income-text">{money(item.income,item.currency)}</strong></div><div className="flex flex-wrap justify-between gap-2"><span className="flex items-center gap-1 text-mm-muted"><ArrowUp className="size-4 text-mm-danger-text"/>Expenses</span><strong className="mm-financial-figure text-mm-expense-text">{money(item.expenses,item.currency)}</strong></div><div className="flex flex-wrap justify-between gap-2 border-t border-solid border-mm-border pt-3"><strong>Net cash flow</strong><strong className={cx("mm-financial-figure text-lg",item.net>=0?"text-mm-income-text":"text-mm-expense-text")}>{money(item.net,item.currency)}</strong></div><span className="text-xs text-mm-muted">{item.incomeCount} income · {item.expenseCount} expense entries</span></div></Card>)}</div>}
      <div className="grid min-w-0 gap-5">
        <Card><h2 className="m-0 text-xl font-semibold tracking-tight">Expense breakdown</h2><p className="mt-1 mb-3 text-xs text-mm-muted">Actual outflows grouped by category and currency.</p><div className="grid min-w-0 gap-5 @4xl:grid-cols-2">{report.categories.length===0?<p className="m-auto text-sm text-mm-muted">No expenses recorded for this period.</p>:currencies.filter(currency=>report.categories.some(item=>item.currency===currency)).map(currency=>{const rows=report.categories.filter(item=>item.currency===currency);const total=sumCurrencyAmounts(rows.map(item=>item.amount),currency);return <section key={currency} className="flex flex-col gap-3"><h3 className="m-0 text-sm font-bold">{currency}</h3>{rows.map(item=><div key={item.category} className="flex flex-col gap-1"><div className="flex flex-wrap justify-between gap-2 text-sm"><strong className="break-words">{item.category}</strong><strong>{money(item.amount,currency)}</strong></div><Progress label={item.category} value={total>0?item.amount/total*100:0}/><span className="text-xs text-mm-muted">{item.transactionCount} transaction(s)</span></div>)}</section>;})}</div></Card>
        <Card><h2 className="m-0 text-xl font-semibold tracking-tight">Monthly trend</h2><p className="mt-1 mb-3 text-xs text-mm-muted">Year-to-date income and expenses, shown separately by currency.</p><div className="grid min-w-0 gap-5 @4xl:grid-cols-2">{report.monthlyTrend.length===0?<p className="m-auto text-sm text-mm-muted">No monthly activity available.</p>:currencies.filter(currency=>report.monthlyTrend.some(item=>item.currency===currency)).map(currency=>{const rows=report.monthlyTrend.filter(item=>item.currency===currency);const max=Math.max(1,...rows.flatMap(item=>[item.income,item.expenses]));return <section key={currency} className="flex flex-col gap-3"><h3 className="m-0 text-sm font-bold">{currency}</h3>{rows.map(item=><div key={item.month} className="flex flex-col gap-1"><span className="text-xs text-mm-muted">{monthLabel(item.month)}</span><div className="grid grid-cols-[minmax(0,1fr)_minmax(0,45%)] items-center gap-3"><Progress label={monthLabel(item.month)+" income"} tone="income" value={item.income/max*100}/><span className="mm-financial-figure text-right text-sm text-mm-income-text">{money(item.income,currency)}</span></div><div className="grid grid-cols-[minmax(0,1fr)_minmax(0,45%)] items-center gap-3"><Progress label={monthLabel(item.month)+" expenses"} tone="expense" value={item.expenses/max*100}/><span className="mm-financial-figure text-right text-sm text-mm-expense-text">{money(item.expenses,currency)}</span></div></div>)}</section>;})}</div></Card>
      </div>
    </>}
  </div>;
}
