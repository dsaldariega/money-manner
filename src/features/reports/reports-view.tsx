"use client";
import {CategoryBreakdown} from "@/components/charts/category-breakdown";
import {IncomeExpenseChart} from "@/components/charts/income-expense-chart";
import {SectionHeader} from "@/components/patterns/section-header";
import {MetricCard} from "@/components/ui/metric-card";
import {SummaryGrid} from "@/components/patterns/summary-grid";
import {ReportingPeriodSelect} from "@/components/patterns/reporting-period-select";
import { useCallback,useEffect,useMemo,useRef,useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, RefreshCw, ChartNoAxesCombined, X } from "lucide-react";
import { Card, CardScrollBody } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { LoadingState } from "@/components/ui/loading-state";
import { EmptyState } from "@/components/ui/empty-state";

import {formatCurrency} from "@/domain/currency";
import type {FinancePeriod} from "@/domain/period";
import {invalidateWorkspaceQueries} from "@/database/read-cache";
import { listLocalAccounts, listLocalTransactions } from "@/database/view-queries";
import {
  buildFinancialReport,
  type FinancialReport,
} from "@/domain/reports";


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

export function ReportsView() {
  const [period, setPeriod] = useState<FinancePeriod>("month");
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


  return <div className="flex w-full min-w-0 max-w-full flex-col gap-mm-section @3xl:gap-mm-section-wide">
    <PageHeader title="Reports" description="Review your income, spending, and cash flow from your locally stored transactions." actions={<div className="flex flex-wrap items-end gap-2"><ReportingPeriodSelect value={period} onChange={next=>{if(next!==period){loadSequence.current+=1;setLoading(true);setReport(null);setPeriod(next);}}}/><Button variant="ghost" busy={loading} iconOnly aria-label="Refresh reports" onClick={()=>{invalidateWorkspaceQueries();void load();}}><RefreshCw className="size-4"/></Button></div>}/>
    {error&&<div role="alert" className="flex items-center justify-between gap-2 rounded-mm-control bg-mm-danger-surface p-3 text-sm text-mm-danger-text">{error}<button type="button" className="mm-focus border-0 bg-transparent text-mm-danger-text" aria-label="Dismiss error" onClick={()=>setError("")}><X className="size-5"/></button></div>}
    {loading&&!report?<Card><LoadingState/></Card>:report&&<>
      <div className="rounded-mm-control border border-mm-border bg-mm-hover p-3"><p className="m-0 text-sm font-semibold">Selected reporting period</p><p className="mt-1 mb-0 text-sm text-mm-muted"> {period==="all"?"All recorded history through "+dateLabel(report.range.end):dateLabel(report.range.start)+" – "+dateLabel(report.range.end)}</p><p className="mt-1 mb-0 text-xs text-mm-muted">Overview and expense breakdown use this period. Monthly trend uses the current year independently.</p></div>
      {report.summary.length===0?<EmptyState title="No financial activity yet" description="Record an income or expense to start seeing reports for this period." icon={<ChartNoAxesCombined className="size-6"/>} action={<Link href="/transactions" className="mm-focus inline-flex min-h-[44px] items-center rounded-mm-control bg-mm-primary px-4 text-sm font-semibold text-mm-on-primary">Add transaction</Link>}/>:<div className="flex w-full min-w-0 flex-col gap-3">{report.summary.map(item=><section key={item.currency} className="flex min-w-0 flex-col gap-3"><SectionHeader title={item.currency+" overview"} as="h3"/><SummaryGrid><MetricCard title="Income" values={[money(item.income,item.currency)]} tone="income" icon={<ArrowDown className="size-5"/>} detail={item.incomeCount+" income entries"}/><MetricCard title="Expenses" values={[money(item.expenses,item.currency)]} tone="expense" icon={<ArrowUp className="size-5"/>} detail={item.expenseCount+" expense entries"}/><MetricCard title="Net cash flow" values={[money(item.net,item.currency)]} tone={item.net>=0?"income":"expense"} icon={<ChartNoAxesCombined className="size-5"/>}/></SummaryGrid></section>)}</div>}
      <Card padding="spacious" className="flex min-w-0 flex-col gap-4"><SectionHeader title="Monthly trend · Year to date" description="Independent of the selected reporting period. Each currency has its own scale."/>
       {report.monthlyTrend.length===0?<p className="m-0 py-6 text-center text-sm text-mm-muted">No monthly activity available.</p>:currencies.filter(currency=>report.monthlyTrend.some(item=>item.currency===currency)).map(currency=><section key={currency} className="flex min-w-0 flex-col gap-4 border-b border-mm-border pb-4 last:border-0 last:pb-0"><h3 className="m-0 text-sm font-semibold">{currency}</h3><IncomeExpenseChart currency={currency} rows={report.monthlyTrend.filter(item=>item.currency===currency).map(item=>({label:monthLabel(item.month),income:item.income,expense:item.expenses}))}/></section>)}
      </Card>
      <Card padding="spacious" className="flex min-h-0 min-w-0 flex-col gap-4"><SectionHeader className="shrink-0" title="Expense breakdown" description="Selected-period outflows grouped by category and currency. Percentages are within each currency."/>
       {report.categories.length===0?<p className="m-0 py-6 text-center text-sm text-mm-muted">No expenses recorded for this period.</p>:<CardScrollBody label="Expense breakdown by category and currency"><div className="flex min-w-0 flex-col gap-4">{currencies.filter(currency=>report.categories.some(item=>item.currency===currency)).map(currency=><section key={currency} className="flex min-w-0 flex-col gap-4 border-b border-mm-border pb-4 last:border-0 last:pb-0"><h3 className="m-0 text-sm font-semibold">{currency}</h3><CategoryBreakdown currency={currency} rows={report.categories.filter(item=>item.currency===currency)}/></section>)}</div></CardScrollBody>}
      </Card>
    </>}
  </div>;
}
