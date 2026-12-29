"use client";
import { useCallback, useEffect, useDeferredValue, useRef, useState } from "react";
import { ArrowLeftRight, Wallet, TrendingUp, PiggyBank, RefreshCw, History } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";

import { queryLocalActivityPage } from "@/database";

type Activity = {
  id: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
};
const actionLabels: Record<string, string> = {
  "account.created": "Created an account",
  "account.updated": "Updated an account",
  "account.archived": "Archived an account",
  "account.restored": "Restored an account",
  "account.deleted": "Deleted an account",
  "transaction.created": "Added a transaction",
  "transaction.updated": "Updated a transaction",
  "transaction.deleted": "Deleted a transaction",
  "transaction.transfer_created": "Transferred money between accounts",
  "budget.created": "Created a budget",
  "budget.updated": "Updated a budget",
  "budget.deleted": "Deleted a budget",
  "goal.created": "Created a savings goal",
  "goal.updated": "Updated a savings goal",
  "goal.status_updated": "Changed a savings goal status",
  "goal.deleted": "Deleted a savings goal",
  "goal.contribution_recorded": "Added a savings contribution",
  "goal.contribution_deleted": "Deleted a savings contribution",
  "loan.created": "Created a loan",
  "loan.updated": "Updated a loan",
  "loan.deleted": "Deleted a loan",
  "loan.status_updated": "Changed a loan status",
  "loan.payment_recorded": "Recorded a loan payment",
  "loan.payment_deleted": "Deleted a loan payment",
  "recurring.created": "Created a recurring schedule",
  "recurring.updated": "Updated a recurring schedule",
  "recurring.paused": "Paused a recurring schedule",
  "recurring.resumed": "Resumed a recurring schedule",
  "subscription.payment_deleted": "Deleted a subscription payment",
  "recurring.deleted": "Deleted a recurring schedule",
  "recurring.match_unlinked": "Unlinked a recurring transaction match",
  "recurring.entries_generated": "Generated recurring entries",
  "subscription.created": "Created a subscription",
  "subscription.updated": "Updated a subscription",
  "subscription.deleted": "Deleted a subscription",
  "subscription.status_updated": "Changed a subscription status",
  "subscription.payment_recorded": "Recorded a subscription payment",
  "profile.updated": "Updated profile settings",
  "data.transactions_imported": "Imported transactions",
};
function titleCase(value: string) {
  return value
    .replace(/[._-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
function formatDate(value: string) {
  return new Date(value).toLocaleString("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
function describe(item: Activity) {
  const details = item.details ?? {};
  const name = typeof details.name === "string" ? details.name : "";
  const amount = typeof details.amount === "number" ? details.amount : null;
  const category = typeof details.category === "string" ? details.category : "";
  const type =
    typeof details.transaction_type === "string"
      ? details.transaction_type
      : "";
  const frequency =
    typeof details.billing_frequency === "string"
      ? details.billing_frequency
      : "";
  const parts = [name, type, category, frequency].filter(Boolean);
  if (amount !== null)
    parts.push(amount.toLocaleString("en-PH", { maximumFractionDigits: 2 }));
  const importedCount = typeof details.imported_count === "number" ? details.imported_count : null;
  if (importedCount !== null) parts.push(`${importedCount.toLocaleString("en-PH")} transaction rows`);
  return (
    parts.join(" · ") ||
    (item.entity_type ? titleCase(item.entity_type) : "Account activity")
  );
}
function iconFor(item: Activity) {
  if (item.action.startsWith("transaction")) return <ArrowLeftRight />;
  if (item.action.startsWith("account"))
    return <Wallet />;
  if (item.action.startsWith("budget")) return <TrendingUp />;
  if (item.action.startsWith("goal")) return <PiggyBank />;
  if (item.action.startsWith("loan")) return <TrendingUp />;
  if (item.action.startsWith("subscription")) return <RefreshCw />;
  return <History />;
}

export function ActivityManager() {
  const [items, setItems] = useState<Activity[]>([]);
  const [summary,setSummary]=useState({total:0,todayCount:0,count:0,page:0});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const deferredSearch=useDeferredValue(search);
  const [entityFilter, setEntityFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState("30");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(100);
  const loadSequence = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++loadSequence.current;
    try {
      const result = await queryLocalActivityPage({
        days: periodFilter === "all" ? undefined : Number(periodFilter),
        entityType: entityFilter === "all" ? undefined : entityFilter,
        page,pageSize:rowsPerPage,matches:row=>[actionLabels[row.action]??titleCase(row.action),row.entity_type??"",describe(row),row.action].join(" ").toLowerCase().includes(deferredSearch.toLowerCase()),
      });
      if (requestId !== loadSequence.current) return;
      setError("");
      setItems(result.rows);setSummary({total:result.total,todayCount:result.todayCount,count:result.count,page:result.page});
    } catch (cause) {
      if (requestId === loadSequence.current) setError(cause instanceof Error ? cause.message : "Unable to load activity.");
    } finally {
      if (requestId === loadSequence.current) setLoading(false);
    }
  }, [entityFilter,periodFilter,page,rowsPerPage,deferredSearch]);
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

  const pageCount=Math.max(1,Math.ceil(summary.count/rowsPerPage)),currentPage=summary.page,paginatedFiltered=items,todayCount=summary.todayCount;


  return <div className="flex min-w-0 flex-col gap-6 @3xl:gap-8">
    <PageHeader title="Activity Log" description="A clear timeline of the changes you make across MoneyManner." actions={<Button variant="secondary" busy={loading} onClick={()=>void load()}><RefreshCw className="size-4"/>Refresh activity</Button>}/>
    {error&&<div role="alert" className="rounded-mm-control bg-mm-danger-surface p-3 text-sm text-mm-danger-text">{error}</div>}
    <div className="grid gap-4 @lg:grid-cols-2">{[["Activities in selected period",summary.total],["Recorded today",todayCount]].map(([label,value])=><Card key={label}><div className="text-xs text-mm-muted">{label}</div><div className="mt-1 text-mm-figure font-bold tracking-tight tabular-nums">{value}</div></Card>)}</div>
    <div className="mm-filter-bar grid gap-3 @lg:grid-cols-[minmax(0,1fr)_180px_160px]">
      <Input label="Search activity" placeholder="Search activity" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);}}/>
      <Select label="Activity type" value={entityFilter} onValueChange={selectedValue=>{setEntityFilter(selectedValue);setPage(0);}}><option value="all">All activity</option>{["account","transaction","budget","goal","loan","subscription","recurring"].map(value=><option key={value} value={value}>{titleCase(value)}</option>)}</Select>
      <Select label="Date range" value={periodFilter} onValueChange={selectedValue=>{setPeriodFilter(selectedValue);setPage(0);}}>{[["7","Last 7 days"],["30","Last 30 days"],["90","Last 90 days"],["365","Last year"],["all","All available"]].map(([value,label])=><option key={value} value={value}>{label}</option>)}</Select>
    </div>
    {loading?<Card><LoadingState/></Card>:summary.count===0?<EmptyState icon={<History className="size-6"/>} title={summary.total?"No matching activity":"Your activity will appear here"} description={summary.total?"Try changing your search or filters.":"As you create accounts, record transactions, and manage your finances, important changes will show up here."}/>:<>
      <div className="flex max-h-[70dvh] flex-col gap-3 overflow-y-auto @2xl:hidden">{paginatedFiltered.map(item=><Card key={item.id} className="flex items-start gap-3"><div aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-mm-selected text-mm-primary [&>svg]:size-5">{iconFor(item)}</div><div className="min-w-0 flex-1"><p className="m-0 font-semibold">{actionLabels[item.action]??titleCase(item.action)}</p><p className="mt-1 mb-0 break-words text-sm leading-6 text-mm-muted">{describe(item)}</p><p className="mt-2 mb-0 text-xs text-mm-muted">{formatDate(item.created_at)}</p></div></Card>)}</div>
      <div className="hidden max-h-[420px] overflow-auto @2xl:block rounded-mm-card border border-solid border-mm-border bg-mm-surface md:max-h-[560px]"><table className="w-full min-w-[620px] border-collapse text-left text-sm"><thead className="sticky top-0 bg-mm-surface"><tr>{["Activity","Details","Date and time"].map(label=><th key={label} scope="col" className="border-b border-solid border-mm-border px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>{paginatedFiltered.map(item=><tr key={item.id} className="border-b border-solid border-mm-border hover:bg-mm-hover"><td className="px-4 py-3"><div className="flex items-center gap-3"><div aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-mm-hover text-mm-primary [&>svg]:size-5">{iconFor(item)}</div><div><div className="font-semibold">{actionLabels[item.action]??titleCase(item.action)}</div><div className="text-xs text-mm-muted">{titleCase(item.entity_type??"activity")}</div></div></div></td><td className="px-4 py-3 text-mm-muted">{describe(item)}</td><td className="px-4 py-3 whitespace-nowrap">{formatDate(item.created_at)}</td></tr>)}</tbody></table></div>
      <Card className="flex flex-wrap items-end justify-between gap-3"><Select label="Rows per page" value={rowsPerPage} onValueChange={selectedValue=>{setRowsPerPage(Number(selectedValue));setPage(0);}}>{[50,100,250].map(n=><option key={n} value={n}>{n}</option>)}</Select><div className="flex flex-wrap items-center gap-2 text-sm"><span>{currentPage*rowsPerPage+1}–{Math.min((currentPage+1)*rowsPerPage,summary.count)} of {summary.count}</span><Button variant="secondary" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous</Button><Button variant="secondary" disabled={currentPage>=pageCount-1} onClick={()=>setPage(currentPage+1)}>Next</Button></div></Card>
    </>}
    <p className="m-0 text-xs text-mm-muted">All matching history is available through pagination. Activity history is private to your browser.</p>
  </div>;
}
