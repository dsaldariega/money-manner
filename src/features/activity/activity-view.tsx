"use client";
import {DataTable, TablePanel} from "@/components/ui/data-table";
import {SectionHeader} from "@/components/patterns/section-header";
import {Pagination, DEFAULT_PAGE_SIZE} from "@/components/ui/pagination";
import {FilterToolbar} from "@/components/patterns/filter-toolbar";
import {MetricCard} from "@/components/ui/metric-card";
import {SummaryGrid} from "@/components/patterns/summary-grid";
import { useCallback, useEffect, useDeferredValue, useRef, useState } from "react";
import { ArrowLeftRight, Wallet, TrendingUp, PiggyBank, RefreshCw, History, FilterX } from "lucide-react";
import {Modal} from "@/components/ui/modal";
import {DialogHeader,DialogBody,DialogFooter,dialogContentClass} from "@/components/ui/dialog-parts";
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
  const parts = [name, type?titleCase(type):"", category, frequency?titleCase(frequency):""].filter(Boolean);
  if (amount !== null)
    parts.push("Amount: "+amount.toLocaleString("en-PH", { maximumFractionDigits: 2 }));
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

export function ActivityView() {
  const [selected,setSelected]=useState<Activity|null>(null);
  const [items, setItems] = useState<Activity[]>([]);
  const [summary,setSummary]=useState({total:0,todayCount:0,count:0,page:0});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const deferredSearch=useDeferredValue(search);
  const [entityFilter, setEntityFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState("30");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_PAGE_SIZE);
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

  const currentPage=summary.page,paginatedFiltered=items,todayCount=summary.todayCount;


  return <div className="flex w-full min-w-0 max-w-full flex-col gap-mm-section @3xl:gap-mm-section-wide">
    <PageHeader title="Activity Log" description="A clear timeline of the changes you make across MoneyManner."/>
    {error&&<div role="alert" className="rounded-mm-control bg-mm-danger-surface p-3 text-sm text-mm-danger-text">{error}</div>}
    <SummaryGrid><MetricCard title="Activities in selected period" values={[summary.total]} layout="inline" icon={<History className="size-5"/>}/><MetricCard title="Recorded today" values={[todayCount]} layout="inline"/></SummaryGrid>
    <TablePanel toolbar={<div className="flex min-w-0 flex-col gap-2.5">
    <SectionHeader title="Activity history" description="Review changes to your financial records." actions={<>{!(entityFilter==="all"&&periodFilter==="30")&&<Button variant="ghost" iconOnly aria-label="Reset all filters" title="Reset all filters" onClick={()=>{setSearch("");setEntityFilter("all");setPeriodFilter("30");setPage(0);}}><FilterX aria-hidden="true" className="size-4"/></Button>}<Button variant="ghost" busy={loading} iconOnly aria-label="Refresh activity" title="Refresh activity" onClick={()=>void load()}><RefreshCw className="size-4"/></Button></>}/>
    <FilterToolbar embedded label="Filter activity" fieldsClassName="@lg:grid-cols-[minmax(0,1fr)_180px_160px]">
      <Input label="Search activity" placeholder="Search activity" value={search} onClear={()=>{setSearch("");setPage(0);}} onChange={e=>{setSearch(e.target.value);setPage(0);}}/>
      <Select label="Activity type" value={entityFilter} onValueChange={selectedValue=>{setEntityFilter(selectedValue);setPage(0);}}><option value="all">All activity</option>{["account","transaction","budget","goal","loan","subscription","recurring"].map(value=><option key={value} value={value}>{titleCase(value)}</option>)}</Select>
      <Select label="Date range" value={periodFilter} onValueChange={selectedValue=>{setPeriodFilter(selectedValue);setPage(0);}}>{[["7","Last 7 days"],["30","Last 30 days"],["90","Last 90 days"],["365","Last year"],["all","All available"]].map(([value,label])=><option key={value} value={value}>{label}</option>)}</Select>
    </FilterToolbar>
    </div>}>
    {loading?<LoadingState/>:summary.count===0?<div className="p-4"><EmptyState embedded icon={<History className="size-6"/>} title={summary.total?"No matching activity":"Your activity will appear here"} description={summary.total?"Try changing your search or filters.":"As you create accounts, record transactions, and manage your finances, important changes will show up here."}/></div>:<>
      <DataTable embedded bounded label="Activity history" columns={[{id:"activity",header:"Activity",width:"32%"},{id:"details",header:"Details"},{id:"date",header:"Date and time",width:180},{id:"actions",header:"Actions",align:"end",width:100}]} minWidth={620}>{paginatedFiltered.map(item=><tr key={item.id} ><td ><div className="flex items-center gap-3"><div aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-mm-hover text-mm-primary [&>svg]:size-5">{iconFor(item)}</div><div><div className="font-semibold">{actionLabels[item.action]??titleCase(item.action)}</div><div className="text-xs text-mm-muted">{titleCase(item.entity_type??"activity")}</div></div></div></td><td className="text-mm-muted">{describe(item)}</td><td className="whitespace-nowrap">{formatDate(item.created_at)}</td><td className="text-right"><Button variant="ghost" onClick={()=>setSelected(item)}>Details</Button></td></tr>)}</DataTable>
      <Pagination embedded label="Activity pagination" count={summary.count} page={currentPage} rowsPerPage={rowsPerPage} onPageChange={setPage} onRowsPerPageChange={n=>{setRowsPerPage(n);setPage(0);}}/>
    </>}
    </TablePanel>
    {selected&&<Modal structured titleId="mm-activity-detail" onClose={()=>setSelected(null)}><div className={dialogContentClass}><DialogHeader id="mm-activity-detail" title={actionLabels[selected.action]??titleCase(selected.action)} description={formatDate(selected.created_at)} onClose={()=>setSelected(null)}/><DialogBody className="flex flex-col gap-3"><p className="m-0 text-sm">{describe(selected)}</p><dl className="m-0 flex flex-col gap-2">{Object.entries(selected.details??{}).map(([key,value])=><div key={key} className="grid gap-1 rounded-mm-control bg-mm-hover p-3"><dt className="text-xs text-mm-muted">{titleCase(key)}</dt><dd className="m-0 whitespace-pre-wrap break-all text-sm">{typeof value==="object"?JSON.stringify(value,null,2):String(value??"—")}</dd></div>)}</dl></DialogBody><DialogFooter><Button onClick={()=>setSelected(null)}>Close</Button></DialogFooter></div></Modal>}
    <p className="m-0 text-xs text-mm-muted">All matching history is available through pagination. Activity history is private to your browser.</p>
  </div>;
}
